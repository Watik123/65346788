import {
  decodeCatalog,
  decodeProduct,
  productBucket,
  queryCatalog,
  queryCompare,
  staticFacets,
  staticFeed,
  type CatalogItemDto,
  type CatalogQueryParams,
  type CatalogResponse,
  type CompactCatalog,
  type CompactProduct,
  type CompareItemDto,
  type CompareQueryParams,
  type CompareResponse,
  type FeedFacets,
  type FeedItemDto,
  type FeedQueryParams,
  type FeedResponse,
  type FiltersResponse,
  type GameResponse,
  type ProductDetailResponse,
  type RejectedResponse,
  type StaticIndexFile,
  type VideosResponse,
} from '@znyzhky/shared'

/**
 * Збірка для сайту без сервера (npm run site:build): дані лежать файлами поруч зі сторінкою
 * (data/index.json, compare.json, catalog.json, img/<категорія>.json і p/<кошик>.json), сайт довантажує їх за потреби. Звичайна збірка ходить в API.
 */
export const isStaticMode = import.meta.env.VITE_STATIC === '1'

export class ApiRequestError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message)
  }
}

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(path, { headers: { Accept: 'application/json' } })
  if (!res.ok) {
    let message = 'Не вдалося завантажити дані'
    try {
      message = ((await res.json()) as { error?: { message?: string } }).error?.message ?? message
    } catch {
      // тіло не JSON: лишаємо загальне повідомлення
    }
    throw new ApiRequestError(res.status, message)
  }
  return (await res.json()) as T
}

function feedPath(q: FeedQueryParams, path = '/api/feed'): string {
  const sp = new URLSearchParams()
  if (q.category) sp.set('category', q.category)
  if (q.shop?.length) sp.set('shop', q.shop.join(','))
  if (q.brand?.length) sp.set('brand', q.brand.join(','))
  if (q.model?.length) sp.set('model', q.model.join(','))
  if (q.minDiscount !== undefined) sp.set('minDiscount', String(q.minDiscount))
  if (q.minPrice !== undefined) sp.set('minPrice', String(q.minPrice))
  if (q.maxPrice !== undefined) sp.set('maxPrice', String(q.maxPrice))
  if (q.minRating !== undefined) sp.set('minRating', String(q.minRating))
  sp.set('sort', q.sort)
  if (q.order) sp.set('order', q.order)
  sp.set('page', String(q.page))
  sp.set('limit', String(q.limit))
  return `${path}?${sp}`
}

/** Файл завантажуємо один раз; після помилки наступна спроба завантажить його знову */
const cache = new Map<string, Promise<unknown>>()
function loadOnce<T>(path: string): Promise<T> {
  let p = cache.get(path) as Promise<T> | undefined
  if (!p) {
    p = getJson<T>(path)
    p.catch(() => cache.delete(path))
    cache.set(path, p)
  }
  return p
}
const loadIndex = () => loadOnce<StaticIndexFile>('data/index.json')

/** Каталог без фото розбирається один раз; фото довантажуються по категоріях лише для видимої сторінки */
let catalogItems: Promise<CatalogItemDto[]> | undefined
function loadCatalog(): Promise<CatalogItemDto[]> {
  catalogItems ??= loadOnce<CompactCatalog>('data/catalog.json').then(decodeCatalog)
  catalogItems.catch(() => (catalogItems = undefined))
  return catalogItems
}

async function withImages(res: CatalogResponse): Promise<CatalogResponse> {
  const slugs = [...new Set(res.items.map((i) => i.category.slug))]
  const files = new Map<string, Record<string, string>>()
  await Promise.all(
    slugs.map(async (slug) => {
      try {
        files.set(slug, await loadOnce<Record<string, string>>(`data/img/${slug}.json`))
      } catch {
        // без фото каталог теж працює: покажемо заглушку
      }
    }),
  )
  return { ...res, items: res.items.map((i) => ({ ...i, imageUrl: files.get(i.category.slug)?.[String(i.id)] ?? null })) }
}

export const api = {
  /** Усі справжні знижки одним списком (для стрічки «Для вас») */
  deals: async (): Promise<FeedItemDto[]> => {
    if (isStaticMode) return (await loadIndex()).feed
    const items: FeedItemDto[] = []
    for (let page = 1; ; page++) {
      const res = await getJson<FeedResponse>(feedPath({ sort: 'score', page, limit: 60 }))
      items.push(...res.items)
      if (page >= res.pages) return items
    }
  },
  feed: async (q: FeedQueryParams): Promise<FeedResponse> => (isStaticMode ? staticFeed(await loadIndex(), q) : getJson(feedPath(q))),

  /** Бренди, моделі й межі цін для вибраних фільтрів */
  facets: async (q: FeedQueryParams): Promise<FeedFacets> => (isStaticMode ? staticFacets(await loadIndex(), q) : getJson(feedPath(q, '/api/feed/facets'))),

  filters: async (): Promise<FiltersResponse> => (isStaticMode ? (await loadIndex()).filters : getJson('/api/filters')),

  compare: async (q: CompareQueryParams): Promise<CompareResponse> => {
    if (isStaticMode) return queryCompare(await loadOnce<CompareItemDto[]>('data/compare.json'), q)
    const sp = new URLSearchParams()
    if (q.category) sp.set('category', q.category)
    sp.set('sort', q.sort)
    if (q.paperOnly) sp.set('paper', '1')
    sp.set('page', String(q.page))
    sp.set('limit', String(q.limit))
    return getJson(`/api/compare?${sp}`)
  },

  catalog: async (q: CatalogQueryParams): Promise<CatalogResponse> => {
    if (isStaticMode) return withImages(queryCatalog(await loadCatalog(), q))
    const sp = new URLSearchParams()
    if (q.category) sp.set('category', q.category)
    if (q.q) sp.set('q', q.q)
    sp.set('sort', q.sort)
    sp.set('page', String(q.page))
    sp.set('limit', String(q.limit))
    return getJson(`/api/catalog?${sp}`)
  },

  /** Сьогоднішня десятка гри */
  game: async (): Promise<GameResponse> => (isStaticMode ? loadOnce('data/game.json') : getJson('/api/game')),

  /** Сьогоднішні ролики: їх складає лише збірка сайту, тож з сервером чи без збірки їх просто немає */
  videos: async (): Promise<VideosResponse> => {
    if (!isStaticMode) return { day: null, videos: [] }
    try {
      return await loadOnce<VideosResponse>('data/video.json')
    } catch (err) {
      if (err instanceof ApiRequestError && err.status === 404) return { day: null, videos: [] }
      throw err
    }
  },

  rejected: async (): Promise<RejectedResponse> => (isStaticMode ? (await loadIndex()).rejected : getJson('/api/rejected?limit=60')),

  product: async (id: number): Promise<ProductDetailResponse> => {
    if (isStaticMode) {
      const bucket = await loadOnce<Record<string, CompactProduct>>(`data/p/${productBucket(id)}.json`)
      const p = bucket[String(id)]
      if (!p) throw new ApiRequestError(404, 'Товар не знайдено')
      return decodeProduct(p)
    }
    return getJson(`/api/products/${id}`)
  },
}
