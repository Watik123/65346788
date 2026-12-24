import { COMPARE_SORTS, formatNumber, formatPercent, formatPrice, pluralUk, type CompareItemDto, type CompareQueryParams, type CompareSort, type FiltersResponse } from '@znyzhky/shared'
import { useCallback, useEffect, useMemo, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Checkbox } from '../components/Checkbox'
import { Media } from '../components/Media'
import { Notice } from '../components/Notice'
import { PageHead } from '../components/PageHead'
import { Pagination } from '../components/Pagination'
import { Select } from '../components/Select'
import { useCompare, useFilters } from '../lib/queries'

const LIMIT = 24
const GRID = 'grid gap-x-14 gap-y-12 sm:gap-y-16 lg:grid-cols-2'
const SORTS = new Set<string>(COMPARE_SORTS.map((s) => s.value))

function parseSearch(sp: URLSearchParams): CompareQueryParams {
  const sort = sp.get('sort') ?? 'spread'
  const page = Number(sp.get('page') ?? '1')
  return {
    category: sp.get('category') || undefined,
    sort: (SORTS.has(sort) ? sort : 'spread') as CompareSort,
    paperOnly: sp.get('paper') === '1',
    page: Number.isInteger(page) && page >= 1 ? page : 1,
    limit: LIMIT,
  }
}

function toSearch(q: CompareQueryParams): URLSearchParams {
  const sp = new URLSearchParams()
  if (q.category) sp.set('category', q.category)
  if (q.sort !== 'spread') sp.set('sort', q.sort)
  if (q.paperOnly) sp.set('paper', '1')
  if (q.page > 1) sp.set('page', String(q.page))
  return sp
}

/** Категорії списком для випадного меню: батьківські й вкладені з відступом */
function categoryOptions(nodes: FiltersResponse['categories'], depth = 0): { slug: string; label: string }[] {
  return nodes.flatMap((n) => [{ slug: n.slug, label: `${depth > 0 ? '— ' : ''}${n.name}` }, ...categoryOptions(n.children, depth + 1)])
}

const products = (n: number) => `${formatNumber(n)} ${pluralUk(n, 'товар', 'товари', 'товарів')}`

function CompareCard({ item }: { item: CompareItemDto }) {
  const same = item.spreadAmount === 0
  return (
    <article className="flex min-w-0 flex-col gap-5">
      <div className="group relative flex min-w-0 gap-4 sm:gap-5">
        <Media imageUrl={item.imageUrl} alt={item.name} categorySlug={item.category.slug} brand={item.brand} className="size-28 shrink-0 rounded-2xl sm:size-32" />
        <div className="flex min-w-0 flex-1 flex-col justify-center">
          <p className="text-[0.8rem] text-ink-3">
            {item.category.name} · {item.brand}
          </p>
          <h3 className="mt-0.5 line-clamp-2 font-medium leading-snug">
            <Link to={`/product/${item.id}`} className="outline-offset-4 after:absolute after:inset-0 after:rounded-2xl after:content-['']">
              {item.name}
            </Link>
          </h3>
          <p className={`mt-2.5 ${same ? 'text-[0.95rem] text-ink-3' : 'display text-[1.2rem] leading-tight font-bold! sm:text-[1.35rem]'}`}>
            {same ? 'Однакова ціна скрізь' : `Різниця ${formatPrice(item.spreadAmount)} (${formatPercent(item.spreadPercent)})`}
          </p>
        </div>
      </div>

      <ul className="divide-y divide-line border-y border-line" aria-label="Ціни в магазинах">
        {item.prices.map((p) => {
          const best = p.price === item.prices[0]?.price && !same
          return (
            <li key={p.shop.slug} className="flex min-h-12 items-center justify-between gap-3 py-2">
              <span className="flex min-w-0 items-center gap-2.5">
                <a href={p.url} target="_blank" rel="noopener noreferrer nofollow" className={`truncate underline-offset-4 hover:underline ${best ? 'font-semibold' : 'text-ink-2'}`} title={`Відкрити товар у магазині ${p.shop.name}`}>
                  {p.shop.name}
                </a>
                {best && <span className="shrink-0 rounded-md bg-ink px-2 py-1 text-xs font-semibold leading-none text-canvas">найдешевше</span>}
              </span>
              <span className="flex shrink-0 items-baseline gap-2.5">
                {p.oldPrice !== null && <s className="price text-[0.8rem] font-medium! text-ink-3">{formatPrice(p.oldPrice)}</s>}
                <span className={`price text-lg ${best ? '' : 'font-semibold! text-ink-2'}`}>{formatPrice(p.price)}</span>
              </span>
            </li>
          )
        })}
      </ul>

      {item.paper && (
        <p className="rounded-2xl bg-bad-weak px-4 py-3.5 text-[0.95rem] leading-snug">
          <span className="font-semibold text-bad">Знижка на папері. </span>
          {item.paper.shop.name} показує «−{formatPercent(item.paper.claimedPercent)}, було {formatPrice(item.paper.oldPrice)}», а {item.paper.plainShop.name} продає за {formatPrice(item.paper.plainPrice)} без жодної знижки.
        </p>
      )}
    </article>
  )
}

