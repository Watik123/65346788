import { describe, expect, it } from 'vitest'
import type { FeedItemDto } from './api'
import { desirability, hitWeight, rankHot } from './hot'

let nextId = 1
function deal(name: string, brand: string, category: string, price: number, pct: number, extra: Partial<FeedItemDto> = {}): FeedItemDto {
  const basePrice = Math.round(price / (1 - pct / 100))
  return {
    id: nextId++,
    name,
    brand,
    imageUrl: null,
    category: { slug: category, name: category },
    bestPrice: price,
    bestShop: { slug: 'alfa', name: 'Альфа' },
    bestShopsCount: 1,
    bestUrl: null,
    basePrice,
    discountPercent: pct,
    discountAmount: basePrice - price,
    rating: null,
    reviewCount: 0,
    shopsCount: 2,
    score: pct,
    sparkline: [],
    ...extra,
  }
}

describe('Спершу цікаві', () => {
  it('iPhone з помірною знижкою вище за чайник із величезною', () => {
    const kettle = deal('Електрочайник Ufesa Ness', 'Ufesa', 'elektrochainyky', 399, 47)
    const iron = deal('Праска Ufesa PV3700 Vitoria', 'Ufesa', 'prasky', 499, 50)
    const iphone = deal('Смартфон Apple iPhone 18 Pro 256GB Black', 'Apple', 'smartfony', 54999, 12)
    const ps5 = deal('Ігрова консоль Sony PlayStation 5 Slim', 'Sony', 'ihrovi-konsoli', 19999, 10)
    expect(rankHot([kettle, iron, iphone, ps5]).slice(0, 2).map((i) => i.id).sort()).toEqual([iphone.id, ps5.id].sort())
  })

  it('хіт впізнається лише у своїй категорії', () => {
    expect(hitWeight(deal('Смартфон Apple iPhone 17 128GB', 'Apple', 'smartfony', 1, 10))).toBe(1)
    expect(hitWeight(deal('Смарт-годинник HIFUTURE GoPro 2 Black', 'HiFuture', 'smart-hodynnyky', 1, 10))).toBe(0)
    expect(hitWeight(deal('Смартфон Samsung Galaxy Fold 8 12/512GB', 'Samsung', 'smartfony', 1, 10))).toBeGreaterThan(0.8)
  })

  it('безіменний бренд цікавить менше за відомий', () => {
    const noName = deal('Навушники Xtrike Me HD-215 Black', 'Xtrike Me', 'navushnyky', 349, 34)
    const sony = deal('Навушники Sony WH-CH720N Black', 'Sony', 'navushnyky', 3499, 20)
    expect(desirability(sony)).toBeGreaterThan(desirability(noName))
  })

  it('варіанти однієї моделі не стоять підряд', () => {
    const colors = ['Black', 'Silver', 'Blue', 'Gold'].map((c) => deal(`Смартфон Apple iPhone 18 Pro 1TB ${c}`, 'Apple', 'smartfony', 99999, 15))
    const others = [
      deal('Навушники Samsung Galaxy Buds4 Pro', 'Samsung', 'navushnyky', 7999, 20),
      deal('Смарт-годинник Garmin Fenix 8', 'Garmin', 'smart-hodynnyky', 39999, 12),
      deal('Ігрова консоль Nintendo Switch 2', 'Nintendo', 'ihrovi-konsoli', 17999, 10),
    ]
    const ranked = rankHot([...colors, ...others])
    const isIphone = ranked.map((i) => i.name.includes('iPhone'))
    // Поки є з чого вибирати, решта кольорів відходить за інші товари
    expect(isIphone.slice(0, 4)).toEqual([true, false, false, false])
    expect(ranked).toHaveLength(7)
  })
})
