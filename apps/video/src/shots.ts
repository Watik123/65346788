import { mkdirSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import path from 'node:path'
import { chromium, type Page } from 'playwright-core'
import { PoliteFetcher } from '../../api/src/scraping/fetcher'
import { chrome, measure, sniff, userAgent } from './browser'
import { isLight } from './photo'

/**
 * Знімає сторінки щойно зібраного сайту зі справжніми фото товарів: npm run site:shots -- --out=папка
 * Так видно вигляд і там, звідки магазини недоступні. Фото беремо за тими самими правилами, що й ціни:
 * чесно представляємось, поважаємо robots.txt, тримаємо паузу.
 */
const arg = (name: string) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3)
const SITE = path.resolve(arg('site') ?? path.join(import.meta.dirname, '../../web/dist-site'))
const out = path.resolve(arg('out') ?? 'shots')
const TYPES: Record<string, string> = { '.html': 'text/html', '.json': 'application/json', '.jpg': 'image/jpeg', '.mp4': 'video/mp4' }
/** Довше фото не чекаємо: знімаємо як є */
const PHOTO_WAIT = 70_000

type Shot = [name: string, url: string, viewport: 'phone' | 'desktop', scheme: 'light' | 'dark', wait: string, act?: (p: Page) => Promise<unknown>]
/** Другий товар полиці: перше фото часто лежить там, куди роботів не пускають */
const shelfProduct = (p: Page) => p.locator('#main li a[href*="/product/"]').nth(1).click().then(() => p.waitForSelector('#history-title'))
const SHOTS: Shot[] = [
  ['home', '#/', 'phone', 'light', '#top-shelf'],
  ['home', '#/', 'desktop', 'light', '#top-shelf'],
  ['feed', '#/', 'desktop', 'light', 'article', (p) => p.evaluate(() => scrollTo(0, 700))],
  ['feed', '#/', 'phone', 'dark', 'article', (p) => p.evaluate(() => scrollTo(0, 860))],
  ['top', '#/top', 'desktop', 'dark', 'article'],
  ['product', '#/', 'phone', 'light', '#top-shelf', shelfProduct],
  ['product', '#/', 'desktop', 'dark', '#top-shelf', shelfProduct],
  ['game', '#/game', 'phone', 'light', '#main button'],
  // «Для вас» спершу питає про бюджет: пропускаємо, щоб побачити саму стрічку
  ['for-you', '#/for-you', 'phone', 'light', 'section[data-index]', (p) => p.getByRole('button', { name: 'Пропустити' }).click()],
  ['catalog', '#/catalog', 'desktop', 'light', '#main h2'],
  ['rejected', '#/rejected', 'desktop', 'light', 'article'],
  ['jabko', '#/?shop=jabko', 'desktop', 'light', 'article', (p) => p.evaluate(() => scrollTo(0, 700))],
]

const server = createServer((req, res) => {
  const file = path.join(SITE, decodeURIComponent((req.url ?? '/').split('?')[0] as string).replace(/\/$/, '/index.html'))
  readFile(file).then(
    (body) => res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' }).end(body),
    () => res.writeHead(404).end(),
  )
})
await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok))
const home = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`

/** Кожному сайту з фото своя черга: запити один за одним, з паузою. Те саме фото двічі не беремо */
const queues = new Map<string, { fetcher: PoliteFetcher; tail: Promise<unknown> }>()
const photos = new Map<string, Promise<{ body: Buffer; type: string } | null>>()
function photo(url: string) {
  const { host } = new URL(url)
  const q = queues.get(host) ?? { fetcher: new PoliteFetcher({ shop: 'shots', userAgent: userAgent(), retries: 0 }), tail: Promise.resolve() }
  queues.set(host, q)
  const got = q.tail
    .then(() => q.fetcher.getBytes(url))
    .then(({ status, bytes }) => {
      const type = status === 200 ? sniff(bytes) : null
      return type ? { body: Buffer.from(bytes), type } : null
    })
    .catch((err: unknown) => (console.log(`  ${host}: ${err instanceof Error ? err.message : String(err)}`), null))
  q.tail = got
  return got
}

mkdirSync(out, { recursive: true })
const browser = await chromium.launch({ executablePath: chrome(), args: ['--no-sandbox', '--force-color-profile=srgb'] })
try {
  await Promise.all(
    SHOTS.map(async ([name, url, viewport, colorScheme, wait, act]) => {
      const phone = viewport === 'phone'
      const ctx = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1360, height: 900 }, deviceScaleFactor: phone ? 2 : 1.5, colorScheme, reducedMotion: 'reduce' })
      const page = await ctx.newPage()
      // Усе не з нашої сторінки — фото магазинів: їх бере ввічливий завантажувач, а не сам браузер
      await page.route((u) => !u.href.startsWith(home) && u.protocol.startsWith('http'), async (route) => {
        const key = route.request().url()
        const got = await (photos.get(key) ?? photos.set(key, photo(key)).get(key))
        await (got ? route.fulfill({ body: got.body, contentType: got.type }) : route.abort()).catch(() => {})
      })
      await page.goto(home + url)
      await page.waitForSelector(wait, { timeout: 20_000 })
      await act?.(page)
      await page
        .waitForFunction(() => Array.from(document.images).every((i) => i.complete || i.getBoundingClientRect().top > innerHeight || i.getBoundingClientRect().left > innerWidth), undefined, { timeout: PHOTO_WAIT })
        .catch(() => console.log(`  ${name}: частина фото не встигла`))
      await page.waitForTimeout(400)
      await page.screenshot({ path: path.join(out, `${name}-${viewport}-${colorScheme}.jpg`), type: 'jpeg', quality: 62 })
      await ctx.close()
    }),
  )
  // На якому тлі знімають магазини: від цього залежить, як фото лягає на плитку (Media.tsx)
  const page = await browser.newPage()
  const backs = new Map<string, Record<'світле' | 'темне' | 'інше' | 'без єдиного тла', number>>()
  for (const [url, wait] of photos) {
    const got = await wait
    if (!got) continue
    const n = backs.get(new URL(url).host) ?? { світле: 0, темне: 0, інше: 0, 'без єдиного тла': 0 }
    const { back } = await measure(`data:${got.type};base64,${got.body.toString('base64')}`, page)
    n[!back ? 'без єдиного тла' : isLight(back) ? 'світле' : Math.max(...back) < 90 ? 'темне' : 'інше']++
    backs.set(new URL(url).host, n)
  }
  console.log(`Знімків: ${SHOTS.length}, фото: ${(await Promise.all(photos.values())).filter(Boolean).length} із ${photos.size}`)
  for (const [host, n] of backs) console.log(`Тло фото ${host}: ${Object.entries(n).filter(([, k]) => k).map(([name, k]) => `${name} ${k}`).join(', ')}`)
} finally {
  await browser.close()
  server.close()
}
