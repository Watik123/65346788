import { formatPrice, type GameRoundDto } from '@znyzhky/shared'

const W = 300
const H = 100

/** Розв'язка: справжня ціна по днях проти закресленої (пунктир). Лінія проявляється зліва направо */
export function GameChart({ round }: { round: GameRoundDto }) {
  const { history, oldPrice, price, real } = round
  const top = Math.max(oldPrice, ...history)
  const bottom = Math.min(...history) - (top - Math.min(...history)) * 0.25
  const y = (v: number) => 6 + (1 - (v - bottom) / (top - bottom || 1)) * (H - 12)
  const x = (i: number) => (history.length < 2 ? W : (i / (history.length - 1)) * W)
  // Сходинками: ціна тримається весь день, а не пливе між днями
  const line = history.map((v, i) => (i === 0 ? `M0 ${y(v)}` : `H${x(i)} V${y(v)}`)).join(' ')
  const color = real ? 'var(--accent)' : 'var(--bad)'
  const pct = (v: number) => `${(y(v) / H) * 100}%`
  return (
    <figure className="w-full" role="img" aria-label={`Ціна за ${history.length} днів: від ${formatPrice(Math.max(...history))} до ${formatPrice(price)}. Закреслена ціна ${formatPrice(oldPrice)}`}>
      <div className="relative h-28" aria-hidden="true">
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
          <line x1="0" x2={W} y1={y(oldPrice)} y2={y(oldPrice)} stroke="var(--ink-3)" strokeWidth={1.5} strokeDasharray="5 5" vectorEffect="non-scaling-stroke" />
          <g className="game-draw">
            <path d={`${line} V${H} H0 Z`} fill={color} fillOpacity={0.12} />
            <path d={line} fill="none" stroke={color} strokeWidth={3} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          </g>
        </svg>
        <span className="tabular absolute left-0 rounded bg-surface/85 px-1 text-xs text-ink-3" style={{ top: `calc(${pct(oldPrice)} + 4px)` }}>
          закреслена {formatPrice(oldPrice)}
        </span>
        <span className="tabular absolute right-0 -translate-y-full rounded bg-surface/85 px-1 text-xs font-bold text-ink" style={{ top: `calc(${pct(price)} - 4px)` }}>
          {formatPrice(price)}
        </span>
      </div>
      <figcaption className="mt-1 flex justify-between text-xs text-ink-3" aria-hidden="true">
        <span>{history.length} дн. тому</span>
        <span>сьогодні</span>
      </figcaption>
    </figure>
  )
}
