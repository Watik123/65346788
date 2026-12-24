import * as cheerio from 'cheerio'

/**
 * Великі фото зі сторінки товару: те, яке магазин сам готує для соцмереж (og:image), і те, яке сторінка
 * вантажить першим. У списках товарів, звідки ми беремо ціни, фото лише дрібні.
 */
export function photoLinks(html: string, pageUrl: string): string[] {
  const $ = cheerio.load(html)
  const raw = [
    ...$('meta[property="og:image"]').map((_, el) => $(el).attr('content')).get(),
    ...$('link[rel="preload"][as="image"]').map((_, el) => $(el).attr('href')).get(),
  ]
  const out = new Set<string>()
  for (const link of raw) {
    if (!link?.trim() || !URL.canParse(link.trim(), pageUrl)) continue
    const url = new URL(link.trim(), pageUrl)
    // Логотипи й банери бувають у svg та gif, фото товарів ні
    if (/^https?:$/.test(url.protocol) && !/\.(svg|gif)$/i.test(url.pathname)) out.add(url.href)
  }
  return [...out].slice(0, 3)
}
