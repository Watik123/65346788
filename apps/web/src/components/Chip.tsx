import type { ReactNode } from 'react'

interface Props {
  selected: boolean
  onClick: () => void
  children: ReactNode
  disabled?: boolean
}

/** Кнопка-вибір для коротких наборів значень (знижка від…, оцінка від…, бюджет). Вибране чорне */
export function Chip({ selected, onClick, children, disabled }: Props) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-pressed={selected} className={`btn min-h-10 gap-1.5 px-3.5 disabled:cursor-not-allowed disabled:opacity-40 ${selected ? 'btn-primary' : 'btn-soft font-medium!'}`}>
      {children}
    </button>
  )
}
