import { computeFacets, matchesBrandModel, rankHot, SORT_OPTIONS, type FeedFacets, type FeedItemDto, type FeedResponse, type SortKey, type SortOrder } from '@znyzhky/shared'
import type { Prisma, PrismaClient } from '../generated/prisma/client'
import type { FeedQuery } from '../schemas'
import { latestDataDay, loadShopRefs, loadSparklines } from './common'

/** Id категорії та всіх її нащадків */
async function categoryTreeIds(prisma: PrismaClient, slug: string): Promise<number[]> {
  const all = await prisma.category.findMany({ select: { id: true, slug: true, parentId: true } })
  const root = all.find((c) => c.slug === slug)
  if (!root) return []
  const ids = [root.id]
  for (let i = 0; i < ids.length; i++) {
    for (const c of all) if (c.parentId === ids[i]) ids.push(c.id)
  }
  return ids
}

function buildOrderBy(sort: SortKey, order: SortOrder | undefined): Prisma.ProductDealOrderByWithRelationInput[] {
  const defaultOrder = SORT_OPTIONS.find((o) => o.value === sort)?.defaultOrder ?? 'desc'
  const dir = order ?? defaultOrder
  switch (sort) {
    case 'discount':
      return [{ discountPercent: dir }, { score: 'desc' }, { productId: 'asc' }]
    case 'price':
      return [{ bestPrice: dir }, { productId: 'asc' }]
    case 'popularity':
      return [{ shopsCount: dir }, { score: 'desc' }, { productId: 'asc' }]
    case 'score':
    case 'hot':
      return [{ score: dir }, { productId: 'asc' }]
  }
}

/** Умови за категорією, магазином, знижкою й оцінкою */
async function baseWhere(prisma: PrismaClient, q: FeedQuery): Promise<Prisma.ProductDealWhereInput> {
  const product: Prisma.ProductWhereInput = {}
  if (q.category !== undefined) product.categoryId = { in: await categoryTreeIds(prisma, q.category) }
  if (q.minRating !== undefined) product.ratingAvg = { gte: q.minRating }
  // Товар лишається, якщо хоча б один із вибраних магазинів має його в наявності
  if (q.shop !== undefined) product.offers = { some: { inStock: true, shop: { slug: { in: q.shop }, isActive: true } } }

  const where: Prisma.ProductDealWhereInput = { status: 'real', product }
  if (q.minDiscount !== undefined) where.discountPercent = { gte: q.minDiscount }
  return where
}

/** Лише те, з чого видно бренд, модель і ціну */
const facetSelect = { productId: true, bestPrice: true, product: { select: { name: true, brand: true, category: { select: { slug: true, name: true } } } } } as const

/** Скільки знижок дасть кожна категорія, магазин, бренд і модель з рештою вибраних фільтрів */
export async function getFacets(prisma: PrismaClient, q: FeedQuery): Promise<FeedFacets> {
  // Категорію й магазин враховує computeFacets: їхні власні лічильники рахуються без них самих
  const [rows, tree] = await Promise.all([
    prisma.productDeal.findMany({
      where: await baseWhere(prisma, { ...q, category: undefined, shop: undefined }),
      select: {
        bestPrice: true,
        product: { select: { ...facetSelect.product.select, offers: { where: { inStock: true, shop: { isActive: true } }, select: { shop: { select: { slug: true } } } } } },
      },
    }),
    q.category === undefined ? null : prisma.category.findMany({ where: { id: { in: await categoryTreeIds(prisma, q.category) } }, select: { slug: true } }),
  ])
  const items = rows.map(({ bestPrice, product: { offers, ...p } }) => ({ ...p, bestPrice, shops: offers.map((o) => o.shop.slug) }))
  return computeFacets(items, q, tree && new Set(tree.map((c) => c.slug)))
}

/** Стрічка: лише справжні знижки, з фільтрами, сортуванням і пагінацією. */
export async function getFeed(prisma: PrismaClient, q: FeedQuery): Promise<FeedResponse> {
  const where = await baseWhere(prisma, q)
  if (q.minPrice !== undefined || q.maxPrice !== undefined) {
    where.bestPrice = {
      ...(q.minPrice !== undefined && { gte: q.minPrice }),
      ...(q.maxPrice !== undefined && { lte: q.maxPrice }),
    }
  }
  if (q.brand?.length || q.model?.length) {
    // Модель у базі не зберігається, її видно лише з назви: спершу знаходимо потрібні товари
    const candidates = await prisma.productDeal.findMany({ where, select: facetSelect })
    where.productId = { in: candidates.filter((r) => matchesBrandModel(r.product, q)).map((r) => r.productId) }
  }

  const shops = await loadShopRefs(prisma)
  // «Спершу цікаві» рахується по всьому списку (див. rankHot), тому сторінку вирізаємо вже після
  const hot = q.sort === 'hot'
  const [total, rows, endDay] = await Promise.all([
    prisma.productDeal.count({ where }),
    prisma.productDeal.findMany({
      where,
      orderBy: buildOrderBy(q.sort as SortKey, q.order),
      ...(!hot && { skip: (q.page - 1) * q.limit, take: q.limit }),
      include: { product: { include: { category: { select: { slug: true, name: true } } } } },
    }),
    latestDataDay(prisma),
  ])

  const sparklines = endDay ? await loadSparklines(prisma, rows.map((r) => r.productId), endDay) : new Map<number, number[]>()
  const offers = await prisma.offer.findMany({
    where: { productId: { in: rows.map((r) => r.productId) } },
    select: { productId: true, shopId: true, url: true, price: true, inStock: true, shop: { select: { isActive: true } } },
  })
  const urls = new Map(offers.map((o) => [`${o.productId}|${o.shopId}`, o.url]))
  const bestPrices = new Map(rows.map((r) => [r.productId, r.bestPrice]))
  // Скільки магазинів у наявності мають ту саму найкращу ціну: часто це кілька магазинів, а не один
  const tied = new Map<number, number>()
  for (const o of offers) {
    if (o.inStock && o.shop.isActive && o.price === bestPrices.get(o.productId)) tied.set(o.productId, (tied.get(o.productId) ?? 0) + 1)
  }

  const items: FeedItemDto[] = rows.map((r) => {
    const shop = shops.get(r.bestShopId)
    return {
      id: r.productId,
      name: r.product.name,
      brand: r.product.brand,
      imageUrl: r.product.imageUrl,
      category: r.product.category,
      bestPrice: r.bestPrice,
      bestShop: { slug: shop?.slug ?? '', name: shop?.name ?? '' },
      bestShopsCount: Math.max(1, tied.get(r.productId) ?? 0),
      bestUrl: urls.get(`${r.productId}|${r.bestShopId}`) ?? null,
      basePrice: r.basePrice ?? r.bestPrice,
      discountPercent: r.discountPercent,
      discountAmount: r.discountAmount,
      rating: r.product.ratingAvg,
      reviewCount: r.product.reviewCount,
      shopsCount: r.shopsCount,
      score: r.score,
      sparkline: sparklines.get(r.productId) ?? [],
    }
  })

  let page = items
  if (hot) {
    const ranked = rankHot(items)
    if ((q.order ?? 'desc') === 'asc') ranked.reverse()
    page = ranked.slice((q.page - 1) * q.limit, q.page * q.limit)
  }
  return { items: page, total, page: q.page, limit: q.limit, pages: Math.max(1, Math.ceil(total / q.limit)) }
}
