import { describe, expect, it } from 'vitest'
import { activeFilterCount, applyPatch, parseFeedSearch, toApiParams, toSearchParams, PAGE_SIZE } from './feed-params'

const parse = (q: string) => parseFeedSearch(new URLSearchParams(q))

describe('parseFeedSearch', () => {
  it('порожнє посилання дає значення за замовчуванням', () => {
    expect(parse('')).toEqual({
      category: undefined,
      shops: [],
      brands: [],
      models: [],
      minDiscount: undefined,
      minPrice: undefined,
      maxPrice: undefined,
      minRating: undefined,
      sort: 'hot',
      order: undefined,
      page: 1,
    })
  })

  it('читає всі параметри', () => {
    const f = parse('category=smartfony&shop=alfa,delta&minDiscount=15&minPrice=5000&maxPrice=30000&minRating=4.5&sort=price&order=desc&page=3')
    expect(f).toMatchObject({
      category: 'smartfony',
      shops: ['alfa', 'delta'],
      minDiscount: 15,
      minPrice: 5000,
      maxPrice: 30000,
      minRating: 4.5,
      sort: 'price',
      order: 'desc',
      page: 3,
    })
  })

  it('відкидає сміття замість того, щоб ламати сторінку', () => {
    const f = parse('sort=hack&order=sideways&minDiscount=abc&minPrice=-5&minRating=9&page=0&shop=,,alfa,alfa')
    expect(f.sort).toBe('hot')
    expect(f.order).toBeUndefined()
    expect(f.minDiscount).toBeUndefined()
    expect(f.minPrice).toBeUndefined()
    expect(f.minRating).toBeUndefined()
    expect(f.page).toBe(1)
    expect(f.shops).toEqual(['alfa'])
  })
})

describe('toSearchParams', () => {
  it('не записує значення за замовчуванням', () => {
    expect(toSearchParams(parse('')).toString()).toBe('')
    expect(toSearchParams(parse('sort=hot&page=1&minDiscount=0')).toString()).toBe('')
  })

  it('туди й назад дає те саме', () => {
    const q = 'category=pylososy&shop=alfa%2Cdelta&brand=apple%2Csamsung&model=apple.iphone18pro&minDiscount=10&maxPrice=20000&minRating=4.5&sort=discount&page=2'
    const f = parse(q)
    expect(parse(toSearchParams(f).toString())).toEqual(f)
  })
})

describe('toApiParams', () => {
  it('додає розмір сторінки й міняє місцями переплутані межі цін', () => {
    const p = toApiParams(parse('minPrice=30000&maxPrice=10000'))
    expect(p.limit).toBe(PAGE_SIZE)
    expect(p.minPrice).toBe(10000)
    expect(p.maxPrice).toBe(30000)
  })

  it('порожній список магазинів не потрапляє у запит', () => {
    expect(toApiParams(parse('')).shop).toBeUndefined()
  })
})

describe('applyPatch', () => {
  const f = parse('category=smartfony&brand=apple,samsung&model=apple.iphone18pro,samsung.galaxys26&page=3')

  it('інша категорія скидає моделі, але не бренди', () => {
    expect(applyPatch(f, { category: 'televizory' })).toMatchObject({ category: 'televizory', brands: ['apple', 'samsung'], models: [], page: 1 })
  })

  it('моделі прибраного бренду зникають разом із ним', () => {
    expect(applyPatch(f, { brands: ['apple'] }).models).toEqual(['apple.iphone18pro'])
    expect(applyPatch(f, { brands: [] }).models).toHaveLength(2)
  })

  it('решта фільтрів моделей не чіпає', () => {
    expect(applyPatch(f, { minPrice: 100 }).models).toHaveLength(2)
  })
})

describe('activeFilterCount', () => {
  it('рахує фільтри, але не сортування й сторінку', () => {
    expect(activeFilterCount(parse('sort=price&page=2'))).toBe(0)
    expect(activeFilterCount(parse('category=x&shop=a,b&brand=c&model=c.d&minDiscount=10&minPrice=1&maxPrice=2&minRating=4'))).toBe(8)
  })
})
