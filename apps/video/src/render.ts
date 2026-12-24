import { execFileSync, spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { videoCaption, type VideoCandidate, type VideoDto, type VideoPlan, type VideosResponse } from '@znyzhky/shared'
import { chromium, type Browser, type Page } from 'playwright-core'
import { FetchError, PoliteFetcher } from '../../api/src/scraping/fetcher'
import { photoLinks } from '../../api/src/scraping/photo-links'
import { betterPhoto, edgeColor, isLight, type Photo, type Rgb } from './photo'
import { sceneHtml } from './scene'
import { soundtrack } from './sound'
import { FPS, HEIGHT, T, WIDTH } from './timeline'

/**
 * Збирає сьогоднішні ролики: npm run video:render -- [--plan=файл] [--out=папка data сайту] [--demo] [--preview=файл.jpg]
 * План (які товари) пише export-static; тут беремо фото, знімаємо сцену кадр за кадром і складаємо mp4.
 */
const ROOT = path.resolve(import.meta.dirname, '../../..')
const arg = (name: string) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3)
const has = (name: string) => process.argv.includes(`--${name}`)

/** Сторінок, що знімають кадри одночасно */
const PAGES = Math.max(2, Math.min(4, os.cpus().length))
/** Менше фото на весь екран виглядає мутним; від GOOD_PHOTO кращого вже не шукаємо */
const MIN_PHOTO = 400
const GOOD_PHOTO = 600

