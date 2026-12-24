import { existsSync } from 'node:fs'
import type { Page } from 'playwright-core'
import { edgeColor, type Photo, type Rgb } from './photo'

/** Chrome, що вже стоїть на комп'ютері або на сервері GitHub: свій не завантажуємо */
export function chrome(): string {
  const found = [process.env.CHROME_PATH, '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find((p) => p && existsSync(p))
  if (!found) throw new Error('Не знайдено Chrome: вкажіть шлях у CHROME_PATH')
  return found
}

/** Як представляємось магазинам, коли беремо фото: так само, як під час збору цін */
export const userAgent = () => process.env.SCRAPER_USER_AGENT ?? `ZnyzhkyBot/0.1 (+${process.env.SCRAPER_CONTACT ?? 'https://github.com/Watik123/65346788'})`

/** Тип фото за першими байтами; не фото — null */
export function sniff(b: Uint8Array): string | null {
  const head = Buffer.from(b.subarray(0, 16)).toString('latin1')
  if (head.startsWith('\xff\xd8')) return 'image/jpeg'
  if (head.startsWith('\x89PNG')) return 'image/png'
  if (head.startsWith('RIFF') && head.slice(8, 12) === 'WEBP') return 'image/webp'
  if (head.slice(4, 12) === 'ftypavif') return 'image/avif'
  return null
}

/** Розмір фото й колір його країв: малюємо зменшеним на білому (прозоре тло стане білим) і читаємо крайні пікселі */
export async function measure(data: string, page: Page): Promise<Omit<Photo, 'data'>> {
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
