import { Children, isValidElement, type ComponentProps } from 'react'
import { ChevronDownIcon } from './icons'

/**
 * Випадний список браузера в нашому вигляді: зручний на телефоні й для скрінрідерів. Сам список прозорий і лежить
 * поверх підпису, тож кнопка скрізь рівно такої ширини, як вибране. active — вибрано не те, що за замовчуванням
 */
export function Select({ active = false, className = '', children, value, ...rest }: ComponentProps<'select'> & { active?: boolean }) {
  const chosen = Children.toArray(children).find((o) => isValidElement<ComponentProps<'option'>>(o) && String(o.props.value) === String(value))
  const label = isValidElement<ComponentProps<'option'>>(chosen) ? chosen.props.children : null
  return (
    <span
      className={`btn relative min-w-0 justify-between gap-1.5 px-3.5 text-[0.9rem] font-medium! outline-offset-2 outline-(--focus) has-[:focus-visible]:outline-2 sm:gap-2 sm:px-4 sm:text-[0.95rem] ${active ? 'btn-primary' : 'btn-soft'} ${className}`}
    >
      <span className="truncate" aria-hidden="true">
        {typeof label === 'string' ? label.replace(/^— /, '') : label}
      </span>
      <ChevronDownIcon size={16} strokeWidth={2} className={`shrink-0 ${active ? '' : 'text-ink-3'}`} />
      <select {...rest} value={value} className="absolute inset-0 size-full cursor-pointer appearance-none text-base opacity-0 [&>option]:bg-surface [&>option]:text-ink">
        {children}
      </select>
    </span>
  )
}