const chrome = () => {
  const found = [process.env.CHROME_PATH, '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find((p) => p && existsSync(p))
  if (!found) throw new Error('Не знайдено Chrome: вкажіть шлях у CHROME_PATH')
  return found
}

/** Шрифт сайту всередині сторінки: сцена нічого не вантажить з мережі */
function fontCss(): string {
  const dir = path.join(ROOT, 'apps/web/src/styles')
  return readFileSync(path.join(dir, 'fonts.css'), 'utf8').replace(/url\('([^']+)'\)/g, (_, f: string) => `url(data:font/woff2;base64,${readFileSync(path.join(dir, f)).toString('base64')})`)
}

const sniff = (b: Uint8Array): string | null => {
  const head = Buffer.from(b.subarray(0, 16)).toString('latin1')
  if (head.startsWith('\xff\xd8')) return 'image/jpeg'
  if (head.startsWith('\x89PNG')) return 'image/png'
  if (head.startsWith('RIFF') && head.slice(8, 12) === 'WEBP') return 'image/webp'
  if (head.slice(4, 12) === 'ftypavif') return 'image/avif'
  return null
}

const DEMO_PHOTO = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800"><rect width="800" height="800" fill="#fff"/><rect x="250" y="90" width="300" height="620" rx="60" fill="#d5dade"/><circle cx="400" cy="300" r="90" fill="#aab2ba"/></svg>')}`

/** Сайти, що не пускають роботів до себе: другий раз не питаємо */
const closed = new Set<string>()

async function polite<R>(url: string, get: (url: string) => Promise<R>): Promise<R> {
  const { origin, host } = new URL(url)
  if (closed.has(origin)) throw new Error(`${host} не пускає роботів`)
  try {
    return await get(url)
  } catch (err) {
    if (err instanceof FetchError && err.kind === 'robots' && err.status) closed.add(origin)
    throw err
  }
}

/** Одне фото як data-адреса, його більша сторона й колір тла */
async function takePhoto(url: string, fetcher: PoliteFetcher, page: Page): Promise<Photo> {
  const res = await polite(url, (u) => fetcher.getBytes(u))
  if (res.status !== 200) throw new Error(`HTTP ${res.status}`)
  const type = sniff(res.bytes)
  if (!type) throw new Error('це не фото')
  const data = `data:${type};base64,${Buffer.from(res.bytes).toString('base64')}`
  return { data, ...(await measure(data, page)) }
}

/** Розмір фото й колір його країв: малюємо зменшеним на білому (прозоре тло стане білим) і читаємо крайні пікселі */
async function measure(data: string, page: Page): Promise<Omit<Photo, 'data'>> {
  const { size, edge } = await page.evaluate(async (src) => {
    const img = new Image()
    img.src = src
    await img.decode()
    const n = 40
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = n
    const g = canvas.getContext('2d') as CanvasRenderingContext2D
    g.fillStyle = '#fff'
    g.fillRect(0, 0, n, n)
    g.drawImage(img, 0, 0, n, n)
    const edge: number[][] = []
    for (let i = 0; i < n; i++) for (const [x, y] of [[i, 0], [i, n - 1], [0, i], [n - 1, i]] as [number, number][]) edge.push([...g.getImageData(x, y, 1, 1).data].slice(0, 3))
    return { size: Math.max(img.naturalWidth, img.naturalHeight), edge }
  }, data)
  return { size, back: edgeColor(edge as Rgb[]) }
}

/**
 * Найкраще фото товару з його сторінок у магазинах. Чесно представляємось і поважаємо robots.txt, як і під час
 * збору цін: де роботам не раді, того магазину для ролика просто немає.
 */
async function findPhoto(r: VideoCandidate, fetcher: PoliteFetcher, page: Page): Promise<Photo | null> {
  let best: Photo | null = null
  const enough = (size: number) => best !== null && isLight(best.back) && best.size >= size
  const tryAll = async (links: string[]) => {
    for (const link of links) {
      if (enough(GOOD_PHOTO)) return
      try {
        const photo = await takePhoto(link, fetcher, page)
        if (betterPhoto(photo, best, MIN_PHOTO)) best = photo
      } catch (err) {
        note(link, err)
      }
    }
  }
  for (const url of r.pages) {
    try {
      const res = await polite(url, (u) => fetcher.get(u))
      if (res.status !== 200) throw new Error(`HTTP ${res.status}`)
      await tryAll(photoLinks(res.body, url))
    } catch (err) {
      note(url, err)
    }
    if (enough(MIN_PHOTO)) break
  }
  const found = best as Photo | null
  if (!found || found.size < MIN_PHOTO) {
    console.log(`Без фото: ${r.name}${found ? `, найбільше ${found.size} px` : ''}`)
    return null
  }
  console.log(`Фото ${found.size} px${isLight(found.back) ? '' : ', тло не світле'}: ${r.name}`)
  return found
}
const note = (url: string, err: unknown) => console.log(`  ${new URL(url).host}: ${err instanceof Error ? err.message : String(err)}`)

const ready = async (page: Page, html: string) => {
  await page.setContent(html, { waitUntil: 'load' })
  await page.evaluate(async () => {
    await document.fonts.ready
    await Promise.all(Array.from(document.images).map((i) => i.decode()))
    const w = window as unknown as { all: Animation[]; seek: (ms: number) => void }
    w.all = document.getAnimations()
    w.seek = (ms) => w.all.forEach((a) => (a.currentTime = ms))
  })
}
const frame = async (page: Page, i: number, quality = 95) => {
  await page.evaluate((ms) => (window as unknown as { seek: (ms: number) => void }).seek(ms), (i / FPS) * 1000)
  return page.screenshot({ type: 'jpeg', quality })
}

async function film(browser: Browser, html: string, real: boolean, out: string, poster: string): Promise<void> {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'video-'))
  try {
    const wav = path.join(tmp, 'sound.wav')
    writeFileSync(wav, soundtrack(real))
    const ctx = await browser.newContext({ viewport: { width: WIDTH, height: HEIGHT }, deviceScaleFactor: 1 })
    const pages = await Promise.all(Array.from({ length: PAGES }, () => ctx.newPage()))
    await Promise.all(pages.map((p) => ready(p, html)))
    // prettier-ignore
    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', '-', '-i', wav,
      '-vf', 'scale=in_range=pc:in_color_matrix=bt601:out_range=tv:out_color_matrix=bt709,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', '20',
      '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', '-shortest', out],
      { stdio: ['pipe', 'inherit', 'inherit'] })
    const done = new Promise<void>((ok, fail) => ff.on('error', fail).on('close', (code) => (code === 0 ? ok() : fail(new Error(`ffmpeg завершився з кодом ${code}`)))))
    done.catch(() => {})
    ff.stdin.on('error', () => {})
    const total = Math.round(T.end * FPS)
    for (let i = 0; i < total; i += PAGES) {
      const shots = await Promise.all(pages.slice(0, total - i).map((p, k) => frame(p, i + k)))
      for (const shot of shots) if (!ff.stdin.write(shot) && ff.exitCode === null) await Promise.race([new Promise((r) => ff.stdin.once('drain', r)), done])
    }
    ff.stdin.end()
    await done
    writeFileSync(poster, await frame(pages[0] as Page, Math.round((T.question - 0.3) * FPS), 82))
    await ctx.close()
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}

