import { formatDay, formatNumber, formatPrice, pluralUk, SORT_OPTIONS, type FiltersResponse, type SortKey } from '@znyzhky/shared'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { FeedCard, FeedCardSkeleton } from '../components/FeedCard'
import { FilterBar } from '../components/FilterBar'
import { FilterPanel } from '../components/FilterPanel'
import { CloseIcon, FilterIcon } from '../components/icons'
import { Notice } from '../components/Notice'
import { PageHead } from '../components/PageHead'
import { PriceRange } from '../components/PriceRange'
import { Select } from '../components/Select'
import { Sheet } from '../components/Sheet'
import { TopShelf } from '../components/TopShelf'
import { activeFilterCount, applyPatch, DEFAULT_FILTERS, PAGE_SIZE, parseFeedSearch, toggle, toSearchParams, type FilterChange } from '../lib/feed-params'
import { useFacets, useFeed, useFilters } from '../lib/queries'

function flatCategoryName(nodes: FiltersResponse['categories'], slug: string): string | undefined {
  for (const n of nodes) {
    if (n.slug === slug) return n.name
    const inner = flatCategoryName(n.children, slug)
    if (inner) return inner
  }
  return undefined
}

function ActiveChip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <button type="button" onClick={onRemove} className="btn btn-soft min-h-9 gap-1.5 rounded-[0.6rem] pl-3 pr-2 text-sm font-medium!" aria-label={`Прибрати фільтр: ${label}`}>
      {label}
      <CloseIcon size={14} />
    </button>
  )
}

const plural = (n: number) => `${formatNumber(n)} ${pluralUk(n, 'знижка', 'знижки', 'знижок')}`

