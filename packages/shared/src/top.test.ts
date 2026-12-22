import { describe, expect, it } from 'vitest'
import type { FeedItemDto } from './api'
import { isTopWorthy, pickTop } from './top'

let nextId = 1
function deal(name: string, brand: string, category: string, price: number, basePrice: number, extra: Partial<FeedItemDto> = {}): FeedItemDto {
  return {
    id: nextId++,
    name,
    brand,
    imageUrl: 'https://img.example/1.jpg',
    category: { slug: category, name: category },
    bestPrice: price,
    bestShop: { slug: 'alfa', name: 'Альфа' },
    bestShopsCount: 1,
    bestUrl: null,
    basePrice,
    discountPercent: Math.round((1 - price / basePrice) * 1000) / 10,
    discountAmount: basePrice - price,
    rating: null,
    reviewCount: 0,
    shopsCount: 1,
    score: 1,
    sparkline: [...Array<number>(26).fill(basePrice), ...Array<number>(4).fill(price)],
    ...extra,
  }
}
const buds = (extra: Partial<FeedItemDto> = {}) => deal('Навушники Redmi Buds 6 Lite White (BHR8655GL)', 'Redmi', 'navushnyky', 999, 1778, extra)

describe('Топ: що потрапляє в добірку', () => {
  it('улюблений бренд із великою знижкою', () => {
    expect(isTopWorthy(buds())).toBe(true)
  })

  it('не бере нудне, безіменне, без фото, з поганими відгуками й дрібною знижкою', () => {
    expect(isTopWorthy(deal('Електрочайник Bosch TWK', 'Bosch', 'elektrochainyky', 1000, 2000))).toBe(false)
    expect(isTopWorthy(deal('Гарнітура Noname X1', 'Noname', 'navushnyky', 600, 1200))).toBe(false)
    expect(isTopWorthy(buds({ imageUrl: null }))).toBe(false)
    expect(isTopWorthy(buds({ rating: 2.8, reviewCount: 2 }))).toBe(false)
    expect(isTopWorthy(deal('Навушники Sony WH-CH520', 'Sony', 'navushnyky', 1800, 2000))).toBe(false)
  })

  it('не бере, якщо цього місяця вже було дешевше або історія коротка', () => {
    const line = buds().sparkline
    expect(isTopWorthy(buds({ sparkline: [899, ...line.slice(1)] }))).toBe(false)
    expect(isTopWorthy(buds({ sparkline: line.slice(-15) }))).toBe(false)
  })

  it('маловідомий бренд проходить, якщо його люблять покупці', () => {
    expect(isTopWorthy(deal('Гарнітура Noname X1', 'Noname', 'navushnyky', 600, 1200, { rating: 4.8, reviewCount: 30 }))).toBe(true)
  })
})

describe('pickTop', () => {
  it('тримається бюджету й не повторює ту саму річ під різними назвами', () => {
    const watchA = deal('Смарт-годинник XIAOMI Redmi Watch 6 Silver Gray (BHR08CUGL)', 'Xiaomi', 'smart-hodynnyky', 3999, 5999)
    const watchB = deal('Смарт годинник Redmi Watch 6 Silver Gray (BHR08CUGL)', 'Redmi', 'smart-hodynnyky', 3999, 5999)
    const trimA = deal('Універсальний триммер Braun All-in-One Series 3 AIO3540 (80789915)', 'Braun', 'elektrobrytvy', 1699, 2999)
    const trimB = deal('Тример Braun AIO 3540', 'Braun', 'elektrobrytvy', 1699, 2399)
    const pricey = deal('Навушники Sony WH-1000XM6', 'Sony', 'navushnyky', 14499, 19999)
    const all = [watchA, watchB, trimA, trimB, pricey, buds()]
    const top = pickTop(all, 5000)
    expect(top).toHaveLength(3)
    expect(top).not.toContain(pricey)
    expect(pickTop(all, 1000).map((i) => i.brand)).toEqual(['Redmi'])
    expect(pickTop(all, 5000, 2)).toHaveLength(2)
  })
})
