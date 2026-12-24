import { CATALOG_SORTS, formatNumber, pluralUk, type CatalogQueryParams, type CatalogSort, type FiltersResponse } from '@znyzhky/shared'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { CatalogCard } from '../components/CatalogCard'
import { CategoryIcon, CloseIcon, SearchIcon } from '../components/icons'
import { hasOwnBack } from '../components/Media'
import { Notice } from '../components/Notice'
import { PageHead } from '../components/PageHead'
import { Pagination } from '../components/Pagination'
import { Select } from '../components/Select'
import { useCatalog, useDeals, useFilters } from '../lib/queries'

const LIMIT = 24
const GRID = 'grid gap-x-8 gap-y-7 sm:gap-y-10 md:grid-cols-2 xl:grid-cols-3'
const SORTS = new Set<string>(CATALOG_SORTS.map((s) => s.value))

function parseSearch(sp: URLSearchParams): CatalogQueryParams {
  const sort = sp.get('sort') ?? 'popular'
  const page = Number(sp.get('page') ?? '1')
  return {
    category: sp.get('category') || undefined,
    q: sp.get('q')?.trim() || undefined,
    sort: (SORTS.has(sort) ? sort : 'popular') as CatalogSort,
    page: Number.isInteger(page) && page >= 1 ? page : 1,
    limit: LIMIT,
  }
}

function toSearch(q: CatalogQueryParams): URLSearchParams {
  const sp = new URLSearchParams()
  if (q.q) sp.set('q', q.q)
  if (q.category) sp.set('category', q.category)
  if (q.sort !== 'popular') sp.set('sort', q.sort)
  if (q.page > 1) sp.set('page', String(q.page))
  return sp
}

/** Категорії списком для випадного меню: батьківські й вкладені з відступом */
function categoryOptions(nodes: FiltersResponse['categories'], depth = 0): { slug: string; label: string }[] {
  return nodes.flatMap((n) => [{ slug: n.slug, label: `${depth > 0 ? '— ' : ''}${n.name}` }, ...categoryOptions(n.children, depth + 1)])
}

const products = (n: number) => `${formatNumber(n)} ${pluralUk(n, 'товар', 'товари', 'товарів')}`

/** Фото товару з цієї категорії в кутку плитки; немає його — великий значок */
function TilePhoto({ slug, imageUrl }: { slug: string; imageUrl: string | undefined }) {
  const [failed, setFailed] = useState(false)
  if (!imageUrl || failed) return <CategoryIcon slug={slug} strokeWidth={1} className="absolute bottom-[8%] right-[8%] size-[38%] opacity-45" />
  return (
    <img
      src={imageUrl}
      alt=""
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`absolute transition-transform duration-500 ease-(--ease-out-soft) group-hover:scale-[1.06] ${hasOwnBack(imageUrl) ? 'bottom-3 right-3 h-[54%] rounded-xl sm:rounded-2xl' : 'bottom-[6%] right-[5%] h-[56%] w-[58%] object-contain object-right-bottom'}`}
    />
  )
}

