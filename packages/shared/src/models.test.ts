import { describe, expect, it } from 'vitest'
import { computeFacets, facetSlug, matchesBrandModel, modelKey, modelName, type FacetSource } from './models'

const model = (brand: string, name: string) => modelName({ brand, name })

describe('modelName', () => {
  it.each([
    ['Apple', 'Смартфон Apple iPhone 18 Pro 2TB Black', 'iPhone 18 Pro'],
    ['Apple', 'iPhone 18 Pro, 1 TB, Silver', 'iPhone 18 Pro'],
    ['Apple', 'Apple Watch Series 11 GPS 42mm Space Grey Aluminium Case with Black Sport Band', 'Watch Series 11'],
    ['Samsung', 'Смартфон Samsung Galaxy A18 4G 4/256GB (SM-A185FZKHEUC) Black', 'Galaxy A18'],
    ['Samsung', 'Монітор 40" Samsung Odyssey G7 (LS40FG756EIXUA)', 'Odyssey G7'],
    ['Samsung', 'Телевізор SAMSUNG UE65U8000HUXUA', 'UE65U8000HUXUA'],
    ['Marshall', 'Гарнітура MARSHALL Headphones Major V Black (1006832)', 'Major V'],
    ['Sony', 'Навушники Bluetooth Sony WH-1000XM6 Blue', 'WH-1000XM6'],
    ['Garmin', 'Смарт-годинник GARMIN Fenix 8 - 51 мм, Solar Sapphire', 'Fenix 8'],
    ['Beats', 'Навушники Beats by Dr. Dre Solo 4 (Matte Black)', 'Solo 4'],
    ['Black+Decker', 'Тостер BLACK&DECKER BXTO900E', 'BXTO900E'],
    ['Redmi', 'Xiaomi Redmi 17 4/256GB (Oak Green) (UA)', '17'],
    ['KitchenAid', 'Планетарний міксер KitchenAid Artisan 4,8 л (Red)', 'Artisan'],
    ['KitchenAid', 'Планетарний міксер KitchenAid 4,3 л (Silver)', null],
    ['Kenwood', 'Кухонна машина Kenwood (Gray)', null],
  ])('%s: %s → %s', (brand, name, expected) => {
    expect(model(brand, name)).toBe(expected)
  })

  it('різне написання тієї самої моделі дає один ключ', () => {
    const key = (name: string) => modelKey({ brand: 'Samsung', name })
    expect(key('Навушники Samsung Galaxy Buds4 Pro White')).toBe('samsung.galaxybuds4pro')
    expect(key('Навушники Samsung Galaxy Buds 4 Pro (Black)')).toBe('samsung.galaxybuds4pro')
    expect(facetSlug('Tab A9 Pro+')).toBe(facetSlug('Tab A9 Pro Plus'))
    expect(facetSlug("De'Longhi")).toBe('delonghi')
  })
})

describe('computeFacets', () => {
  const item = (brand: string, name: string, bestPrice: number): FacetSource => ({ brand, name, bestPrice, category: { slug: 'smartfony', name: 'Смартфони' }, shops: ['alfa'] })
  const items = [
    item('Apple', 'Смартфон Apple iPhone 18 Pro 1TB Black', 90000),
    item('Apple', 'iPhone 18 Pro, 2 TB, Silver', 120000),
    item('Apple', 'Смартфон Apple iPhone 16e 128GB', 30000),
    item('Samsung', 'Смартфон Samsung Galaxy S26 12/512GB White', 43000),
  ]

  it('рахує бренди й моделі, найчисленніші першими', () => {
    const f = computeFacets(items, {}, null)
    expect(f.brands).toEqual([
      { key: 'apple', label: 'Apple', count: 3 },
      { key: 'samsung', label: 'Samsung', count: 1 },
    ])
    expect(f.models[0]).toEqual({ key: 'apple.iphone18pro', label: 'iPhone 18 Pro', count: 2, brand: 'Apple' })
    expect(f.priceRange).toEqual({ min: 30000, max: 120000 })
  })

  it('кожен список рахується без власного фільтра', () => {
    const f = computeFacets(items, { brand: ['apple'], model: ['apple.iphone16e'], maxPrice: 100000 }, null)
    expect(f.brands.map((b) => [b.key, b.count])).toEqual([['apple', 2], ['samsung', 1]])
    expect(f.models.map((m) => m.key).sort()).toEqual(['apple.iphone16e', 'apple.iphone18pro'])
    expect(f.priceRange).toEqual({ min: 30000, max: 30000 })
  })

  it('категорії й магазини рахуються за брендом і одне за одним', () => {
    const watch: FacetSource = { brand: 'Apple', name: 'Apple Watch SE 3', bestPrice: 13000, category: { slug: 'smart-hodynnyky', name: 'Годинники' }, shops: ['alfa', 'beta'] }
    const all = [...items, watch]
    expect(computeFacets(all, {}, null)).toMatchObject({ categories: { smartfony: 4, 'smart-hodynnyky': 1 }, shops: { alfa: 5, beta: 1 } })
    expect(computeFacets(all, { brand: ['samsung'] }, null)).toMatchObject({ categories: { smartfony: 1 }, shops: { alfa: 1 } })
    // Вибрана категорія не змінює власних чисел, але змінює магазини; вибраний магазин — навпаки
    const phones = computeFacets(all, { brand: ['apple'] }, new Set(['smartfony']))
    expect(phones.categories).toEqual({ smartfony: 3, 'smart-hodynnyky': 1 })
    expect(phones.shops).toEqual({ alfa: 3 })
    expect(computeFacets(all, { shop: ['beta'] }, null).categories).toEqual({ 'smart-hodynnyky': 1 })
    // Модель скидається разом із категорією, тож чисел категорій не змінює
    expect(computeFacets(all, { model: ['apple.watchse3'] }, null)).toMatchObject({ categories: { smartfony: 4 }, shops: { alfa: 1, beta: 1 } })
  })

  it('фільтр за моделлю пропускає лише її', () => {
    expect(items.filter((i) => matchesBrandModel(i, { model: ['apple.iphone18pro'] }))).toHaveLength(2)
    expect(items.filter((i) => matchesBrandModel(i, { brand: ['samsung'], model: ['apple.iphone18pro'] }))).toHaveLength(0)
  })
})
