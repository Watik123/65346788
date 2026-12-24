import { formatDay, formatNumber, formatPrice, type ProductDetailResponse } from '@znyzhky/shared'
import { useMemo, useState } from 'react'
import { Area, CartesianGrid, ComposedChart, Line, ReferenceDot, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

const RANGES = [30, 60, 90] as const
type Range = (typeof RANGES)[number]

interface Props {
  product: ProductDetailResponse
  /** Магазини в порядку, що дає кожному постійний колір на всіх сторінках */
  shopOrder: string[]
  /** Остання доба, за яку є ціни: якщо графік закінчується раніше, остання точка — не «сьогодні» */
  dataDay?: string | null
}

type Row = { date: string } & Record<string, number | string | undefined>

const DAY_MS = 86_400_000
const dayMs = (iso: string) => Date.parse(`${iso}T00:00:00Z`)

function shopColor(slug: string, order: string[]): string {
  const i = order.indexOf(slug)
  return i >= 0 && i < 9 ? `var(--c-shop-${i + 1})` : 'var(--ink-3)'
}

const NICE_STEPS = [50, 100, 200, 250, 500, 1000, 2000, 2500, 5000, 10_000, 20_000, 25_000, 50_000, 100_000]

/**
 * Межі й поділки осі цін: круглі значення з однаковим кроком (5 000, 5 500, 6 000…), не більше шести.
 * Без явних поділок бібліотека ділить вісь на рівні частини й підписує 5 650, 6 300, 6 950.
 */
export function niceAxis(min: number, max: number): { domain: [number, number]; ticks: number[] } {
  const span = Math.max(max - min, max * 0.04, 1)
  const lo = min - span * 0.08
  const hi = max + span * 0.08
  const step = NICE_STEPS.find((s) => Math.ceil(hi / s) - Math.floor(lo / s) <= 5) ?? (NICE_STEPS[NICE_STEPS.length - 1] as number)
  const from = Math.max(0, Math.floor(lo / step) * step)
  const to = Math.ceil(hi / step) * step
  const ticks: number[] = []
  for (let v = from; v <= to; v += step) ticks.push(v)
  return { domain: [from, to], ticks }
}

interface TipProps {
  active?: boolean
  label?: string | number
  payload?: { dataKey?: string | number; value?: number | string; color?: string }[]
  names: Map<string, string>
}

function ChartTooltip({ active, label, payload, names }: TipProps) {
  if (!active || !payload?.length || typeof label !== 'string') return null
  const rows = payload.filter((p) => typeof p.value === 'number' && p.dataKey !== undefined && names.has(String(p.dataKey)))
  if (!rows.length) return null
  return (
    <div className="min-w-48 rounded-2xl bg-surface px-4 py-3 text-sm shadow-float">
      <p className="mb-1.5 text-ink-3">{formatDay(label)}</p>
      <ul className="flex flex-col gap-1">
        {rows.map((r) => (
          <li key={String(r.dataKey)} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-2 text-ink-2">
              <span className="h-[3px] w-3.5 rounded-full" style={{ background: r.color }} aria-hidden="true" />
              {names.get(String(r.dataKey))}
            </span>
            <span className="price text-[0.95rem]">{formatPrice(r.value as number)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Місце над графіком, де висить цінник */
const TOP = 48

/** Цінник із сьогоднішньою ціною: висить над кінцем лінії, тож саму лінію не закриває. Жовтий, якщо знижка справжня */
function LastPrice({ cx = 0, cy = 0, text, real }: { cx?: number; cy?: number; text: string; real: boolean }) {
  const w = text.length * 8.6 + 18
  const right = cx + 8
  return (
    <g>
      <line x1={cx} x2={cx} y1={32} y2={cy} stroke={real ? 'var(--tag)' : 'var(--ink)'} strokeWidth={real ? 2.5 : 1.5} />
      <rect x={right - w} y={2} width={w} height={30} rx={8} fill={real ? 'var(--tag)' : 'var(--ink)'} />
      <text x={right - w / 2} y={22.5} textAnchor="middle" fill={real ? 'var(--tag-ink)' : 'var(--canvas)'} fontSize={16} fontWeight={700} className="[font-stretch:100%] [letter-spacing:-0.02em]">
        {text}
      </text>
      <circle cx={cx} cy={cy} r={5} fill="var(--ink)" stroke="var(--canvas)" strokeWidth={2} />
    </g>
  )
}

export function PriceHistoryChart({ product, shopOrder, dataDay }: Props) {
  const [range, setRange] = useState<Range>(90)
  const [visibleShops, setVisibleShops] = useState<Set<string>>(new Set())
  const { market, shops } = product.history
  const basePrice = product.deal?.basePrice ?? null
  const real = product.deal?.status === 'real'

  const model = useMemo(() => {
    const last = market.at(-1)
    if (!last) return null
    const cutoff = dayMs(last.date) - (range - 1) * DAY_MS
    const rows = new Map<string, Row>()
    const ensure = (date: string) => rows.get(date) ?? (rows.set(date, { date }), rows.get(date) as Row)

    for (const p of market) {
      if (dayMs(p.date) < cutoff) continue
      const row = ensure(p.date)
      row['market'] = p.price
      row['area'] = p.price // окреме поле для заливки, щоб ключі серій не дублювались
    }
    for (const s of shops) for (const p of s.points) if (dayMs(p.date) >= cutoff) ensure(p.date)[s.slug] = p.price

    const data = [...rows.values()].sort((a, b) => a.date.localeCompare(b.date))
    // Дні, коли вже діє нинішня ціна: окреме поле, щоб зафарбувати лише їх
    for (let i = data.length - 1; i >= 0; i--) {
      const row = data[i] as Row
      const price = row['market']
      if (typeof price !== 'number') continue
      if (price > last.price * 1.01) break
      row['now'] = price
    }
    return { data, last, cutoff }
  }, [market, shops, range])

  if (!model || model.data.length < 2) {
    return <p className="text-sm text-ink-2">Замало даних для графіка.</p>
  }

  const { data, last } = model
  const visible = shops.filter((s) => visibleShops.has(s.slug))

  const values: number[] = []
  for (const row of data) {
    const m = row['market']
    if (typeof m === 'number') values.push(m)
    for (const s of visible) {
      const v = row[s.slug]
      if (typeof v === 'number') values.push(v)
    }
  }
  if (basePrice !== null) values.push(basePrice)
  const yAxis = niceAxis(Math.min(...values), Math.max(...values))

  const names = new Map<string, string>([['market', 'Найкраща ціна'], ...visible.map((s): [string, string] => [s.slug, s.name])])
  const lo = Math.min(...data.map((r) => r['market'] as number).filter((v) => typeof v === 'number'))
  const hi = Math.max(...data.map((r) => r['market'] as number).filter((v) => typeof v === 'number'))
  // Товару вже ніде немає: графік закінчується днем, коли його бачили востаннє
  const isToday = !dataDay || last.date >= dataDay
  const lastLabel = isToday ? 'сьогодні' : `остання ціна, ${formatDay(last.date)}`
  const summary = `Графік найкращої ціни за ${range} днів: від ${formatPrice(lo)} до ${formatPrice(hi)}, ${isToday ? 'зараз' : 'востаннє'} ${formatPrice(last.price)}`

  const toggleShop = (slug: string) =>
    setVisibleShops((cur) => {
      const next = new Set(cur)
      if (next.has(slug)) next.delete(slug)
      else next.add(slug)
      return next
    })

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div role="radiogroup" aria-label="Період графіка" className="inline-flex rounded-[0.8rem] bg-surface-2 p-1">
          {RANGES.map((r) => (
            <button
              key={r}
              type="button"
              role="radio"
              aria-checked={range === r}
              onClick={() => setRange(r)}
              className={`min-h-9 rounded-[0.6rem] px-4 text-[0.95rem] font-medium transition-colors ${range === r ? 'bg-ink text-canvas' : 'text-ink-2 hover:text-ink'}`}
            >
              {r} днів
            </button>
          ))}
        </div>

        <ul className="flex flex-wrap items-center gap-2" aria-label="Ціни магазинів на графіку">
          {shops.map((s) => {
            const on = visibleShops.has(s.slug)
            return (
              <li key={s.slug}>
                <button
                  type="button"
                  onClick={() => toggleShop(s.slug)}
                  aria-pressed={on}
                  className={`btn min-h-10 px-3.5 font-medium! ${on ? 'bg-surface-3' : 'btn-soft text-ink-2'}`}
                >
                  <span className="h-1 w-4 rounded-full" style={{ background: shopColor(s.slug, shopOrder), opacity: on ? 1 : 0.5 }} aria-hidden="true" />
                  {s.name}
                </button>
              </li>
            )
          })}
        </ul>
      </div>

      <div className="-mx-1 mt-6 h-[300px] sm:mx-0 sm:h-[400px]" role="img" aria-label={summary}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: TOP, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--line)" strokeWidth={1} />
            <XAxis
              dataKey="date"
              tickFormatter={formatDay}
              tick={{ fill: 'var(--ink-3)', fontSize: 13 }}
              tickLine={false}
              axisLine={{ stroke: 'var(--line)' }}
              interval="preserveStartEnd"
              minTickGap={56}
              tickMargin={10}
            />
            <YAxis
              domain={yAxis.domain}
              ticks={yAxis.ticks}
              tickFormatter={(v: number) => formatNumber(v)}
              tick={{ fill: 'var(--ink-3)', fontSize: 13 }}
              tickLine={false}
              axisLine={false}
              width={60}
            />
            <Tooltip
              content={<ChartTooltip names={names} />}
              cursor={{ stroke: 'var(--ink-3)', strokeWidth: 1 }}
              isAnimationActive={false}
            />
            {/* Сходинками: ціна тримається всю добу, а не пливе між днями */}
            <Area type="stepAfter" dataKey="area" stroke="none" fill="var(--surface-2)" fillOpacity={1} connectNulls isAnimationActive={false} activeDot={false} tooltipType="none" />
            {real && <Area type="stepAfter" dataKey="now" stroke="none" fill="var(--tag)" fillOpacity={1} connectNulls isAnimationActive={false} activeDot={false} tooltipType="none" />}
            {basePrice !== null && (
              <ReferenceLine y={basePrice} stroke="var(--ink-3)" strokeDasharray="2 5" strokeWidth={1.5} />
            )}
            {visible.map((s) => (
              <Line
                key={s.slug}
                type="stepAfter"
                dataKey={s.slug}
                stroke={shopColor(s.slug, shopOrder)}
                strokeWidth={2.5}
                strokeLinejoin="round"
                dot={false}
                connectNulls
                isAnimationActive={false}
                activeDot={{ r: 4, stroke: 'var(--canvas)', strokeWidth: 2 }}
              />
            ))}
            <Line
              type="stepAfter"
              dataKey="market"
              stroke="var(--ink)"
              strokeWidth={2.5}
              strokeLinejoin="round"
              dot={false}
              connectNulls
              isAnimationActive={false}
              activeDot={{ r: 5, fill: 'var(--ink)', stroke: 'var(--canvas)', strokeWidth: 2 }}
            />
            <ReferenceDot x={last.date} y={last.price} r={5} ifOverflow="visible" shape={<LastPrice text={formatPrice(last.price)} real={real} />} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-1.5 text-sm text-ink-3">
        <span className="inline-flex items-center gap-2">
          <span className="h-[3px] w-4 rounded-full bg-ink" aria-hidden="true" />
          найкраща ціна ринку
        </span>
        <span className="inline-flex items-center gap-2">
          <span className={`size-3 rounded-[3px] ${real ? 'bg-tag' : 'bg-ink'}`} aria-hidden="true" />
          {real && isToday ? 'нинішня ціна' : lastLabel}
        </span>
        {basePrice !== null && (
          <span className="inline-flex items-center gap-2">
            <span className="w-4 border-t-2 border-dotted border-ink-3" aria-hidden="true" />
            типова ціна за 60 днів
          </span>
        )}
      </div>

      <details className="mt-4 text-sm">
        <summary className="link inline-flex list-none py-1 [&::-webkit-details-marker]:hidden">Показати дані таблицею</summary>
        <div className="mt-3 max-h-80 overflow-auto rounded-2xl bg-surface-2">
          <table className="w-full min-w-[34rem] border-collapse text-left text-[0.95rem]">
            <thead className="sticky top-0 bg-surface-3 text-sm text-ink-2">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Дата</th>
                <th className="px-4 py-2.5 font-semibold">Найкраща</th>
                {shops.map((s) => (
                  <th key={s.slug} className="px-4 py-2.5 font-semibold">
                    {s.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[...data].reverse().map((row) => (
                <tr key={row.date} className="border-t border-line">
                  <td className="px-4 py-2 text-ink-2">{formatDay(row.date)}</td>
                  <td className="px-4 py-2 font-semibold">{typeof row['market'] === 'number' ? formatPrice(row['market']) : '–'}</td>
                  {shops.map((s) => (
                    <td key={s.slug} className="px-4 py-2 text-ink-2">
                      {typeof row[s.slug] === 'number' ? formatPrice(row[s.slug] as number) : '–'}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  )
}
