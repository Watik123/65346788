import type { DealDto, ReasonTone } from '@znyzhky/shared'
import { ClaimCompare } from './ClaimCompare'
import { CheckIcon, CloseIcon, InfoIcon } from './icons'

const TITLE: Record<DealDto['status'], string> = {
  real: 'Чому це справжня знижка',
  fake: 'Чому ми не віримо цій знижці',
  insufficient_data: 'Що ми вже знаємо про ціну',
  none: 'Що зараз із ціною',
}

const TONE_ICON: Record<ReasonTone, { Icon: typeof CheckIcon; cls: string }> = {
  positive: { Icon: CheckIcon, cls: 'bg-tag text-tag-ink' },
  negative: { Icon: CloseIcon, cls: 'bg-bad text-canvas' },
  neutral: { Icon: InfoIcon, cls: 'bg-surface-2 text-ink-2' },
}

/** Пояснення, чому знижка справжня або чому ми її не підтвердили: причини з модуля скору. */
export function DealVerdict({ deal }: { deal: DealDto }) {
  return (
    <section aria-labelledby="verdict-title">
      <h2 id="verdict-title" className="text-lg font-semibold">
        {TITLE[deal.status]}
      </h2>
      <ul className="mt-3 divide-y divide-line border-y border-line">
        {deal.reasons.map((r) => {
          const { Icon, cls } = TONE_ICON[r.tone]
          return (
            <li key={r.code} className="flex items-start gap-3.5 py-3.5">
              <span className={`mt-px grid size-5.5 shrink-0 place-items-center rounded-[0.4rem] ${cls}`}>
                <Icon size={14} strokeWidth={2.75} />
              </span>
              <span className="text-pretty leading-snug">{r.text}</span>
            </li>
          )
        })}
      </ul>
      {deal.claimedPercent !== null && deal.status !== 'real' && (
        <div className="mt-6">
          <ClaimCompare claimed={deal.claimedPercent} real={deal.discountPercent} />
        </div>
      )}
    </section>
  )
}
