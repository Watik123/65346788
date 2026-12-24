import { facetSlug, formatNumber } from '@znyzhky/shared'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Checkbox } from './Checkbox'
import { ChevronDownIcon, SearchIcon } from './icons'

export interface PickOption {
  key: string
  label: string
  /** Підпис поруч, наприклад бренд моделі */
  hint?: string | undefined
  count: number
}

interface ListProps {
  options: PickOption[]
  selected: string[]
  onToggle: (key: string) => void
  searchLabel: string
}

const VISIBLE = 80

/**
 * Список із пошуком і прапорцями. Вибране до відкриття стоїть зверху, навіть якщо з іншими фільтрами його вже
 * немає; щойно вибране лишається на місці, щоб рядки не стрибали під курсором.
 */
export function PickList({ options, selected, onToggle, searchLabel }: ListProps) {
  const [query, setQuery] = useState('')
  const [pinned] = useState(selected)
  const q = facetSlug(query)
  const known = new Set(options.map((o) => o.key))
  const all = [
    ...selected.filter((k) => !known.has(k)).map((key): PickOption => ({ key, label: key.split('.').pop() ?? key, count: 0 })),
    ...options.filter((o) => pinned.includes(o.key)),
    ...options.filter((o) => !pinned.includes(o.key)),
  ]
  const found = q ? all.filter((o) => facetSlug(`${o.hint ?? ''}${o.label}`).includes(q)) : all

  return (
    <div>
      <div className="field h-11 gap-2.5 px-3.5">
        <SearchIcon size={17} className="shrink-0 text-ink-3" />
        <input
          type="search"
          aria-label={searchLabel}
          placeholder={searchLabel}
          autoComplete="off"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="h-full w-full min-w-0 bg-transparent text-[0.95rem] placeholder:text-ink-3"
        />
      </div>
      <ul className="-mx-1.5 mt-2 max-h-72 overflow-y-auto overscroll-contain [scrollbar-width:thin]">
        {found.slice(0, VISIBLE).map((o) => (
          <li key={o.key}>
            <label className="flex min-h-10 cursor-pointer items-center gap-3 rounded-[0.6rem] px-2 text-[0.95rem] text-ink hover:bg-surface-2">
              <Checkbox checked={selected.includes(o.key)} onChange={() => onToggle(o.key)} />
              <span className="min-w-0 flex-1 truncate" title={o.hint ? `${o.hint} ${o.label}` : o.label}>
                {o.hint && <span className="text-ink-3">{o.hint} </span>}
                {o.label}
              </span>
              <span className="text-[0.8rem] text-ink-3">{formatNumber(o.count)}</span>
            </label>
          </li>
        ))}
      </ul>
      {found.length === 0 && <p className="px-2 py-2 text-sm text-ink-3">Серед сьогоднішніх знижок такого немає</p>}
      {found.length > VISIBLE && <p className="px-2 pt-2 text-xs text-ink-3">Ще {found.length - VISIBLE}: почніть вводити назву</p>}
    </div>
  )
}

/** Кнопка, що відкриває список під собою. Esc і клік повз закривають. */
export function PickPopover({ label, count, children }: { label: string; count: number; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const id = useId()

  useEffect(() => {
    if (!open) return
    root.current?.querySelector('input')?.focus()
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setOpen(false)
      button.current?.focus()
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={root} className="relative">
      <button
        ref={button}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        className={`btn pl-4 pr-3.5 font-medium! ${count > 0 ? 'btn-primary' : 'btn-soft'}`}
      >
        {label}
        {count > 0 && <span className="font-bold">{count}</span>}
        <ChevronDownIcon size={16} strokeWidth={2} className={`transition-transform ${count > 0 ? '' : 'text-ink-3'} ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div id={id} role="group" aria-label={label} className="anim-rise absolute left-0 top-full z-30 mt-2 w-80 rounded-[1.25rem] bg-surface p-3.5 shadow-float">
          {children}
        </div>
      )}
    </div>
  )
}
