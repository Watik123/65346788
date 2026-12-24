import type { ReactNode } from 'react'

/** Порожній цінник: там, де показати нічого або щось не завантажилось */
function BlankLabel() {
  return (
    <svg width="88" height="60" viewBox="0 0 88 60" className="mx-auto text-ink" aria-hidden="true" focusable="false">
      <rect width="88" height="60" rx="14" fill="currentColor" fillOpacity="0.09" />
      <path d="M14 19h26M14 28h16" stroke="currentColor" strokeOpacity="0.3" strokeWidth="4" strokeLinecap="round" />
      <path d="M52 16h4v28h-4zM58 16h2v28h-2zM62 16h4v28h-4zM68 16h2v28h-2zM72 16h3v28h-3z" fill="currentColor" fillOpacity="0.3" />
    </svg>
  )
}

/** Повідомлення замість вмісту: порожній список, помилка завантаження, невідома сторінка */
export function Notice({ title, children, action, heading: Heading = 'p' }: { title: string; children?: ReactNode; action?: ReactNode; heading?: 'p' | 'h1' }) {
  return (
    <div className="rounded-3xl bg-surface-2 px-6 py-14 text-center sm:py-20">
      <BlankLabel />
      <Heading className="display mx-auto mt-6 max-w-lg text-balance text-2xl leading-[1.1] sm:text-[1.75rem]">{title}</Heading>
      {children && <p className="mx-auto mt-3 max-w-md text-pretty text-ink-2">{children}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  )
}