export function FeedPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const filters = useMemo(() => parseFeedSearch(searchParams), [searchParams])
  const [sheetOpen, setSheetOpen] = useState(false)

  const feed = useFeed(filters)
  const filterData = useFilters()
  const facets = useFacets(filters).data
  const count = activeFilterCount(filters)

  useEffect(() => {
    document.title = 'Справжні знижки'
  }, [])

  // Зміни накладаємо на найсвіжіші фільтри, а не на ті, з якими намальовано сторінку: інакше дві швидкі
  // дії поспіль (модель, а тоді ціна) стирали б першу
  const latest = useRef(filters)
  useEffect(() => {
    latest.current = filters
  }, [filters])
  const update = useCallback(
    (change: FilterChange) => {
      latest.current = applyPatch(latest.current, change)
      setSearchParams(toSearchParams(latest.current))
    },
    [setSearchParams],
  )
  const reset = useCallback(() => update((f) => ({ ...DEFAULT_FILTERS, category: undefined, minDiscount: undefined, minPrice: undefined, maxPrice: undefined, minRating: undefined, order: undefined, sort: f.sort })), [update])
  // Перша порція каже, скільки знижок усього; картки — з усіх довантажених порцій
  const data = feed.data?.pages[0]
  const items = useMemo(() => feed.data?.pages.flatMap((p) => p.items) ?? [], [feed.data])
  const isRefetching = feed.isFetching && !feed.isPending && !feed.isFetchingNextPage
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = feed

  // Довантаження під час гортання: щойно кінець стрічки наближається до екрана
  const sentinel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = sentinel.current
    if (!el || !hasNextPage || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting) && !isFetchingNextPage) void fetchNextPage()
      },
      { rootMargin: '600px 0px' },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [hasNextPage, isFetchingNextPage, fetchNextPage, items.length])

  const chips: { key: string; label: string; remove: () => void }[] = []
  if (filters.category) {
    chips.push({ key: 'cat', label: (filterData.data && flatCategoryName(filterData.data.categories, filters.category)) ?? filters.category, remove: () => update({ category: undefined }) })
  }
  for (const slug of filters.shops) {
    const name = filterData.data?.shops.find((s) => s.slug === slug)?.name ?? slug
    chips.push({ key: `shop-${slug}`, label: name, remove: () => update(toggle('shops', slug)) })
  }
  for (const key of filters.brands) {
    const label = facets?.brands.find((b) => b.key === key)?.label ?? key
    chips.push({ key: `brand-${key}`, label, remove: () => update(toggle('brands', key)) })
  }
  for (const key of filters.models) {
    const m = facets?.models.find((x) => x.key === key)
    chips.push({ key: `model-${key}`, label: m ? `${m.brand} ${m.label}` : key.replace('.', ' '), remove: () => update(toggle('models', key)) })
  }
  if (filters.minDiscount) chips.push({ key: 'disc', label: `знижка від ${filters.minDiscount}%`, remove: () => update({ minDiscount: undefined }) })
  if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
    const from = filters.minPrice !== undefined ? `від ${formatPrice(filters.minPrice)}` : ''
    const to = filters.maxPrice !== undefined ? `до ${formatPrice(filters.maxPrice)}` : ''
    chips.push({ key: 'price', label: [from, to].filter(Boolean).join(' '), remove: () => update({ minPrice: undefined, maxPrice: undefined }) })
  }
  if (filters.minRating) chips.push({ key: 'rate', label: `оцінка від ${String(filters.minRating).replace('.', ',')}`, remove: () => update({ minRating: undefined }) })

  return (
    <>
      <PageHead title="Товари, які реально подешевшали">
        <p>Жовтий цінник дістає лише справжня знижка: порівнюємо з типовою ціною ринку за 60 днів, а не із закресленою ціною магазину.</p>
        {filterData.data && filterData.data.productCount > 0 && (
          <p className="mt-3 text-sm text-ink-3">
            Стежимо за цінами на{' '}
            <Link to="/catalog" className="link">
              {formatNumber(filterData.data.productCount)} {pluralUk(filterData.data.productCount, 'товар', 'товари', 'товарів')}
            </Link>{' '}
            у {filterData.data.shops.length} магазинах{filterData.data.dataDay ? `, оновлено ${formatDay(filterData.data.dataDay)}` : ''}
          </p>
        )}
        <details className="group mt-2 text-sm text-ink-2">
          <summary className="link inline-flex list-none items-center py-1 [&::-webkit-details-marker]:hidden">Як ми перевіряємо знижки</summary>
          <ul className="mt-3 flex max-w-2xl list-disc flex-col gap-1.5 pl-5 marker:text-ink-3">
            <li>Беремо найкращу ціну ринку за кожну добу й рахуємо типову ціну за 60 днів.</li>
            <li>Знижка справжня, якщо ціна нижча за типову щонайменше на 5% і тримається біля мінімуму.</li>
            <li>Відсіюємо ціни, які підняли перед «акцією», ціни, що стрибають вгору-вниз, і закреслені ціни, яких ринок не підтверджує.</li>
            <li>Товарам, за якими менше двох тижнів даних, висновків не робимо.</li>
            <li>Рахуємо лише ціни магазинів, які товар зараз продають. Якщо найнижчу ціну дає магазин, де товар щойно з’явився, чекаємо три дні.</li>
          </ul>
        </details>
      </PageHead>

      {/* Щойно людина щось шукає сама, добірка не заважає */}
      {count === 0 && <TopShelf />}

      <div className="mt-9 flex flex-col gap-6 lg:flex-row lg:items-start lg:gap-10">
        {/* Панель вища за екран, тож має власну прокрутку: інакше, прилипнувши, вона не показала б нижніх категорій і магазинів */}
        <aside className="-ml-3 hidden w-[17rem] shrink-0 pb-6 pr-1 [scrollbar-width:none] lg:sticky lg:top-20 lg:block lg:max-h-[calc(100dvh-5rem)] lg:overflow-y-auto [&::-webkit-scrollbar]:hidden [&_h2]:pl-3 [&_legend]:pl-3 [&_p]:pl-3" aria-label="Фільтри">
          <FilterPanel filters={filters} data={filterData.data} onChange={update} onReset={reset} activeCount={count} facets={facets} />
        </aside>

        <section className="min-w-0 flex-1" aria-label="Стрічка знижок">
          <h2 className="sr-only">Усі знижки</h2>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-3 lg:gap-x-5">
            <p className="order-first w-full lg:w-auto" aria-live="polite">
              {data ? <span className="display text-[1.65rem] lg:text-[1.35rem]">{plural(data.total)}</span> : <span className="text-ink-3">Завантажуємо…</span>}
            </p>

            <button type="button" onClick={() => setSheetOpen(true)} className={`btn lg:hidden ${count > 0 ? 'btn-primary' : 'btn-soft'}`}>
              <FilterIcon size={18} />
              Фільтри{count > 0 && <span>{count}</span>}
            </button>

            <div className="hidden lg:block">
              <PriceRange min={filters.minPrice} max={filters.maxPrice} range={facets?.priceRange} onChange={update} compact />
            </div>

            <div className="ml-auto flex min-w-0 items-center gap-2.5">
              <label htmlFor="sort" className="sr-only text-[0.95rem] text-ink-3 xl:not-sr-only">
                Сортувати
              </label>
              <Select id="sort" value={filters.sort} onChange={(e) => update({ sort: e.target.value as SortKey, order: undefined })}>
                {SORT_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="mt-3 hidden lg:block">
            <FilterBar filters={filters} data={filterData.data} facets={facets} onChange={update} />
          </div>

          {chips.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {chips.map((c) => (
                <ActiveChip key={c.key} label={c.label} onRemove={c.remove} />
              ))}
              <button type="button" onClick={reset} className="link px-1 text-sm">
                Скинути все
              </button>
            </div>
          )}

          <div className="mt-6">
            {feed.isError && !data ? (
              <Notice
                title="Не вдалося завантажити стрічку"
                action={
                  <button type="button" onClick={() => feed.refetch()} className="btn btn-primary">
                    Спробувати ще раз
                  </button>
                }
              >
                Перевірте з’єднання та спробуйте ще раз.
              </Notice>
            ) : feed.isPending ? (
              <div className="grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-5 sm:gap-y-12 xl:grid-cols-3 2xl:grid-cols-4">
                {Array.from({ length: 6 }, (_, i) => (
                  <FeedCardSkeleton key={i} />
                ))}
              </div>
            ) : data && items.length === 0 && count === 0 ? (
              // Фільтрів немає, а знижок нуль: збір лише почався, історії цін ще замало для висновків
              <Notice
                title="Перевірених знижок поки немає"
                action={
                  <Link to="/compare" className="btn btn-primary">
                    Тим часом: порівняння цін у магазинах
                  </Link>
                }
              >
                Щоб відрізнити справжню знижку від накрученої, потрібна історія цін щонайменше за 14 днів. Ціни збираємо щодня, тож знижки з’являться тут, щойно
                даних стане достатньо.
              </Notice>
            ) : data && items.length === 0 ? (
              <Notice
                title="За цими фільтрами нічого не знайшлося"
                action={
                  <button type="button" onClick={reset} className="btn btn-primary">
                    Скинути фільтри
                  </button>
                }
              >
                Спробуйте послабити умови: прибрати бренд чи модель, розширити межі ціни або вибрати іншу категорію.
              </Notice>
            ) : (
              data && (
                <>
                  <div className={`grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-5 sm:gap-y-12 xl:grid-cols-3 2xl:grid-cols-4 ${isRefetching ? 'is-refetching' : ''}`}>
                    {items.map((item) => (
                      <FeedCard key={item.id} item={item} />
                    ))}
                    {isFetchingNextPage && Array.from({ length: 3 }, (_, i) => <FeedCardSkeleton key={`more-${i}`} />)}
                  </div>
                  <div ref={sentinel} aria-hidden="true" />
                  {hasNextPage ? (
                    // Кнопка лишається для клавіатури й на випадок, якщо браузер не довантажив сам
                    <div className="mt-12 text-center">
                      <button
                        type="button"
                        onClick={() => void fetchNextPage()}
                        disabled={isFetchingNextPage}
                        className="btn btn-soft disabled:opacity-60"
                      >
                        {isFetchingNextPage ? 'Завантажуємо…' : `Показати ще (лишилось ${data.total - items.length})`}
                      </button>
                    </div>
                  ) : (
                    items.length > PAGE_SIZE && <p className="mt-12 text-center text-sm text-ink-3">Це всі знижки на сьогодні.</p>
                  )}
                </>
              )
            )}
          </div>
        </section>
      </div>

      <Sheet
        open={sheetOpen}
        title="Фільтри"
        onClose={() => setSheetOpen(false)}
        footer={
          <button type="button" onClick={() => setSheetOpen(false)} className="btn btn-primary min-h-13 w-full text-base">
            {data ? `Показати: ${plural(data.total)}` : 'Показати'}
          </button>
        }
      >
        <FilterPanel filters={filters} data={filterData.data} onChange={update} onReset={reset} activeCount={count} facets={facets} full />
      </Sheet>
    </>
  )
}