/** Плитки категорій: з них починають, коли ще нічого не шукали й не вибрали */
function CategoryTiles({ categories }: { categories: FiltersResponse['categories'] }) {
  const { data: deals } = useDeals()
  // На плитку — фото найцікавішої знижки категорії (вони вже завантажені разом зі стрічкою), краще на світлому тлі
  const photos = useMemo(() => {
    const m = new Map<string, string>()
    for (const { imageUrl, category } of deals ?? []) {
      const taken = m.get(category.slug)
      if (imageUrl && (!taken || (hasOwnBack(taken) && !hasOwnBack(imageUrl)))) m.set(category.slug, imageUrl)
    }
    return m
  }, [deals])
  return (
    <div className="flex flex-col gap-12 sm:gap-16">
      {categories.map((group) => (
        <section key={group.slug} aria-labelledby={`cat-${group.slug}`}>
          <h2 id={`cat-${group.slug}`} className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <Link to={`/catalog?category=${group.slug}`} className="display text-[1.65rem] transition-colors hover:text-ink-2 sm:text-4xl">
              {group.name}
            </Link>
            <span className="text-ink-3">{formatNumber(group.productCount)}</span>
          </h2>
          <ul className="mt-4 grid grid-cols-2 gap-2.5 sm:mt-6 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
            {group.children.map((c) => (
              <li key={c.slug}>
                <Link to={`/catalog?category=${c.slug}`} className="stage group relative flex aspect-[1/1] flex-col overflow-hidden rounded-2xl p-3.5 sm:aspect-[7/6] sm:rounded-3xl sm:p-5">
                  <TilePhoto slug={c.slug} imageUrl={photos.get(c.slug)} />
                  <span className="relative hyphens-auto text-base font-semibold leading-[1.15] text-tag-ink [overflow-wrap:anywhere] sm:text-lg sm:leading-[1.15]">{c.name}</span>
                  <span className="relative mt-1.5 text-[0.8rem] leading-tight">
                    {formatNumber(c.productCount)}
                    {c.dealCount > 0 && ` · ${c.dealCount} ${pluralUk(c.dealCount, 'знижка', 'знижки', 'знижок')}`}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

/** Каталог: усі товари, які ми відстежуємо, з пошуком за назвою. Звідси знаходять товар, якого немає серед знижок. */
export function CatalogPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const q = useMemo(() => parseSearch(searchParams), [searchParams])
  // Нічого не шукали й не вибрали: показуємо категорії, а не всі тисячі товарів підряд
  const landing = !q.q && !q.category && q.sort === 'popular' && q.page === 1
  const catalog = useCatalog(q, !landing)
  const filters = useFilters()
  const [text, setText] = useState(q.q ?? '')

  useEffect(() => {
    document.title = q.q ? `${q.q}: пошук` : 'Каталог: справжні знижки'
  }, [q.q])
  useEffect(() => setText(q.q ?? ''), [q.q])

  const update = useCallback(
    (patch: Partial<CatalogQueryParams>, opts: { replace?: boolean } = {}) => setSearchParams(toSearch({ ...q, page: 1, ...patch }), opts),
    [q, setSearchParams],
  )
  // Пошук під час набору: за мить після останньої літери, без нового запису в історії на кожну літеру
  useEffect(() => {
    const next = text.trim() || undefined
    if (next === q.q) return
    const timer = setTimeout(() => update({ q: next }, { replace: true }), 350)
    return () => clearTimeout(timer)
  }, [text, q.q, update])
  const goToPage = useCallback(
    (page: number) => {
      setSearchParams(toSearch({ ...q, page }))
      window.scrollTo({ top: 0 })
    },
    [q, setSearchParams],
  )

  const data = catalog.data
  const total = filters.data?.productCount

  return (
    <>
      <PageHead title="Каталог">
        <p>Усі товари, за цінами яких ми стежимо{total ? `: ${products(total)}` : ''}. На сторінці товару видно ціни в магазинах, історію ціни й чи справжня знижка.</p>
      </PageHead>

      <form
        role="search"
        className="mt-7 flex max-w-2xl items-center gap-2 sm:mt-10"
        onSubmit={(e) => {
          e.preventDefault()
          update({ q: text.trim() || undefined })
        }}
      >
        <div className="field h-13 flex-1 gap-3 rounded-2xl pl-4 pr-2">
          <SearchIcon size={18} className="shrink-0 text-ink-3" />
          <label htmlFor="catalog-search" className="sr-only">
            Пошук товару
          </label>
          <input
            id="catalog-search"
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Назва або модель, наприклад: iPhone 17 256"
            className="h-full w-full min-w-0 bg-transparent placeholder:text-ink-3"
          />
          {text && (
            <button
              type="button"
              aria-label="Очистити пошук"
              onClick={() => {
                setText('')
                if (q.q) update({ q: undefined })
              }}
              className="grid size-9 shrink-0 place-items-center rounded-[0.6rem] text-ink-3 hover:bg-surface-3 hover:text-ink"
            >
              <CloseIcon size={16} />
            </button>
          )}
        </div>
        <button type="submit" className="btn btn-primary h-13 shrink-0 rounded-2xl px-5">
          Знайти
        </button>
      </form>

      {landing && filters.data ? (
        <div className="mt-10 sm:mt-14">
          <CategoryTiles categories={filters.data.categories} />
          <p className="mt-12 text-ink-2">
            Або перегляньте{' '}
            <Link to="/catalog?sort=drop" className="link">
              товари, що подешевшали за останню добу
            </Link>
            .
          </p>
        </div>
      ) : (
        <>
          <div className="mt-3 flex flex-wrap items-center gap-2 sm:mt-4">
            {/* Два списки завжди в одному рядку, довгі назви скорочуються */}
            <div className="flex min-w-0 max-w-full gap-2">
              <label htmlFor="catalog-category" className="sr-only">
                Категорія
              </label>
              <Select id="catalog-category" className="max-w-[58%] shrink-0 sm:max-w-none" active={!!q.category} value={q.category ?? ''} onChange={(e) => update({ category: e.target.value || undefined })}>
                <option value="">Усі категорії</option>
                {categoryOptions(filters.data?.categories ?? []).map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.label}
                  </option>
                ))}
              </Select>

              <label htmlFor="catalog-sort" className="sr-only">
                Сортувати
              </label>
              <Select id="catalog-sort" value={q.sort} onChange={(e) => update({ sort: e.target.value as CatalogSort })}>
                {CATALOG_SORTS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </Select>
            </div>

            <p className="mt-3 w-full text-ink-3 sm:ml-auto sm:mt-0 sm:w-auto" aria-live="polite">
              {data ? <span className="display text-[1.35rem] text-ink">{products(data.total)}</span> : 'Завантажуємо…'}
              {data && data.pages > 1 && <span className="ml-2 text-sm">сторінка {data.page} з {data.pages}</span>}
            </p>
          </div>

          <div className="mt-6 sm:mt-9">
            {catalog.isError && !data ? (
              <Notice
                title="Не вдалося завантажити каталог"
                action={
                  <button type="button" onClick={() => catalog.refetch()} className="btn btn-primary">
                    Спробувати ще раз
                  </button>
                }
              >
                Перевірте з’єднання та спробуйте ще раз.
              </Notice>
            ) : catalog.isPending ? (
              <div className={GRID} aria-busy="true" aria-label="Завантажуємо каталог">
                {Array.from({ length: 9 }, (_, i) => (
                  <div key={i} className="skeleton h-32 rounded-2xl" />
                ))}
              </div>
            ) : data && data.items.length === 0 ? (
              <Notice title="Нічого не знайшлося">
                Спробуйте коротший запит (лише модель, без кольору й обсягу пам’яті) або іншу категорію. Ми стежимо за технікою з дев’яти магазинів, тож якогось товару може просто
                не бути.
              </Notice>
            ) : (
              data && (
                <>
                  <h2 className="sr-only">Знайдені товари</h2>
                  <div className={`${GRID} ${catalog.isFetching && !catalog.isPending ? 'is-refetching' : ''}`}>
                    {data.items.map((item) => (
                      <CatalogCard key={item.id} item={item} />
                    ))}
                  </div>
                  <Pagination page={data.page} pages={data.pages} onChange={goToPage} />
                </>
              )
            )}
          </div>
        </>
      )}
    </>
  )
}
