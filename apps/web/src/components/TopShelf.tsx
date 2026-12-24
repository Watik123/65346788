import { DEFAULT_TOP_BUDGET, formatPercent, formatPrice, pickTop, type FeedItemDto } from '@znyzhky/shared'
import { useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import { useDeals } from '../lib/queries'
import { CategoryIcon, ChevronLeftIcon, ChevronRightIcon } from './icons'
import { hasOwnBack, Media } from './Media'
import { PriceBars } from './PriceBars'

const SHELF_SIZE = 10

/** Перша знахідка — великий жовтий цінник, фото на ньому чорно-біле, ніби надруковане на папері */
function LeadLabel({ item }: { item: FeedItemDto }) {
  const [failed, setFailed] = useState(false)
  return (
    <li className="group relative isolate flex w-[min(84vw,22rem)] shrink-0 snap-start scroll-ml-4 flex-col overflow-hidden rounded-2xl bg-tag p-4 text-tag-ink sm:w-[33rem] sm:scroll-ml-6 sm:rounded-3xl sm:p-6 xl:scroll-ml-8">
      {item.imageUrl && !failed ? (
        <img
          src={item.imageUrl}
          alt=""
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className={`absolute -z-10 mix-blend-multiply contrast-[1.15] grayscale transition-transform duration-700 ease-(--ease-out-soft) group-hover:scale-[1.04] ${hasOwnBack(item.imageUrl) ? 'right-4 top-4 h-[50%] rounded-xl sm:right-6 sm:top-6 sm:h-[62%] sm:rounded-2xl' : '-right-[4%] top-[4%] h-[62%] w-[56%] object-contain sm:top-[6%] sm:h-[74%] sm:w-[50%]'}`}
        />
      ) : (
        <CategoryIcon slug={item.category.slug} strokeWidth={1} className="absolute right-[9%] top-[13%] -z-10 size-[34%] opacity-35 sm:size-[36%]" />
      )}
      <p className="display text-[2.6rem] sm:text-[3.4rem]">−{formatPercent(item.discountPercent)}</p>
      <p className="mt-2 line-clamp-3 w-[48%] text-sm font-medium leading-snug sm:mt-3 sm:line-clamp-4 sm:text-base sm:leading-snug">
        <Link to={`/product/${item.id}`} className="after:absolute after:inset-0 after:content-['']">
          {item.name}
        </Link>
      </p>
      <div className="mt-auto flex flex-wrap items-end justify-between gap-x-4 gap-y-3 pt-6">
        <div>
          <p className="price text-[3.1rem] sm:text-[4.6rem]">{formatPrice(item.bestPrice)}</p>
          <p className="mt-2 text-sm text-tag-ink-2 sm:text-[0.95rem]">зазвичай {formatPrice(item.basePrice)}</p>
        </div>
        <PriceBars values={item.sparkline} base={item.basePrice} label="Найкраща ціна за 30 днів" height={52} bar={3} gap={2} grow className="mb-1 h-9 w-24 sm:h-[52px] sm:w-[148px]" />
      </div>
    </li>
  )
}

/** Полиця на головній: найкраще з «Топу до 5 000 ₴», гортається вбік. Немає чого показати — полиці немає */
export function TopShelf() {
  const { data } = useDeals()
  const items = useMemo(() => (data ? pickTop(data, DEFAULT_TOP_BUDGET, SHELF_SIZE) : []), [data])
  const list = useRef<HTMLUListElement>(null)
  const [edge, setEdge] = useState<'start' | 'end' | null>('start')
  const [lead, ...rest] = items
  if (!lead || items.length < 3) return null
  const onScroll = () => {
    const el = list.current
    if (el) setEdge(el.scrollLeft < 8 ? 'start' : el.scrollLeft + el.clientWidth > el.scrollWidth - 8 ? 'end' : null)
  }
  const turn = (side: 1 | -1) => list.current?.scrollBy({ left: side * list.current.clientWidth * 0.7, behavior: 'smooth' })
  return (
    <section className="mt-9" aria-labelledby="top-shelf">
      <div className="flex items-end justify-between gap-4">
        <h2 id="top-shelf" className="display text-[1.65rem] sm:text-4xl">
          Топ до {formatPrice(DEFAULT_TOP_BUDGET)}
        </h2>
        <div className="flex shrink-0 items-center gap-5">
          {/* Пальцем і тачпадом полиця гортається сама, а мишці без коліщатка вбік потрібні стрілки */}
          <div className="hidden gap-1.5 lg:pointer-fine:flex">
            <button type="button" aria-label="Гортати полицю назад" disabled={edge === 'start'} onClick={() => turn(-1)} className="btn btn-soft size-10 min-h-0 px-0 disabled:opacity-40">
              <ChevronLeftIcon size={18} />
            </button>
            <button type="button" aria-label="Гортати полицю далі" disabled={edge === 'end'} onClick={() => turn(1)} className="btn btn-soft size-10 min-h-0 px-0 disabled:opacity-40">
              <ChevronRightIcon size={18} />
            </button>
          </div>
          <Link to="/top" className="link text-[0.95rem]">
            Увесь топ
          </Link>
        </div>
      </div>
      <ul ref={list} onScroll={onScroll} className="-mx-4 mt-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:-mx-6 sm:mt-5 sm:gap-5 sm:px-6 xl:-mx-8 xl:px-8 [&::-webkit-scrollbar]:hidden">
        <LeadLabel key={lead.id} item={lead} />
        {rest.map((item) => (
          <li key={item.id} className="group relative w-40 shrink-0 snap-start scroll-ml-4 sm:w-52 sm:scroll-ml-6 xl:scroll-ml-8">
            <Media imageUrl={item.imageUrl} alt="" categorySlug={item.category.slug} brand={item.brand} className="aspect-square w-full rounded-2xl sm:rounded-3xl" />
            <span className="tag absolute right-2.5 top-2.5 text-[0.95rem] transition-transform duration-300 ease-(--ease-out-soft) group-hover:-rotate-3 group-hover:scale-110 sm:right-3 sm:top-3 sm:text-lg">−{formatPercent(item.discountPercent)}</span>
            <p className="mt-3 line-clamp-2 min-h-[2lh] text-sm font-medium leading-snug sm:mt-4 sm:text-[0.95rem]">
              <Link to={`/product/${item.id}`} className="after:absolute after:inset-0 after:rounded-2xl after:content-['']">
                {item.name}
              </Link>
            </p>
            <p className="price mt-2 text-[1.3rem] sm:mt-3 sm:text-[1.65rem]">{formatPrice(item.bestPrice)}</p>
            <p className="mt-1.5 text-[0.8rem] leading-tight text-ink-3">зазвичай {formatPrice(item.basePrice)}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}
