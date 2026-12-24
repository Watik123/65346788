import { DEAL_STATUS_LABELS, formatPercent, formatPrice, formatShops, type CatalogItemDto } from '@znyzhky/shared'
import { Link } from 'react-router'
import { ArrowDownIcon } from './icons'
import { Media } from './Media'

/** Товар у каталозі й пошуку: фото, назва, найкраща ціна, скільки магазинів, позначки */
export function CatalogCard({ item }: { item: CatalogItemDto }) {
  const real = item.status === 'real'
  const change = item.dayChangePercent
  return (
    <article className="group relative flex min-w-0 gap-4">
      <Media imageUrl={item.imageUrl} alt={item.name} categorySlug={item.category.slug} brand={item.brand} className="size-28 shrink-0 rounded-2xl sm:size-32" />
      <div className="flex min-w-0 flex-1 flex-col py-0.5">
        <p className="text-[0.8rem] text-ink-3">{item.category.name}</p>
        <h3 className="mt-0.5 line-clamp-2 text-[0.95rem] font-medium leading-snug">
          <Link to={`/product/${item.id}`} className="outline-offset-4 after:absolute after:inset-0 after:rounded-2xl after:content-['']">
            {item.name}
          </Link>
        </h3>
        <div className="mt-auto flex flex-wrap items-center gap-x-2.5 gap-y-1.5 pt-2">
          {item.bestPrice !== null ? <span className="price text-[1.3rem]">{formatPrice(item.bestPrice)}</span> : <span className="text-sm text-ink-3">Зараз немає в наявності</span>}
          {real ? (
            <span className="tag text-sm" title="Справжня знижка: на стільки ціна нижча за типову">
              −{formatPercent(item.discountPercent)}
            </span>
          ) : (
            item.status === 'fake' && <span className="rounded-md bg-bad-weak px-2 py-1 text-xs font-semibold leading-none text-bad">{DEAL_STATUS_LABELS.fake}</span>
          )}
          {change <= -1 && (
            <span className="inline-flex items-center gap-1 rounded-md bg-surface-2 px-2 py-1 text-xs font-semibold leading-none">
              <ArrowDownIcon size={12} strokeWidth={2.5} />
              {formatPercent(-change)} за добу
            </span>
          )}
        </div>
        {item.bestPrice !== null && <p className="mt-1.5 text-[0.8rem] text-ink-3">{formatShops(item.shopsCount)}</p>}
      </div>
    </article>
  )
}
