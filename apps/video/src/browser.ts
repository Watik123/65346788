import { existsSync } from 'node:fs'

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
