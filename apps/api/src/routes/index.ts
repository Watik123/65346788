import type { CatalogSort, CompareSort } from '@znyzhky/shared'
import type { FastifyInstance } from 'fastify'
import type { PrismaClient } from '../generated/prisma/client'
import { catalogQuerySchema, compareQuerySchema, feedQuerySchema, parseInput, productParamsSchema, rejectedQuerySchema } from '../schemas'
import { ApiError } from '../errors'
import { getCatalog } from '../services/catalog'
import { getCompare } from '../services/compare'
import { getFacets, getFeed } from '../services/feed'
import { getFilters } from '../services/filters'
import { getGame } from '../services/game'
import { getProductDetail } from '../services/product'
import { getRejected } from '../services/rejected'

export function registerRoutes(app: FastifyInstance, prisma: PrismaClient): void {
  app.get('/health', async () => ({ status: 'ok' }))

  app.get('/filters', async () => getFilters(prisma))

  app.get('/feed', async (request) => getFeed(prisma, parseInput(feedQuerySchema, request.query)))
  app.get('/feed/facets', async (request) => getFacets(prisma, parseInput(feedQuerySchema, request.query)))

  app.get('/compare', async (request) => {
    const { paper, sort, ...rest } = parseInput(compareQuerySchema, request.query)
    return getCompare(prisma, { ...rest, sort: sort as CompareSort, paperOnly: paper })
  })

  app.get('/catalog', async (request) => {
    const { sort, ...rest } = parseInput(catalogQuerySchema, request.query)
    return getCatalog(prisma, { ...rest, sort: sort as CatalogSort })
  })

  app.get('/rejected', async (request) => getRejected(prisma, parseInput(rejectedQuerySchema, request.query).limit))

  app.get('/game', async () => getGame(prisma))

  app.get('/products/:id', async (request) => {
    const { id } = parseInput(productParamsSchema, request.params)
    const product = await getProductDetail(prisma, id)
    if (!product) throw new ApiError(404, 'product_not_found', 'Товар не знайдено')
    return product
  })
}
