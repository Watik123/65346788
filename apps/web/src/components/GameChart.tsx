import { formatPrice, type GameRoundDto } from '@znyzhky/shared'
import type { CSSProperties } from 'react'
import { daysAtPrice } from './PriceBars'

/** Розв'язка: ціна кожного дня смужкою від нуля проти закресленої (пунктир). Смужки виростають одна за одною */
export function GameChart({ round }: { round: GameRoundDto }) {
  const { history, oldPrice, price, real } = round
  const top = Math.max(oldPrice, ...history)
  const now = history.length - daysAtPrice(history)
  return (
    <div className="w-full" role="img" aria-label={`Ціна за ${history.length} днів: від ${formatPrice(Math.max(...history))} до ${formatPrice(price)}. Закреслена ціна ${formatPrice(oldPrice)}`}>
      <div className="relative pt-6" aria-hidden="true">
        <div className="bars-grow flex h-24 items-end gap-0.5">
          {history.map((v, i) => (
            <span key={i} className={`flex-1 bg-current ${i < now ? 'opacity-25' : ''}`} style={{ height: `${(v / top) * 100}%`, '--i': i } as CSSProperties} />
          ))}
        </div>
        <p
          className={`price absolute inset-x-0 -translate-y-full border-b-2 border-dashed pb-1 text-sm font-semibold! ${real ? 'border-current' : 'border-bad text-bad'}`}
          style={{ top: `calc(1.5rem + ${(1 - oldPrice / top) * 6}rem + 1px)` }}
        >
          закреслена {formatPrice(oldPrice)}
        </p>
      </div>
      <p className="mt-1.5 flex justify-between text-xs opacity-70" aria-hidden="true">
        <span>{history.length} дн. тому</span>
        <span>сьогодні</span>
      </p>
    </div>
  )
}
