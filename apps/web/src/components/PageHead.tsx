import type { ReactNode } from 'react'

/** Початок сторінки: великий заголовок, на комп'ютері пояснення праворуч від нього, на телефоні під ним */
export function PageHead({ title, children }: { title: ReactNode; children: ReactNode }) {
  return (
    <section className="grid gap-x-16 gap-y-4 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
      <h1 className="display text-[2.3rem] sm:text-5xl xl:text-[4.25rem]">{title}</h1>
      <div className="text-pretty text-ink-2 sm:text-lg lg:text-base xl:pt-1 xl:text-lg">{children}</div>
    </section>
  )
}
