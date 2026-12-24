import { formatPercent } from '@znyzhky/shared'

const text = (v: number) => (v < 0.5 ? '0%' : `−${formatPercent(v)}`)

/** «Магазин обіцяє» проти «насправді»: обіцянку закреслено так само, як магазини закреслюють вигадані ціни */
export function ClaimCompare({ claimed, real }: { claimed: number | null; real: number }) {
  if (claimed === null) return null
  return (
    <dl className="grid grid-cols-2 gap-4" aria-label="Знижка за словами магазину та реальна">
      <div>
        <dt className="text-sm text-ink-3">Обіцяє магазин</dt>
        <dd className="display mt-2 w-fit bg-[linear-gradient(to_top_right,transparent_calc(50%-1.6px),var(--bad)_calc(50%-1.6px),var(--bad)_calc(50%+1.6px),transparent_calc(50%+1.6px))] px-0.5 text-[2.5rem] text-ink-3">{text(claimed)}</dd>
      </div>
      <div>
        <dt className="text-sm text-ink-3">Насправді</dt>
        <dd className="display mt-2 text-[2.5rem]">{text(real)}</dd>
      </div>
    </dl>
  )
}
