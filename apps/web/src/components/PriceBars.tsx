import { formatPrice } from '@znyzhky/shared'

interface Props {
  /** Найкраща ціна по днях, остання — сьогоднішня */
  values: number[]
  /** Типова ціна: пунктир угорі. Відстань від нього до смужок і є знижка */
  base?: number | null | undefined
  /** Підпис для скрінрідерів, напр. «Ціна за 30 днів» */
  label: string
  height?: number
  /** Ширина смужки й проміжку в пікселях: цілі числа, щоб краї були чіткі */
  bar?: number
  gap?: number
  /** Смужки виростають під час появи: лише для одного великого цінника на сторінці */
  grow?: boolean
  className?: string
}

/** Скільки останніх днів тримається нинішня ціна (з допуском 1%) */
export function daysAtPrice(values: number[]): number {
  const last = values.at(-1)
  if (last === undefined) return 0
  let n = 1
  while (n < values.length && (values[values.length - 1 - n] as number) <= last * 1.01) n++
  return n
}

/**
 * Історія ціни як штрихкод на ціннику: смужка на день, темні — дні з нинішньою ціною. Висота рахується
 * від нуля, тож смужка коротша рівно на стільки, на скільки товар подешевшав: графік не перебільшує.
 */
export function PriceBars({ values, base, label, height = 32, bar = 2, gap = 1, grow = false, className = '' }: Props) {
  if (values.length < 2) return null
  const last = values[values.length - 1] as number
  const top = Math.max(base ?? 0, ...values)
  const y = (v: number) => Math.round((1 - v / top) * (height - 1))
  const step = bar + gap
  const width = values.length * step - gap
  const now = values.length - daysAtPrice(values)
  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      className={`${grow ? 'bars-grow' : ''} ${className}`}
      role="img"
      aria-label={`${label}: від ${formatPrice(Math.max(...values))} до ${formatPrice(last)}`}
    >
      {values.map((v, i) => (
        <rect key={i} x={i * step} y={y(v)} width={bar} height={height - y(v)} fill="currentColor" fillOpacity={i < now ? 0.26 : 1} style={grow ? ({ '--i': i } as React.CSSProperties) : undefined} />
      ))}
      {base ? <line x1={0} x2={width} y1={y(base) + 0.5} y2={y(base) + 0.5} stroke="currentColor" strokeOpacity={0.55} strokeDasharray="1 2" vectorEffect="non-scaling-stroke" /> : null}
    </svg>
  )
}
