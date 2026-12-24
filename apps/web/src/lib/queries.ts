import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { api } from '../api/client'
import type { CatalogQueryParams, CompareQueryParams } from '@znyzhky/shared'
import { toApiParams, type FeedFilters } from './feed-params'

/**
 * Стрічка, яку гортають: наступні знижки довантажуються порціями й додаються до вже показаних.
 * Номер сторінки з посилання не використовується: стрічка завжди починається згори.
 */
export const useFeed = (filters: FeedFilters) => {
  const params = { ...toApiParams(filters), page: 1 }
  return useInfiniteQuery({
    queryKey: ['feed', params],
    queryFn: ({ pageParam }) => api.feed({ ...params, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page < last.pages ? last.page + 1 : undefined),
    placeholderData: keepPreviousData,
  })
}

/** Бренди, моделі й межі цін: від сортування не залежать, тож воно не входить у ключ */
export const useFacets = (filters: FeedFilters) => {
  const params = { ...toApiParams(filters), sort: 'hot' as const, order: undefined, page: 1 }
  return useQuery({ queryKey: ['facets', params], queryFn: () => api.facets(params), placeholderData: keepPreviousData })
}

/** Усі справжні знижки для стрічки «Для вас»: один файл, уже завантажений головною сторінкою */
export const useDeals = () => useQuery({ queryKey: ['deals'], queryFn: api.deals, staleTime: 10 * 60_000 })

export const useFilters = () => useQuery({ queryKey: ['filters'], queryFn: api.filters, staleTime: 5 * 60_000 })

export const useGame = () => useQuery({ queryKey: ['game'], queryFn: api.game, staleTime: Infinity })

export const useVideos = () => useQuery({ queryKey: ['videos'], queryFn: api.videos, staleTime: 5 * 60_000 })

export const useRejected = () => useQuery({ queryKey: ['rejected'], queryFn: api.rejected })

export const useProduct = (id: number) => useQuery({ queryKey: ['product', id], queryFn: () => api.product(id), enabled: Number.isFinite(id) })

export const useCompare = (q: CompareQueryParams) =>
  useQuery({ queryKey: ['compare', q], queryFn: () => api.compare(q), placeholderData: keepPreviousData })

export const useCatalog = (q: CatalogQueryParams, enabled = true) =>
  useQuery({ queryKey: ['catalog', q], queryFn: () => api.catalog(q), placeholderData: keepPreviousData, enabled })
