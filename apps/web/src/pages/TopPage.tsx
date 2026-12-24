import { DEFAULT_TOP_BUDGET, formatNumber, formatPrice, isFreshDrop, pickTop, pluralUk, TOP_BUDGETS } from '@znyzhky/shared'
import { useEffect, useMemo } from 'react'
import { Link, useSearchParams } from 'react-router'
import { FeedCard, FeedCardSkeleton } from '../components/FeedCard'
import { Notice } from '../components/Notice'
import { PageHead } from '../components/PageHead'
import { useDeals } from '../lib/queries'

/** Коротка добірка речей, які хочеться купити одразу. Правила відбору — у pickTop */
export function TopPage() {
  const [params, setParams] = useSearchParams()
  const budget = TOP_BUDGETS.find((b) => String(b) === params.get('max')) ?? DEFAULT_TOP_BUDGET
  const { data, isPending, isError, refetch } = useDeals()
  const items = useMemo(() => (data ? pickTop(data, budget) : []), [data, budget])

  useEffect(() => {
    document.title = `Топ до ${formatPrice(budget)} · Справжні знижки`
  }, [budget])

  return (
    <>
      <PageHead
        title={
          <>
            Топ до <span className="whitespace-nowrap">{formatPrice(budget)}</span>
          </>
        }
      >
        <p>Речі, які хочеться купити одразу. Кожна подешевшала щонайменше на 15% і зараз коштує найменше за місяць.</p>
      </PageHead>

      <div className="mt-7 flex flex-wrap items-center gap-2 sm:mt-10" role="group" aria-label="Бюджет">
        {TOP_BUDGETS.map((b) => (
          <button
            key={b}
            type="button"
            aria-pressed={b === budget}
            onClick={() => setParams(b === DEFAULT_TOP_BUDGET ? {} : { max: String(b) }, { replace: true })}
            className={`btn ${b === budget ? 'btn-primary' : 'btn-soft'}`}
          >
            до {formatPrice(b)}
          </button>
        ))}
      </div>

      <div className="mt-7 sm:mt-9">
        {isError ? (
          <Notice
            title="Не вдалося завантажити добірку"
            action={
              <button type="button" onClick={() => void refetch()} className="btn btn-primary">
                Спробувати ще раз
              </button>
            }
          />
        ) : !isPending && items.length === 0 ? (
          <Notice title={`Сьогодні нічого вартого уваги до ${formatPrice(budget)}`}>Ціни оновлюємо щодня. Спробуйте більший бюджет або зазирніть завтра.</Notice>
        ) : (
          <>
            <h2 className="sr-only">Добірка</h2>
            <div className="grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-5 sm:gap-y-12 lg:grid-cols-3 xl:grid-cols-4">
              {isPending ? Array.from({ length: 8 }, (_, i) => <FeedCardSkeleton key={i} />) : items.map((item) => <FeedCard key={item.id} item={item} note={isFreshDrop(item) ? 'Щойно подешевшало' : undefined} />)}
            </div>
          </>
        )}
      </div>

      {data && items.length > 0 && (
        <p className="mt-14 text-center text-sm text-ink-3">
          Відібрали {items.length} із {formatNumber(data.length)} {pluralUk(data.length, 'справжньої знижки', 'справжніх знижок', 'справжніх знижок')}.{' '}
          <Link to={`/?maxPrice=${budget}`} className="link">
            Усі знижки до {formatPrice(budget)}
          </Link>
        </p>
      )}
    </>
  )
}
