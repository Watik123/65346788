import { formatDay, formatPrice, formatRating, type OfferDto } from '@znyzhky/shared'
import { ExternalIcon, StarIcon } from './icons'

/** Пропозиції всіх магазинів: від найдешевшої. На телефоні кожна це окремий блок, на ширших екранах рядок таблиці. */
export function OffersList({ offers, dataDay }: { offers: OfferDto[]; dataDay?: string | null }) {
  // Якщо всі магазини в наявності мають ту саму ціну, позначка «Найкраща» на кожному рядку нічого не каже
  const inStock = offers.filter((o) => o.inStock)
  const allSame = inStock.length > 1 && inStock.every((o) => o.isBest)
  const cols = 'md:grid-cols-[minmax(0,1.5fr)_minmax(0,1.1fr)_minmax(0,0.9fr)_minmax(0,0.9fr)_auto]'
  return (
    <div>
      <div className={`hidden gap-6 border-b border-line pb-3 text-sm text-ink-3 md:grid ${cols}`} aria-hidden="true">
        <span>Магазин</span>
        <span>Ціна</span>
        <span>Закреслена ціна</span>
        <span>Наявність</span>
        <span className="w-42" />
      </div>
      <ul className="border-t border-line md:border-t-0">
        {offers.map((o) => (
          <li key={o.shop.slug} className={`grid grid-cols-2 items-center gap-x-6 gap-y-2 border-b border-line py-5 md:gap-y-0 ${cols}`}>
            <div className="min-w-0">
              <p className={`truncate text-lg font-semibold ${o.inStock ? '' : 'text-ink-3'}`}>{o.shop.name}</p>
              {/* Назва в магазині: видно, що саме він продає під цією ціною */}
              {o.title && (
                <p className="mt-0.5 line-clamp-2 text-[0.8rem] leading-snug text-ink-3" title={o.title}>
                  {o.title}
                </p>
              )}
              {o.shop.rating !== null && (
                <p className="mt-0.5 inline-flex items-center gap-1 text-[0.8rem] text-ink-3" title="Рейтинг магазину">
                  <StarIcon size={12} /> Рейтинг {formatRating(o.shop.rating)}
                </p>
              )}
            </div>

            <div className="flex min-w-0 flex-wrap items-center justify-end gap-x-3 gap-y-1.5 md:justify-start">
              <p className={`price text-2xl ${o.inStock ? '' : 'text-ink-3'}`}>{formatPrice(o.price)}</p>
              {o.isBest && !allSame && <span className="rounded-md bg-ink px-2 py-1 text-xs font-semibold leading-none text-canvas">Найкраща ціна</span>}
            </div>

            <div className="text-[0.95rem] text-ink-3">
              {o.oldPrice !== null ? (
                <span title="Закреслена ціна, яку показує магазин. У розрахунку знижки ми її не враховуємо.">
                  <s>{formatPrice(o.oldPrice)}</s>
                </span>
              ) : (
                <span aria-label="Закресленої ціни немає">–</span>
              )}
            </div>

            <div className="text-right text-[0.95rem] md:text-left">
              {o.inStock ? (
                <span className="inline-flex items-center gap-2">
                  <span className="size-2 rounded-full bg-ink" aria-hidden="true" />
                  В наявності
                </span>
              ) : (
                <span className="text-ink-3">
                  Немає в наявності
                  {/* Магазин перестав показувати товар: кажемо, коли ми бачили цю ціну востаннє */}
                  {dataDay && o.lastSeenAt.slice(0, 10) < dataDay && <span className="block text-[0.8rem]">ціна від {formatDay(o.lastSeenAt.slice(0, 10))}</span>}
                </span>
              )}
            </div>

            <div className="col-span-2 mt-1 md:col-span-1 md:mt-0">
              <a href={o.url} target="_blank" rel="noopener noreferrer nofollow" className={`btn w-full md:w-42 ${o.inStock && o.isBest ? 'btn-primary' : 'btn-soft'}`}>
                До магазину
                <ExternalIcon size={16} strokeWidth={2} />
              </a>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