function Stat({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col justify-between gap-2 border-t border-line pt-3">
      <dt className="text-[0.8rem] leading-tight text-ink-3 sm:text-sm">{label}</dt>
      <dd className="price text-[1.35rem] sm:text-3xl">{children}</dd>
    </div>
  )
}

export function ComparePage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const q = useMemo(() => parseSearch(searchParams), [searchParams])
  const compare = useCompare(q)
  const filters = useFilters()

  useEffect(() => {
    document.title = 'Порівняння цін: справжні знижки'
  }, [])

  const update = useCallback((patch: Partial<CompareQueryParams>) => setSearchParams(toSearch({ ...q, page: 1, ...patch })), [q, setSearchParams])
  const goToPage = useCallback(
    (page: number) => {
      setSearchParams(toSearch({ ...q, page }))
      window.scrollTo({ top: 0 })
    },
    [q, setSearchParams],
  )

  const data = compare.data
  const summary = data?.summary

  return (
    <>
      <PageHead title="Порівняння цін">
        <p>
          Той самий товар у різних магазинах сьогодні: де дешевше і де магазин показує знижку, якої немає в інших. Велика різниця буває й через те, що магазин продає іншу
          версію товару, тож перед покупкою звірте назву на його сторінці.
        </p>
      </PageHead>

      {summary && summary.products > 0 && (
        <dl className="mt-8 grid grid-cols-3 gap-3 sm:mt-12 sm:gap-8">
          <Stat label="Товарів у 2+ магазинах">{formatNumber(summary.products)}</Stat>
          <Stat label="Ціна однакова">
            {formatNumber(summary.samePrice)} <span className="hidden text-lg font-medium text-ink-3 sm:inline">{formatPercent((summary.samePrice / summary.products) * 100)}</span>
          </Stat>
          <Stat label="Знижок на папері">
            <span className="text-bad">{formatNumber(summary.paper)}</span>
          </Stat>
        </dl>
      )}

      <div className="mt-8 flex flex-wrap items-center gap-2 sm:mt-12">
        {/* Два списки завжди в одному рядку, довгі назви скорочуються */}
        <div className="flex min-w-0 max-w-full gap-2">
          <label htmlFor="compare-category" className="sr-only">
            Категорія
          </label>
          <Select id="compare-category" className="max-w-[58%] shrink-0 sm:max-w-none" active={!!q.category} value={q.category ?? ''} onChange={(e) => update({ category: e.target.value || undefined })}>
            <option value="">Усі категорії</option>
            {categoryOptions(filters.data?.categories ?? []).map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.label}
              </option>
            ))}
          </Select>

          <label htmlFor="compare-sort" className="sr-only">
            Сортувати
          </label>
          <Select id="compare-sort" value={q.sort} onChange={(e) => update({ sort: e.target.value as CompareSort })}>
            {COMPARE_SORTS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
        </div>

        <label htmlFor="compare-paper" className="btn btn-soft cursor-pointer gap-2.5 px-4 font-medium!">
          <Checkbox id="compare-paper" checked={q.paperOnly ?? false} onChange={(paperOnly) => update({ paperOnly })} />
          Лише знижки на папері
        </label>

        <p className="mt-3 w-full text-ink-3 sm:ml-auto sm:mt-0 sm:w-auto" aria-live="polite">
          {data ? <span className="display text-[1.35rem] text-ink">{products(data.total)}</span> : 'Завантажуємо…'}
          {data && data.pages > 1 && <span className="ml-2 text-sm">сторінка {data.page} з {data.pages}</span>}
        </p>
      </div>

      <div className="mt-7 sm:mt-10">
        {compare.isError && !data ? (
          <Notice
            title="Не вдалося завантажити порівняння"
            action={
              <button type="button" onClick={() => compare.refetch()} className="btn btn-primary">
                Спробувати ще раз
              </button>
            }
          >
            Перевірте з’єднання та спробуйте ще раз.
          </Notice>
        ) : compare.isPending ? (
          <div className={GRID} aria-busy="true" aria-label="Завантажуємо порівняння">
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="skeleton h-72 rounded-3xl" />
            ))}
          </div>
        ) : data && data.items.length === 0 ? (
          <Notice title="Таких товарів немає">Виберіть іншу категорію або зніміть позначку «Лише знижки на папері».</Notice>
        ) : (
          data && (
            <>
              <h2 className="sr-only">Товари</h2>
              <div className={`${GRID} ${compare.isFetching && !compare.isPending ? 'is-refetching' : ''}`}>
                {data.items.map((item) => (
                  <CompareCard key={item.id} item={item} />
                ))}
              </div>
              <Pagination page={data.page} pages={data.pages} onChange={goToPage} />
            </>
          )
        )}
      </div>
    </>
  )
}
