import { DEFAULT_TOP_BUDGET, formatNumber, formatPrice, isFreshDrop, pickTop, pluralUk, TOP_BUDGETS } from '@znyzhky/shared'
import { useEffect, useMemo } from 'react'
import { Link, useSearchParams } from 'react-router'
import { FeedCard, FeedCardSkeleton } from '../components/FeedCard'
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
      <h1 className="text-balance text-[1.7rem] font-bold leading-tight tracking-tight sm:text-4xl">Топ до {formatPrice(budget)}</h1>
      <p className="mt-3 max-w-2xl text-pretty text-ink-2 sm:text-lg">
        Речі, які хочеться купити одразу. Кожна подешевшала щонайменше на 15% і зараз коштує найменше за місяць.
      </p>

      <div className="mt-5 flex flex-wrap items-center gap-2" role="group" aria-label="Бюджет">
        {TOP_BUDGETS.map((b) => (
          <button
            key={b}
            type="button"
            aria-pressed={b === budget}
            onClick={() => setParams(b === DEFAULT_TOP_BUDGET ? {} : { max: String(b) }, { replace: true })}
            className={`min-h-11 rounded-full border px-4 text-sm font-semibold ${b === budget ? 'border-accent bg-accent text-accent-ink' : 'border-line bg-surface text-ink hover:border-ink-3'}`}
          >
            до {formatPrice(b)}
          </button>
        ))}
      </div>

      <div className="mt-6">
        {isError ? (
          <div className="rounded-2xl border border-line bg-surface p-8 text-center">
            <p className="font-semibold">Не вдалося завантажити добірку</p>
            <button type="button" onClick={() => void refetch()} className="mt-4 min-h-11 rounded-full bg-ink px-5 text-sm font-semibold text-canvas">
              Спробувати ще раз
            </button>
          </div>
        ) : !isPending && items.length === 0 ? (
          <div className="rounded-2xl border border-line bg-surface p-8 text-center">
            <p className="font-semibold">Сьогодні нічого вартого уваги до {formatPrice(budget)}</p>
            <p className="mt-1 text-sm text-ink-2">Ціни оновлюємо щодня. Спробуйте більший бюджет або зазирніть завтра.</p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {isPending ? Array.from({ length: 8 }, (_, i) => <FeedCardSkeleton key={i} />) : items.map((item) => <FeedCard key={item.id} item={item} note={isFreshDrop(item) ? 'Щойно подешевшало' : undefined} />)}
          </div>
        )}
      </div>

      {data && items.length > 0 && (
        <p className="mt-8 text-center text-sm text-ink-3">
          Відібрали {items.length} із {formatNumber(data.length)} {pluralUk(data.length, 'справжньої знижки', 'справжніх знижок', 'справжніх знижок')}.{' '}
          <Link to={`/?maxPrice=${budget}`} className="font-medium text-accent underline-offset-4 hover:underline">
            Усі знижки до {formatPrice(budget)}
          </Link>
        </p>
      )}
    </>
  )
}
