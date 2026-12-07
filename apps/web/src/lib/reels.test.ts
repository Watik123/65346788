import { afterEach, describe, expect, it } from 'vitest'
import { formatPrice, type FeedItemDto } from '@znyzhky/shared'
import { makeItem } from '../test/fixtures'
import {
  affinity,
  applySignal,
  budgetBelow,
  buildReelsIndex,
  dwellSignal,
  emptyProfile,
  familyKey,
  forgetFeature,
  interests,
  isFreshDrop,
  loadProfile,
  modelCodes,
  pickNext,
  priceBand,
  saveProfile,
  seededRandom,
  setInterest,
  type ReelsProfile,
} from './reels'

const T = 1000
const cats = ['televizory', 'smartfony', 'navushnyky', 'feny', 'elektrochainyky', 'pylososy']
const brands = ['Samsung', 'Apple', 'Xiaomi', 'Philips', 'Bosch', 'Sony', 'JBL']
const shops = [
  { slug: 'ktc', name: 'KTC' },
  { slug: 'moyo', name: 'MOYO' },
  { slug: 'citrus', name: 'Цитрус' },
]
const pool: FeedItemDto[] = Array.from({ length: 140 }, (_, n) => {
  const cat = cats[n % cats.length] as string
  return makeItem(n + 1, {
    name: `Товар ${cat} Model${n}X`,
    brand: brands[n % brands.length] as string,
    category: { slug: cat, name: cat },
    bestShop: shops[n % shops.length] as { slug: string; name: string },
    bestPrice: [399, 1200, 3500, 8000, 18000, 40000, 90000][n % 7] as number,
    discountPercent: 10 + (n % 30),
    discountAmount: 500 + n * 10,
  })
})
const index = buildReelsIndex(pool)
const ctx = (over: Partial<Parameters<typeof pickNext>[1]> = {}) => ({ profile: emptyProfile(), index, shown: [], today: T, random: seededRandom(7), ...over })
const count = (xs: FeedItemDto[], pred: (i: FeedItemDto) => boolean) => xs.filter(pred).length

describe('стрічка «Для вас»: різноманіття', () => {
  it('категорія не повторюється на трьох картках поспіль', () => {
    const picked = pickNext(pool, ctx(), 40)
    expect(picked).toHaveLength(40)
    for (let i = 2; i < picked.length; i++) expect(new Set(picked.slice(i - 2, i + 1).map((p) => p.category.slug)).size).toBe(3)
  })

  it('варіанти однієї моделі не йдуть разом: той самий код чи та сама модель в іншому кольорі', () => {
    expect(familyKey({ name: 'Смартфон Apple iPhone 17 256GB Black', brand: 'Apple' })).toBe(familyKey({ name: 'Смартфон Apple iPhone 17 512GB White', brand: 'Apple' }))
    expect(modelCodes('Мультипіч Electrolux 700 Air Fryer (EAF7B)')).toContain('EAF7B')
    expect(modelCodes('Смартфон Samsung 12/256GB 5000mAh')).toEqual([])
    const twins = [
      makeItem(1001, { name: 'Мультипіч ELECTROLUX EAF7B', brand: 'Electrolux', category: { slug: 'aerohryli', name: 'Аерогрилі' } }),
      makeItem(1002, { name: 'Мультипіч Electrolux 700 Air Fryer (EAF7B)', brand: 'Electrolux', category: { slug: 'aerohryli', name: 'Аерогрилі' } }),
      ...pool,
    ]
    const ids = pickNext(twins, { ...ctx(), index: buildReelsIndex(twins) }, 60).map((p) => p.id)
    const [a, b] = [ids.indexOf(1001), ids.indexOf(1002)]
    if (a >= 0 && b >= 0) expect(Math.abs(a - b)).toBeGreaterThan(40)
  })

  it('пул вичерпано: повертає скільки є, без повторів', () => {
    const small = pool.slice(0, 7)
    const picked = pickNext(small, { ...ctx(), index: buildReelsIndex(small) }, 20)
    expect(new Set(picked.map((i) => i.id)).size).toBe(7)
  })

  it('бачене в минулі візити йде далі в чергу', () => {
    const first = pickNext(pool, ctx(), 5)
    const seen = Object.fromEntries(first.map((i) => [String(i.id), T - 1]))
    const again = pickNext(pool, ctx({ profile: { ...emptyProfile(), seen } }), 5)
    expect(again.some((i) => first.includes(i))).toBe(false)
  })
})

