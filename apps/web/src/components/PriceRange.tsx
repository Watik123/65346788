import { formatNumber } from '@znyzhky/shared'
import { useEffect, useId, useState } from 'react'

/** Поле ціни: значення застосовується, коли користувач завершив введення, а не на кожну цифру */
function PriceInput({ label, value, placeholder, onCommit, compact }: { label: string; value: number | undefined; placeholder: string; onCommit: (v: number | undefined) => void; compact: boolean }) {
  const id = useId()
  const [text, setText] = useState(value === undefined ? '' : String(value))
  useEffect(() => {
    setText(value === undefined ? '' : String(value))
  }, [value])

  const commit = () => {
    const digits = text.replace(/[^\d]/g, '')
    const n = digits === '' ? undefined : Number(digits)
    if (n !== value) onCommit(n)
    else setText(value === undefined ? '' : String(value))
  }

  return (
    <div className={compact ? 'w-32' : 'min-w-0 flex-1'}>
      <div className={`flex items-center border border-line bg-surface focus-within:border-accent focus-within:ring-1 focus-within:ring-accent ${compact ? 'h-11 rounded-full px-3.5' : 'h-11 rounded-lg px-3'}`}>
        <label htmlFor={id} className="shrink-0 pr-1.5 text-sm text-ink-3">
          {label}
        </label>
        <input
          id={id}
          aria-label={`Ціна ${label}`}
          inputMode="numeric"
          enterKeyHint="done"
          autoComplete="off"
          value={text}
          placeholder={placeholder}
          onChange={(e) => setText(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => e.key === 'Enter' && commit()}
          className="tabular w-full min-w-0 bg-transparent text-sm text-ink !outline-none placeholder:text-ink-3"
        />
        <span className="pl-1 text-sm text-ink-3">₴</span>
      </div>
    </div>
  )
}

interface Props {
  min: number | undefined
  max: number | undefined
  /** Найменша й найбільша ціна серед знижок за рештою фільтрів: підказка в порожніх полях */
  range: { min: number; max: number } | null | undefined
  onChange: (patch: { minPrice?: number | undefined; maxPrice?: number | undefined }) => void
  compact?: boolean
}

/** Ціна «від – до»; compact — вузький варіант для рядка над стрічкою */
export function PriceRange({ min, max, range, onChange, compact = false }: Props) {
  return (
    <div className="flex items-center gap-2" role="group" aria-label="Ціна">
      <PriceInput label="від" value={min} placeholder={range ? formatNumber(range.min) : '0'} onCommit={(v) => onChange({ minPrice: v })} compact={compact} />
      <span className="text-ink-3" aria-hidden="true">
        –
      </span>
      <PriceInput label="до" value={max} placeholder={range ? formatNumber(range.max) : ''} onCommit={(v) => onChange({ maxPrice: v })} compact={compact} />
    </div>
  )
}
