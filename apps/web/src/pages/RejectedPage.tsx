import { formatNumber, formatPrice, type RejectedItemDto } from '@znyzhky/shared'
import { useEffect } from 'react'
import { Link } from 'react-router'
import { ClaimCompare } from '../components/ClaimCompare'
import { Media } from '../components/Media'
import { Notice } from '../components/Notice'
import { PageHead } from '../components/PageHead'
import { useRejected } from '../lib/queries'

const GRID = 'grid gap-x-10 gap-y-12 md:grid-cols-2 xl:grid-cols-3'

/** Дута знижка: фото чорно-біле, жовтого цінника вона не дістала */
function RejectedCard({ item }: { item: RejectedItemDto }) {
  const main = item.reasons[0]
  return (
    <article className="group relative flex flex-col gap-5 border-t border-line pt-5">
      <div className="flex gap-4">
        <Media imageUrl={item.imageUrl} alt="" categorySlug={item.category.slug} brand={item.brand} className="size-24 shrink-0 rounded-2xl [--stage-filter:grayscale(1)] sm:size-28" />
        <div className="min-w-0">
          <p className="text-[0.8rem] text-ink-3">{item.category.name}</p>
          <h3 className="mt-0.5 line-clamp-2 text-[0.95rem] font-medium leading-snug">
            <Link to={`/product/${item.id}`} className="outline-offset-4 after:absolute after:inset-0 after:content-['']">
              {item.name}
            </Link>
          </h3>
          <p className="price mt-2.5 text-[1.3rem]">{formatPrice(item.bestPrice)}</p>
          {item.basePrice !== null && <p className="mt-1.5 text-[0.8rem] leading-tight text-ink-3">типова ціна {formatPrice(item.basePrice)}</p>}
        </div>
      </div>

      {item.claimedPercent !== null ? <ClaimCompare claimed={item.claimedPercent} real={item.discountPercent} /> : <p className="font-medium">Магазин знижку не заявляє, але ціна нестабільна.</p>}

      {main && <p className="text-pretty text-sm leading-snug text-ink-2">{main.text}</p>}
    </article>
  )
}

export function RejectedPage() {
  const rejected = useRejected()
  useEffect(() => {
    document.title = 'Відсіяні знижки'
  }, [])

  return (
    <>
      <PageHead title="Знижки, які ми відсіяли">
        <p>
          Магазини показують ці «акції», але порівняно з типовою ціною ринку вони не підтверджуються: ціну підняли перед зниженням, вона стрибає, або закреслена ціна
          нічим не підкріплена.
        </p>
      </PageHead>

      <div className="mt-9 sm:mt-14">
        {rejected.isPending ? (
          <div className={GRID} aria-hidden="true">
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="skeleton h-64 rounded-3xl" />
            ))}
          </div>
        ) : rejected.isError ? (
          <Notice
            title="Не вдалося завантажити список"
            action={
              <button type="button" onClick={() => rejected.refetch()} className="btn btn-primary">
                Спробувати ще раз
              </button>
            }
          />
        ) : rejected.data.items.length === 0 ? (
          <Notice title="Відсіяних знижок зараз немає" />
        ) : (
          <>
            <p className="mb-6 text-ink-2">
              <span className="display mr-2 text-[1.35rem] text-ink">Відсіяно: {formatNumber(rejected.data.total)}</span> Спершу ті, де магазин обіцяє найбільше.
            </p>
            <h2 className="sr-only">Відсіяні товари</h2>
            <div className={GRID}>
              {rejected.data.items.map((item) => (
                <RejectedCard key={item.id} item={item} />
              ))}
            </div>
          </>
        )}
      </div>
    </>
  )
}