describe('стрічка «Для вас»: смак глядача з багатьох ознак', () => {
  it('товар описано ознаками: категорія, бренд, ціна, ярус у категорії, знижка, магазин, популярність', () => {
    const f = index.features.get(1) ?? []
    for (const kind of ['cat:', 'brand:', 'price:', 'tier:', 'disc:', 'shop:', 'pop:']) expect(f.some((x) => x.startsWith(kind))).toBe(true)
  })

  it('«Не цікаво» без пояснення трохи знижує все схоже, але нічого не прибирає повністю', () => {
    const item = pool[0] as FeedItemDto
    const p = applySignal(emptyProfile(), item, 'not_interested', index, T)
    expect(p.hidden).toEqual([item.id])
    expect(affinity(p.ev[`cat:${item.category.slug}`], T)).toBeLessThan(0)
    expect(count(pickNext(pool, ctx({ profile: p }), 60), (i) => i.category.slug === item.category.slug)).toBeGreaterThan(0)
  })

  it('«Не цікавлять» категорія, «не люблю» бренд, «не купую» в магазині: прибирає саме названу ознаку', () => {
    const item = pool[0] as FeedItemDto
    const byCat = pickNext(pool, ctx({ profile: applySignal(emptyProfile(), item, 'not_interested', index, T, 'category') }), 60)
    expect(count(byCat, (i) => i.category.slug === item.category.slug)).toBe(0)
    expect(count(byCat, (i) => i.brand === item.brand)).toBeGreaterThan(0)

    const byBrand = pickNext(pool, ctx({ profile: applySignal(emptyProfile(), item, 'not_interested', index, T, 'brand') }), 60)
    expect(count(byBrand, (i) => i.brand === item.brand)).toBe(0)
    expect(count(byBrand, (i) => i.category.slug === item.category.slug)).toBeGreaterThan(0)

    const byShop = pickNext(pool, ctx({ profile: applySignal(emptyProfile(), item, 'not_interested', index, T, 'shop') }), 60)
    expect(count(byShop, (i) => i.bestShop.slug === item.bestShop.slug)).toBe(0)
  })

  it('межа ціни: дорожчого немає зовсім; «Задорого» ставить межу нижче ціни товару', () => {
    const capped = pickNext(pool, ctx({ profile: { ...emptyProfile(), maxPrice: 5000 } }), 60)
    expect(capped.length).toBeGreaterThan(30)
    expect(capped.every((i) => i.bestPrice <= 5000)).toBe(true)

    const pricey = pool.find((i) => i.bestPrice === 18000) as FeedItemDto
    const p = applySignal(emptyProfile(), pricey, 'not_interested', index, T, 'price')
    expect(p.maxPrice).toBe(10_000)
    expect(pickNext(pool, ctx({ profile: p }), 60).every((i) => i.bestPrice <= 10_000)).toBe(true)
    // Межа лише знижується: «задорого» на дешевшому товарі не піднімає її
    expect(applySignal(p, pool.find((i) => i.bestPrice === 40000) as FeedItemDto, 'not_interested', index, T, 'price').maxPrice).toBe(10_000)
    expect(budgetBelow(399)).toBeNull()
  })

  it('«Цікаво» піднімає бренд і категорію, а сусідні цінові смуги теж трохи', () => {
    const apple = pool.find((i) => i.brand === 'Apple' && i.category.slug === 'smartfony') as FeedItemDto
    let p = emptyProfile()
    for (let k = 0; k < 3; k++) p = applySignal(p, apple, 'like', index, T)
    expect(p.liked).toEqual([apple.id])
    const band = priceBand(apple.bestPrice)
    expect(affinity(p.ev[`price:${band + 1}`] ?? p.ev[`price:${band - 1}`], T)).toBeGreaterThan(0)
    const fan = pickNext(pool, ctx({ profile: p }), 30)
    const plain = pickNext(pool, ctx(), 30)
    expect(count(fan, (i) => i.brand === 'Apple')).toBeGreaterThan(count(plain, (i) => i.brand === 'Apple'))
    // Навіть улюблений бренд не займає всю стрічку
    expect(count(fan, (i) => i.brand === 'Apple')).toBeLessThanOrEqual(10)
    // Скасований лайк прибирає доданий доказ
    const undone = applySignal(applySignal(emptyProfile(), apple, 'like', index, T), apple, 'unlike', index, T)
    expect(undone.liked).toEqual([])
    expect(affinity(undone.ev[`brand:apple`], T)).toBeCloseTo(0)
  })

  it('схоже на щойно вподобане піднімається вище', () => {
    const tv = pool.filter((i) => i.category.slug === 'televizory' && i.brand === 'Sony')
    const plain = pickNext(pool, ctx(), 12)
    const warm = pickNext(pool, ctx({ engaged: tv.slice(0, 2) }), 12)
    expect(count(warm, (i) => i.brand === 'Sony')).toBeGreaterThanOrEqual(count(plain, (i) => i.brand === 'Sony'))
  })

  it('докази старіють: за три тижні вдвічі слабші', () => {
    const p = applySignal(emptyProfile(), pool[0] as FeedItemDto, 'like', index, T)
    const f = `cat:${(pool[0] as FeedItemDto).category.slug}`
    const now = affinity(p.ev[f], T)
    const later = affinity(p.ev[f], T + 21)
    expect(later).toBeGreaterThan(0)
    expect(later).toBeLessThan(now)
  })
})

