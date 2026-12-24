import { formatDay } from '@znyzhky/shared'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate, useNavigationType } from 'react-router'
import { LogoMark, MoonIcon, SearchIcon, SunIcon, SystemIcon } from './icons'
import { useFilters } from '../lib/queries'
import { THEME_LABELS, useTheme } from '../lib/theme'

const THEME_ICON = { system: SystemIcon, light: SunIcon, dark: MoonIcon }

function ThemeToggle() {
  const { choice, cycle } = useTheme()
  const ThemeIcon = THEME_ICON[choice]
  return (
    <button
      type="button"
      onClick={cycle}
      title={`${THEME_LABELS[choice]}. Натисніть, щоб змінити`}
      aria-label={`${THEME_LABELS[choice]}. Натисніть, щоб змінити`}
      className="grid size-10 place-items-center rounded-[0.8rem] text-ink-2 transition-colors hover:bg-surface-2 hover:text-ink"
    >
      <ThemeIcon />
    </button>
  )
}

/** Вкладка: вибрана чорна з жовтою рискою знизу */
const navClass = ({ isActive }: { isActive: boolean }) =>
  `relative flex shrink-0 items-center whitespace-nowrap text-[0.95rem] font-medium transition-colors after:absolute after:inset-x-0 after:bottom-0 after:h-[3px] after:origin-left after:rounded-full after:bg-tag after:transition-transform after:duration-300 after:ease-(--ease-out-soft) ${
    isActive ? 'text-ink after:scale-x-100' : 'text-ink-3 after:scale-x-0 hover:text-ink'
  }`

/** Пошук у шапці: веде в каталог із запитом. На сторінці каталогу є своє поле, тож тут воно ховається */
function HeaderSearch() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [text, setText] = useState('')
  if (pathname === '/catalog') return null
  return (
    <form
      role="search"
      className="field ml-auto h-10 flex-1 gap-2.5 px-3.5 sm:max-w-xs"
      onSubmit={(e) => {
        e.preventDefault()
        const q = text.trim()
        navigate(q ? `/catalog?q=${encodeURIComponent(q)}` : '/catalog')
        setText('')
      }}
    >
      <SearchIcon size={16} className="shrink-0 text-ink-3" />
      <label htmlFor="header-search" className="sr-only">
        Пошук товару
      </label>
      <input
        id="header-search"
        type="search"
        enterKeyHint="search"
        autoComplete="off"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Пошук товару"
        className="h-full w-full min-w-0 bg-transparent text-[0.95rem] placeholder:text-ink-3"
      />
    </form>
  )
}

const SECTIONS = [
  ['/', 'Знижки'],
  ['/top', 'Топ до 5000'],
  ['/game', 'Гра'],
  ['/for-you', 'Для вас'],
  ['/catalog', 'Каталог'],
  ['/compare', 'Порівняння'],
  ['/rejected', 'Відсіяні'],
] as const

function Nav() {
  return SECTIONS.map(([to, label]) => (
    <NavLink key={to} to={to} end={to === '/'} className={navClass}>
      {label}
    </NavLink>
  ))
}

/** Розділи на вузькому екрані: рядок гортається вбік, вибраний розділ завжди на видноті */
function MobileNav() {
  const { pathname } = useLocation()
  const row = useRef<HTMLElement>(null)
  useEffect(() => {
    const el = row.current
    const active = el?.querySelector<HTMLElement>('[aria-current="page"]')
    if (el && active) el.scrollLeft = active.offsetLeft - (el.clientWidth - active.offsetWidth) / 2
  }, [pathname])
  return (
    <nav ref={row} aria-label="Розділи" className="relative flex h-11 gap-6 overflow-x-auto pl-4 pr-10 [mask-image:linear-gradient(to_right,transparent,#000_1rem,#000_calc(100%-2.5rem),transparent)] [scrollbar-width:none] sm:pl-6 lg:hidden [&::-webkit-scrollbar]:hidden">
      <Nav />
    </nav>
  )
}

/** Де людина зупинилась на кожній сторінці: щоб кнопка «Назад» повертала в те саме місце стрічки */
const scrollPositions = new Map<string, number>()

