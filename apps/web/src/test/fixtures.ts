import type { FeedFacets, FeedItemDto, FeedResponse, FiltersResponse } from '@znyzhky/shared'
import { SORT_OPTIONS } from '@znyzhky/shared'

export function makeItem(id: number, over: Partial<FeedItemDto> = {}): FeedItemDto {
  return {
    id,
    name: `Телевізор Samsung ${id}`,
    brand: 'Samsung',
    imageUrl: null,
    category: { slug: 'televizory', name: 'Телевізори' },
    bestPrice: 29399,
    bestShop: { slug: 'zeta', name: 'Магазин Зета' },
    basePrice: 35999,
    discountPercent: 18.3,
    discountAmount: 6600,
    rating: 4.8,
    reviewCount: 214,
    shopsCount: 6,
    score: 15.6,
    sparkline: [35999, 35999, 35999, 29399, 29399],
    bestShopsCount: 1,
    bestUrl: `https://shop.example/goods/${id}`,
    ...over,
  }
}

export function makeFeed(items: FeedItemDto[], over: Partial<FeedResponse> = {}): FeedResponse {
  return { items, total: items.length, page: 1, limit: 12, pages: 1, ...over }
}

export const FACETS: FeedFacets = {
  categories: { televizory: 3, smartfony: 2 },
  shops: { alfa: 4, zeta: 5 },
  brands: [
    { key: 'samsung', label: 'Samsung', count: 9 },
    { key: 'lg', label: 'LG', count: 4 },
  ],
  models: [
    { key: 'samsung.qe55q80d', label: 'QE55Q80D', count: 2, brand: 'Samsung' },
    { key: 'lg.oled55b6', label: 'OLED55B6', count: 1, brand: 'LG' },
  ],
  priceRange: { min: 7299, max: 42099 },
}

export const FILTERS: FiltersResponse = {
  demo: true,
  categories: [
    {
      slug: 'elektronika',
      name: 'Електроніка',
      dealCount: 5,
      productCount: 120,
      children: [
        { slug: 'televizory', name: 'Телевізори', dealCount: 3, productCount: 70, children: [] },
        { slug: 'smartfony', name: 'Смартфони', dealCount: 2, productCount: 50, children: [] },
      ],
    },
  ],
  shops: [
    { slug: 'alfa', name: 'Магазин Альфа', dealCount: 4 },
    { slug: 'zeta', name: 'Магазин Зета', dealCount: 5 },
  ],
  priceRange: { min: 7299, max: 42099 },
  maxDiscountPercent: 22.2,
  dataDay: '2026-11-09',
  productCount: 120,
  sortOptions: SORT_OPTIONS,
}