describe('стрічка «Для вас»: налаштування й збереження', () => {
  afterEach(() => localStorage.clear())

  it('показує, що стрічка дізналась, і дозволяє це забути чи додати самому', () => {
    const item = pool[0] as FeedItemDto
    let p: ReelsProfile = emptyProfile()
    for (let k = 0; k < 2; k++) p = applySignal(p, item, 'like', index, T)
    p = applySignal(p, pool[1] as FeedItemDto, 'not_interested', index, T, 'brand')
    const { likes, dislikes } = interests(p, T)
    expect(likes.map((i) => i.feature)).toContain(`cat:${item.category.slug}`)
    expect(dislikes.map((i) => i.feature)).toEqual([`brand:${(pool[1] as FeedItemDto).brand.toLowerCase()}`])
    expect(interests(forgetFeature(p, dislikes[0]!.feature), T).dislikes).toEqual([])

    // Кілька відкинутих цінових смуг аж до найдорожчої — одна позначка «від N ₴», скасовується одним дотиком
    const pricey: ReelsProfile = { ...emptyProfile(), ev: { 'price:3': [0, 4, T], 'price:4': [0, 4, T], 'price:5': [0, 4, T], 'price:6': [0, 4, T] } }
    const priceChips = interests(pricey, T).dislikes
    expect(priceChips.map((i) => i.label)).toEqual([`від ${formatPrice(4000)}`])
    expect(interests(forgetFeature(pricey, priceChips[0]!.feature), T).dislikes).toEqual([])

    const added = setInterest(emptyProfile(), 'cat:feny', 'Фени', true, T)
    expect(interests(added, T).likes.map((i) => i.label)).toEqual(['Фени'])
  })

  it('зберігається в браузері; профіль першої версії переводиться в докази', () => {
    const p = applySignal(emptyProfile(), pool[0] as FeedItemDto, 'like', index, T)
    saveProfile(p, T)
    expect(loadProfile(T).liked).toEqual([1])
    localStorage.setItem('znyzhky.reels.v1', JSON.stringify({ v: 1, cat: { feny: 2, prasky: -3 }, brand: {}, seen: {}, liked: [5], hidden: [6] }))
    const old = loadProfile(T)
    expect(old.v).toBe(2)
    expect(affinity(old.ev['cat:feny'], T)).toBeGreaterThan(0)
    expect(affinity(old.ev['cat:prasky'], T)).toBeLessThan(0)
    expect(old.hidden).toEqual([6])
  })

  it('час на картці та свіже падіння ціни', () => {
    expect(dwellSignal(300)).toBe('flick')
    expect(dwellSignal(900)).toBe('quick_skip')
    expect(dwellSignal(2000)).toBeNull()
    expect(dwellSignal(5000)).toBe('dwell')
    expect(dwellSignal(12000)).toBe('long_dwell')
    expect(isFreshDrop([100, 100, 100, 100, 80])).toBe(true)
    expect(isFreshDrop([80, 100, 100, 100, 100])).toBe(false)
  })
})