async function main() {
  const data = path.resolve(arg('out') ?? path.join(ROOT, 'apps/web/dist-site/data'))
  const plan = JSON.parse(readFileSync(arg('plan') ?? path.join(data, '../video-plan.json'), 'utf8')) as VideoPlan
  const write = (videos: VideoDto[]) => writeFileSync(path.join(data, 'video.json'), JSON.stringify({ day: plan.day, videos } satisfies VideosResponse))
  // Поки роликів немає, сторінка має це знати, навіть якщо далі щось зламається
  write([])
  if (!plan.day) return
  const day = plan.day
  const dir = path.join(data, 'video')
  rmSync(dir, { recursive: true, force: true })
  mkdirSync(dir, { recursive: true })

  const contact = process.env.SCRAPER_CONTACT ?? 'https://github.com/Watik123/65346788'
  const fetcher = new PoliteFetcher({ shop: 'video', userAgent: process.env.SCRAPER_USER_AGENT ?? `ZnyzhkyBot/0.1 (+${contact})`, retries: 1 })
  const browser = await chromium.launch({ executablePath: chrome(), args: ['--no-sandbox', '--force-color-profile=srgb', '--hide-scrollbars'] })
  const videos: VideoDto[] = []
  try {
    const css = fontCss()
    const probe = await browser.newPage()
    for (const [kind, list] of [['fake', plan.fake], ['real', plan.real]] as const) {
      let round: VideoCandidate | undefined
      let photo: Photo | undefined
      for (const r of list) {
        const found = has('demo') ? { data: DEMO_PHOTO, ...(await measure(DEMO_PHOTO, probe)) } : await findPhoto(r, fetcher, probe)
        if (!found) continue
        photo = found
        round = r
        break
      }
      if (!round || !photo) {
        console.log(`Ролика «${kind}» сьогодні немає: жодного придатного фото`)
        continue
      }
      const started = Date.now()
      const name = `${day}-${round.id}`
      const mp4 = path.join(dir, `${name}.mp4`)
      await film(browser, sceneHtml(round, day, photo.data, css, photo.back ?? undefined), round.real, mp4, path.join(dir, `${name}.jpg`))
      const bytes = statSync(mp4).size
      videos.push({ file: `data/video/${name}.mp4`, poster: `data/video/${name}.jpg`, productId: round.id, name: round.name, real: round.real, caption: videoCaption(round), bytes })
      write(videos)
      console.log(`Ролик «${kind}»: ${round.name}, ${(bytes / 1024 / 1024).toFixed(1)} МБ за ${Math.round((Date.now() - started) / 1000)} с`)
    }
  } finally {
    await browser.close()
  }
  // Кадри обох роликів одним зображенням: щоб перевірити збірку, не завантажуючи відео
  const sheet = arg('preview')
  if (sheet && videos.length) {
    const inputs = videos.flatMap((v) => ['-i', path.join(data, '..', v.file)])
    const rows = videos.map((_, i) => `[${i}:v]select='eq(n,20)+eq(n,150)+eq(n,240)+eq(n,360)+eq(n,450)',scale=216:-1,tile=5x1[r${i}]`).join(';')
    const stack = videos.length > 1 ? `;${videos.map((_, i) => `[r${i}]`).join('')}vstack=inputs=${videos.length}[o]` : ''
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...inputs, '-filter_complex', rows + stack, '-map', videos.length > 1 ? '[o]' : '[r0]', '-frames:v', '1', '-q:v', '5', sheet])
  }
}

await main()
