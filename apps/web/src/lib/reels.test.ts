import { describe, expect, it } from 'vitest'
import { makeItem } from '../test/fixtures'
import { applySignal, dwellSignal, emptyProfile, familyKey, isFreshDrop, modelCodes, pickNext, seededRandom } from './reels'

const cats = ['televizory', 'smartfony', 'navushnyky', 'feny', 'elektrochainyky', 'pylososy']
const pool = Array.from({ length: 120 }, (_, n) => {
  const cat = cats[n % cats.length] as string
  return makeItem(n + 1, { name: `Товар ${cat} Model${n}X`, brand: `Brand${n % 7}`, category: { slug: cat, name: cat }, discountPercent: 10 + (n % 30), discountAmount: 500 + n * 10 })
})
const ctx = (over = {}) => ({ profile: emptyProfile(), shown: [], today: 100, random: seededRandom(7), ...over })

describe('стрічка «Для вас»', () => {
  it('категорія не повторюється на трьох картках поспіль', () => {
    const picked = pickNext(pool, ctx(), 40)
    expect(picked).toHaveLength(40)
    for (let i = 2; i < picked.length; i++) {
      const window = picked.slice(i - 2, i + 1).map((p) => p.category.slug)
      expect(new Set(window).size).toBe(3)
    }
  })

  it('варіанти однієї моделі не йдуть разом: той самий код чи та сама модель в іншому кольорі', () => {
    expect(familyKey({ name: 'Смартфон Apple iPhone 17 256GB Black', brand: 'Apple' })).toBe(familyKey({ name: 'Смартфон Apple iPhone 17 512GB White', brand: 'Apple' }))
    expect(modelCodes('Мультипіч Electrolux 700 Air Fryer (EAF7B)')).toContain('EAF7B')
    expect(modelCodes('Смартфон Samsung 12/256GB 5000mAh')).toEqual([])
    const twins = [
      makeItem(1, { name: 'Мультипіч ELECTROLUX EAF7B', brand: 'Electrolux', category: { slug: 'aerohryli', name: 'Аерогрилі' } }),
      makeItem(2, { name: 'Мультипіч Electrolux 700 Air Fryer (EAF7B)', brand: 'Electrolux', category: { slug: 'aerohryli', name: 'Аерогрилі' } }),
      ...pool,
    ]
    const ids = pickNext(twins, ctx(), 60).map((p) => p.id)
    const [a, b] = [ids.indexOf(1), ids.indexOf(2)]
    // Обидва можуть трапитись, але не ближче ніж за 40 карток один від одного
    if (a >= 0 && b >= 0) expect(Math.abs(a - b)).toBeGreaterThan(40)
  })

  it('«Не цікаво» прибирає товар, а двічі — і всю категорію; «Цікаво» додає категорії', () => {
    let p = emptyProfile()
    const fen = pool.find((i) => i.category.slug === 'feny')!
    p = applySignal(p, fen, 'not_interested')
    p = applySignal(p, fen, 'not_interested')
    expect(p.hidden).toEqual([fen.id])
    expect(pickNext(pool, ctx({ profile: p }), 50).some((i) => i.category.slug === 'feny')).toBe(false)

    let fan = emptyProfile()
    const tv = pool.find((i) => i.category.slug === 'televizory')!
    for (let k = 0; k < 3; k++) fan = applySignal(fan, tv, 'like')
    const count = (profile: typeof fan) => pickNext(pool, ctx({ profile }), 30).filter((i) => i.category.slug === 'televizory').length
    expect(count(fan)).toBeGreaterThan(count(emptyProfile()))
  })

  it('бачене в минулі візити йде далі в чергу', () => {
    const first = pickNext(pool, ctx(), 5)
    const seen = Object.fromEntries(first.map((i) => [String(i.id), 99]))
    const again = pickNext(pool, ctx({ profile: { ...emptyProfile(), seen } }), 5)
    expect(again.some((i) => first.includes(i))).toBe(false)
  })

  it('пул вичерпано: повертає скільки є, без повторів', () => {
    const picked = pickNext(pool.slice(0, 7), ctx(), 20)
    expect(new Set(picked.map((i) => i.id)).size).toBe(7)
  })

  it('час на картці та свіже падіння ціни', () => {
    expect(dwellSignal(500)).toBe('quick_skip')
    expect(dwellSignal(2000)).toBeNull()
    expect(dwellSignal(5000)).toBe('dwell')
    expect(dwellSignal(12000)).toBe('long_dwell')
    expect(isFreshDrop([100, 100, 100, 100, 80])).toBe(true)
    expect(isFreshDrop([80, 100, 100, 100, 100])).toBe(false)
  })
})
