import { formatPercent, formatPrice, formatShops, type FeedItemDto } from '@znyzhky/shared'
import { Link } from 'react-router'
import { Media } from './Media'
import { PriceBars } from './PriceBars'
import { Rating } from './Rating'

/** Картка справжньої знижки в стрічці. Уся картка це посилання на сторінку товару. */
export function FeedCard({ item, note }: { item: FeedItemDto; note?: string | undefined }) {
  return (
    <article className="group relative flex min-w-0 flex-col">
      <div className="relative">
        <Media imageUrl={item.imageUrl} alt={item.name} categorySlug={item.category.slug} brand={item.brand} className="aspect-square w-full rounded-2xl sm:aspect-[8/7] sm:rounded-3xl" />
        {note && <span className="absolute bottom-2.5 left-2.5 rounded-[7px] bg-tag-ink px-2 py-1 text-xs font-semibold leading-none text-white sm:bottom-auto sm:left-3 sm:top-3">{note}</span>}
        <span className="tag absolute right-2.5 top-2.5 text-[0.95rem] transition-transform duration-300 ease-(--ease-out-soft) group-hover:-rotate-3 group-hover:scale-110 sm:right-3 sm:top-3 sm:text-lg" aria-label={`Знижка ${formatPercent(item.discountPercent)}`}>
          −{formatPercent(item.discountPercent)}
        </span>
      </div>

      <div className="flex flex-1 flex-col pt-3 sm:pt-4">
        <h3 className="line-clamp-2 min-h-[2lh] text-sm font-medium leading-snug text-ink sm:text-[0.95rem]">
          <Link to={`/product/${item.id}`} className="outline-offset-4 after:absolute after:inset-0 after:rounded-2xl after:content-['']">
            {item.name}
          </Link>
        </h3>

        <div className="mt-2 flex items-end justify-between gap-3 sm:mt-3">
          <div className="min-w-0">
            <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
              <span className="price text-[1.3rem] sm:text-[1.65rem]">{formatPrice(item.bestPrice)}</span>
              <span className="price hidden text-sm font-semibold! text-ink-2 sm:inline">−{formatPrice(item.discountAmount)}</span>
            </p>
            <p className="mt-1.5 text-[0.8rem] leading-tight text-ink-3">
              зазвичай <span className="whitespace-nowrap">{formatPrice(item.basePrice)}</span>
            </p>
          </div>
          <PriceBars values={item.sparkline} base={item.basePrice} label="Найкраща ціна за 30 днів" className="mb-0.5 hidden shrink-0 sm:block" />
        </div>

        <p className="mt-2 flex min-w-0 items-center gap-x-2 text-[0.8rem] text-ink-3 sm:mt-3">
          <Rating rating={item.rating} reviewCount={item.reviewCount} quiet />
          <span className="min-w-0 truncate">
            {item.bestShop.name}
            {item.bestShopsCount > 1 && ` і ще ${item.bestShopsCount - 1}`}
          </span>
          <span className="ml-auto hidden shrink-0 sm:inline">{formatShops(item.shopsCount)}</span>
        </p>
      </div>
    </article>
  )
}

export function FeedCardSkeleton() {
  return (
    <div aria-hidden="true">
      <div className="skeleton aspect-square w-full rounded-2xl sm:aspect-[8/7] sm:rounded-3xl" />
      <div className="flex flex-col gap-2.5 pt-4">
        <div className="skeleton h-4 w-full rounded-md" />
        <div className="skeleton h-4 w-2/3 rounded-md" />
        <div className="skeleton mt-1 h-7 w-1/2 rounded-md" />
        <div className="skeleton h-3 w-2/5 rounded-md" />
      </div>
    </div>
  )
}