function ScrollToTop() {
  const { pathname, key } = useLocation()
  const type = useNavigationType()
  const lastPath = useRef<string | null>(null)
  // Позицію запам'ятовуємо під час гортання, а не в момент переходу: тоді сторінка вже інша.
  // Саме layout-ефект: слухача треба зняти до того, як браузер перерахує прокручування нової сторінки
  useLayoutEffect(() => {
    const save = () => scrollPositions.set(key, window.scrollY)
    window.addEventListener('scroll', save, { passive: true })
    return () => window.removeEventListener('scroll', save)
  }, [key])
  // Без повернення результату scrollTo: у нових Chrome це проміс, а React прийняв би його
  // за функцію прибирання й упав при переході на іншу сторінку
  useEffect(() => {
    const saved = scrollPositions.get(key)
    if (type === 'POP' && saved !== undefined && lastPath.current !== null) {
      // Повернулись назад: стрічка з уже довантаженими знижками на тому самому місці
      requestAnimationFrame(() => {
        window.scrollTo(0, saved)
      })
    } else if (lastPath.current !== pathname) {
      window.scrollTo(0, 0)
    }
    lastPath.current = pathname
  }, [pathname, key, type])
  return null
}

export function Layout() {
  const { pathname } = useLocation()
  const filters = useFilters()
  const demo = filters.data?.demo ?? false
  const shopNames = filters.data?.shops.map((s) => s.name).join(', ') ?? ''
  const dataDay = filters.data?.dataDay ?? null
  return (
    <div className="flex min-h-dvh flex-col">
      <ScrollToTop />
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-ink focus:px-3 focus:py-2 focus:text-canvas">
        До вмісту
      </a>
      <header className="site-header sticky z-40 bg-canvas/85 backdrop-blur-xl" style={{ top: 'env(safe-area-inset-top, 0px)' }}>
        <div className="mx-auto flex h-15 max-w-[88rem] items-center gap-3 px-4 sm:px-6 lg:h-17 lg:gap-4 xl:px-8">
          <Link to="/" className="flex shrink-0 items-center gap-2.5 rounded-lg" aria-label="Справжні знижки, на головну">
            <LogoMark size={32} />
            <span className="display hidden whitespace-nowrap text-[1.15rem] min-[420px]:inline">Справжні знижки</span>
          </Link>
          {demo && (
            <span className="hidden rounded-md bg-surface-2 px-2 py-1 text-xs font-medium text-ink-2 sm:inline" title="Ціни, відгуки й наявність у цій версії вигадані">
              демо-дані
            </span>
          )}
          {/* На широкому екрані розділи в одному рядку з пошуком, на вузькому — другим рядком нижче */}
          <nav aria-label="Розділи" className="ml-2 hidden h-full gap-4 lg:flex xl:ml-8 xl:gap-7">
            <Nav />
          </nav>
          <HeaderSearch />
          <span className={pathname === '/catalog' ? 'ml-auto' : ''}>
            <ThemeToggle />
          </span>
        </div>
        <MobileNav />
      </header>

      <main id="main" className="mx-auto w-full max-w-[88rem] flex-1 px-4 pb-16 pt-6 sm:px-6 sm:pt-8 xl:px-8">
        <Outlet />
      </main>

      <footer className="mt-8 bg-surface-2">
        <div className="mx-auto grid max-w-[88rem] gap-x-16 gap-y-6 px-4 py-10 sm:px-6 sm:py-14 lg:grid-cols-2 xl:px-8">
          <p className="display max-w-md text-[1.65rem] leading-[1.08] sm:text-4xl">Жовтий цінник дістає лише справжня знижка</p>
          <p className="max-w-xl text-sm leading-relaxed text-ink-2 lg:justify-self-end">
            {demo
              ? 'Демонстраційна версія: товари, ціни, оцінки та наявність вигадані, посилання на магазини ведуть на заглушки. '
              : shopNames
                ? `Ціни щодня збираємо зі сторінок магазинів: ${shopNames}. ${dataDay ? `Останнє оновлення: ${formatDay(dataDay)}. ` : ''}`
                : ''}
            Справжня знижка це ціна нижча за типову ціну ринку за 60 днів, а не за закреслену ціну магазину.
          </p>
        </div>
      </footer>
    </div>
  )
}
