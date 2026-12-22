import { DEFAULT_TOP_BUDGET, formatPercent, formatPrice, pickTop } from '@znyzhky/shared'
import { useMemo } from 'react'
import { Link } from 'react-router'
import { useDeals } from '../lib/queries'
import { Media } from './Media'

const SHELF_SIZE = 10

/** Полиця на головній: найкраще з «Топу до 5 000 ₴», гортається вбік. Немає чого показати — полиці немає */
export function TopShelf() {
  const { data } = useDeals()
  const items = useMemo(() => (data ? pickTop(data, DEFAULT_TOP_BUDGET, SHELF_SIZE) : []), [data])
  if (items.length < 3) return null
  return (
    <section className="mt-8" aria-labelledby="top-shelf">
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="top-shelf" className="text-xl font-bold tracking-tight">
          Топ до {formatPrice(DEFAULT_TOP_BUDGET)}
        </h2>
        <Link to="/top" className="shrink-0 text-sm font-medium text-accent underline-offset-4 hover:underline">
          Увесь топ
        </Link>
      </div>
      <ul className="-mx-4 mt-3 flex snap-x gap-3 overflow-x-auto px-4 pb-3 [scrollbar-width:thin] sm:-mx-6 sm:px-6">
        {items.map((item) => (
          <li key={item.id} className="relative w-44 shrink-0 snap-start scroll-ml-4 sm:scroll-ml-6 overflow-hidden rounded-2xl border border-line bg-surface focus-within:shadow-md hover:shadow-md sm:w-52">
            <Media imageUrl={item.imageUrl} alt="" categorySlug={item.category.slug} brand={item.brand} className="aspect-square w-full" />
            <span className="absolute right-2 top-2 rounded-full bg-accent px-2 py-0.5 text-sm font-bold text-accent-ink tabular">−{formatPercent(item.discountPercent)}</span>
            <div className="p-3">
              <p className="line-clamp-2 min-h-[2lh] text-sm font-semibold leading-snug">
                <Link to={`/product/${item.id}`} className="after:absolute after:inset-0 after:content-['']">
                  {item.name}
                </Link>
              </p>
              <p className="mt-2 text-lg font-bold tracking-tight">{formatPrice(item.bestPrice)}</p>
              <p className="text-xs text-ink-3">зазвичай {formatPrice(item.basePrice)}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
