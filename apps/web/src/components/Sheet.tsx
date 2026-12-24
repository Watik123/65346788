import { useEffect, useRef, type ReactNode } from 'react'
import { CloseIcon } from './icons'

interface Props {
  open: boolean
  title: string
  onClose: () => void
  children: ReactNode
  footer: ReactNode
}

/** Нижня панель для телефона: фільтри відкриваються поверх стрічки. Esc і клік по затемненню закривають. */
export function Sheet({ open, title, onClose, children, footer }: Props) {
  const panel = useRef<HTMLDivElement>(null)
  // Обробник щоразу новий, а ефект нижче має спрацьовувати лише на відкриття: інакше фокус тікав би з поля під час набору
  const close = useRef(onClose)
  useEffect(() => {
    close.current = onClose
  })

  useEffect(() => {
    if (!open) return
    const opener = document.activeElement
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    panel.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return close.current()
      if (e.key !== 'Tab' || !panel.current) return
      // Tab ходить лише всередині панелі
      const items = [...panel.current.querySelectorAll<HTMLElement>('a[href], button:not(:disabled), input:not(:disabled), select, textarea, summary')].filter((el) => el.offsetParent !== null)
      const edge = e.shiftKey ? items[0] : items.at(-1)
      if (document.activeElement !== edge && !(e.shiftKey && document.activeElement === panel.current)) return
      e.preventDefault()
      ;(e.shiftKey ? items.at(-1) : items[0])?.focus()
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prevOverflow
      document.removeEventListener('keydown', onKey)
      if (opener instanceof HTMLElement) opener.focus({ preventScroll: true })
    }
  }, [open])

  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center sm:justify-center" role="dialog" aria-modal="true" aria-label={title}>
      <div className="anim-fade absolute inset-0 bg-(--shade)" onClick={onClose} aria-hidden="true" />
      <div ref={panel} tabIndex={-1} className="anim-sheet relative flex max-h-[90dvh] outline-none w-full flex-col rounded-t-[1.75rem] bg-surface shadow-float sm:max-w-md sm:rounded-[1.75rem]">
        <div className="flex items-center justify-between gap-4 pb-2 pl-5 pr-3 pt-4 sm:pl-6">
          <h2 className="display text-[1.35rem]">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Закрити" className="grid size-11 shrink-0 place-items-center rounded-[0.8rem] text-ink-2 hover:bg-surface-2 hover:text-ink">
            <CloseIcon />
          </button>
        </div>
        <div className="overflow-y-auto overscroll-contain px-5 pb-5 pt-1 sm:px-6">{children}</div>
        <div className="border-t border-line px-5 pt-3 sm:px-6" style={{ paddingBottom: 'max(0.875rem, env(safe-area-inset-bottom))' }}>
          {footer}
        </div>
      </div>
    </div>
  )
}
