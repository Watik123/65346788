import { facetSlug } from '@znyzhky/shared'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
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
      <div className="flex h-10 items-center gap-2 rounded-lg border border-line bg-surface px-3 text-ink-3 focus-within:border-accent focus-within:ring-1 focus-within:ring-accent">
        <SearchIcon size={16} />
        <input
          type="search"
          aria-label={searchLabel}
          placeholder={searchLabel}
          autoComplete="off"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-full min-w-0 bg-transparent text-sm text-ink !outline-none placeholder:text-ink-3"
        />
      </div>
      <ul className="mt-2 max-h-64 overflow-y-auto overscroll-contain">
        {found.slice(0, VISIBLE).map((o) => (
          <li key={o.key}>
            <label className="flex min-h-9 cursor-pointer items-center gap-2.5 rounded-lg px-2 text-sm text-ink-2 hover:bg-surface-2 hover:text-ink">
              <input type="checkbox" checked={selected.includes(o.key)} onChange={() => onToggle(o.key)} className="size-4 shrink-0 accent-[var(--accent)]" />
              <span className="min-w-0 flex-1 truncate" title={o.hint ? `${o.hint} ${o.label}` : o.label}>
                {o.hint && <span className="text-ink-3">{o.hint} </span>}
                {o.label}
              </span>
              <span className="tabular text-xs text-ink-3">{o.count}</span>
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
        className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors ${
          count > 0 ? 'border-accent bg-accent-weak text-accent' : 'border-line bg-surface text-ink hover:border-ink-3'
        }`}
      >
        {label}
        {count > 0 && <span className="tabular">· {count}</span>}
        <ChevronDownIcon size={16} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div id={id} role="group" aria-label={label} className="absolute left-0 top-full z-30 mt-2 w-80 rounded-2xl border border-line bg-surface p-3 shadow-xl">
          {children}
        </div>
      )}
    </div>
  )
}
