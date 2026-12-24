import { formatNumber, formatPercent, formatPrice, formatShops, type FeedItemDto } from '@znyzhky/shared'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { isStaticMode } from '../api/client'
import { ArrowDownIcon, ArrowLeftIcon, ArrowUpIcon, BanIcon, CategoryIcon, CheckIcon, CloseIcon, ExternalIcon, FilterIcon, HeartIcon, LinkIcon } from '../components/icons'
import { Photo } from '../components/Media'
import { Notice } from '../components/Notice'
import { PriceBars } from '../components/PriceBars'
import { Sheet } from '../components/Sheet'
import {
  applySignal,
  BUDGET_PRESETS,
  budgetBelow,
  buildReelsIndex,
  dayNumber,
  dwellSignal,
  emptyProfile,
  forgetFeature,
  interests,
  isFreshDrop,
  isLowest,
  withinBudget,
  loadProfile,
  pickNext,
  saveProfile,
  seededRandom,
  setInterest,
  type Interest,
  type NotInterestedReason,
  type ReelSignal,
  type ReelsProfile,
} from '../lib/reels'
import { useDeals, useFilters } from '../lib/queries'

/** Скільки карток готувати наперед і коли добирати наступні */
const BATCH = 8
const AHEAD = 4

/** Посилання на сторінку товару для «Поділитися» */
function productLink(id: number): string {
  const base = `${window.location.origin}${window.location.pathname}`
  return isStaticMode ? `${base}#/product/${id}` : `${window.location.origin}/product/${id}`
}

function SlidePhoto({ item }: { item: FeedItemDto }) {
  const [failed, setFailed] = useState(false)
  // На телефоні праворуч лежать кнопки: фото трохи лівіше, щоб вони не закривали товар
  const pad = 'pl-[6%] pr-[21%] pb-16 pt-[max(4rem,calc(env(safe-area-inset-top)+3.5rem))] sm:p-14'
  if (!item.imageUrl || failed)
    return (
      <div className={`grid size-full place-items-center ${pad}`} role="img" aria-label={`${item.brand}: фото відсутнє`}>
        <CategoryIcon slug={item.category.slug} size={112} strokeWidth={1} className="opacity-50" />
      </div>
    )
  return <Photo src={item.imageUrl} alt={item.name} pad={pad} ownPad="pl-[2%] pr-[18%] sm:p-4" onError={() => setFailed(true)} />
}

function RailButton({ label, onClick, active = false, children }: { label: string; onClick: () => void; active?: boolean; children: ReactNode }) {
  return (
    // На телефоні кнопки лежать на фото, тож підпис теж на плитці: читається на будь-якому тлі
    <button type="button" onClick={onClick} aria-pressed={active} className={`group flex w-17 flex-col items-center gap-1.5 rounded-2xl py-2.5 text-[0.68rem] font-medium leading-none transition-[background-color,color,transform] duration-200 ease-(--ease-out-soft) active:scale-95 sm:w-16 sm:bg-transparent sm:py-0 sm:text-[0.7rem] sm:text-ink-2 ${active ? 'bg-ink text-canvas' : 'bg-canvas text-ink'}`}>
      <span className={`grid size-6 place-items-center rounded-2xl transition-colors duration-200 sm:size-12 ${active ? 'sm:bg-ink sm:text-canvas' : 'sm:bg-surface-2 sm:text-ink sm:group-hover:bg-surface-3'}`}>{children}</span>
      <span className="whitespace-nowrap">{label}</span>
    </button>
  )
}

function ShareRailButton({ id }: { id: number }) {
  const [copied, setCopied] = useState(false)
  return (
    <RailButton
      label={copied ? 'Готово' : 'Посилання'}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(productLink(id))
          setCopied(true)
          setTimeout(() => setCopied(false), 1800)
        } catch {
          // Буфер обміну недоступний: посилання є на сторінці товару
        }
      }}
    >
      {copied ? <CheckIcon size={22} /> : <LinkIcon size={22} />}
    </RailButton>
  )
}

interface SlideProps {
  item: FeedItemDto
  index: number
  liked: boolean
  near: boolean
  onSignal: (item: FeedItemDto, s: ReelSignal) => void
  onNotInterested: (item: FeedItemDto) => void
}

function Slide({ item, index, liked, near, onSignal, onNotInterested }: SlideProps) {
  const fresh = isFreshDrop(item.sparkline)
  const lowest = isLowest(item)
  return (
    <section data-index={index} aria-label={item.name} className="flex h-full snap-start snap-always flex-col items-center overflow-hidden sm:justify-center">
      <div className="flex min-h-0 w-full max-w-[30rem] flex-1 flex-col sm:flex-none sm:px-4 sm:pt-14">
        {/* На телефоні фото займає весь верх екрана */}
        <div className="relative min-h-0 flex-1 sm:flex-none">
          <div className="stage relative h-full overflow-hidden rounded-b-[2rem] sm:h-[min(50dvh,30rem)] sm:rounded-[2rem]">
            {near ? <SlidePhoto item={item} /> : null}
          </div>
          <p className="absolute bottom-4 left-4 flex items-center gap-2 sm:bottom-5 sm:left-5">
            <span className="tag text-[1.75rem]">−{formatPercent(item.discountPercent)}</span>
            {(fresh || lowest) && <span className="rounded-[7px] bg-tag-ink px-2 py-1.5 text-xs font-semibold leading-none text-white">{lowest ? 'Найнижча ціна за 30 днів' : 'Ціна щойно впала'}</span>}
          </p>
          {/* Дії праворуч від фото, як у відеострічках */}
          <div className="absolute right-2 top-1/2 flex -translate-y-1/2 flex-col gap-4 sm:-right-20">
            <RailButton label="Цікаво" active={liked} onClick={() => onSignal(item, liked ? 'unlike' : 'like')}>
              <HeartIcon size={22} filled={liked} />
            </RailButton>
            <RailButton label="Не цікаво" onClick={() => onNotInterested(item)}>
              <BanIcon size={22} />
            </RailButton>
            <ShareRailButton id={item.id} />
          </div>
        </div>

        <div className="px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4 sm:px-0 sm:pt-6">
          <p className="text-sm text-ink-3">
            {item.category.name} · {formatShops(item.shopsCount)}
          </p>
          <h2 className="mt-1 line-clamp-2 text-pretty text-lg font-medium leading-snug sm:text-xl sm:leading-snug">{item.name}</h2>
          <div className="mt-3 flex items-end justify-between gap-4">
            <p className="price text-[2.6rem] sm:text-[3.25rem]">{formatPrice(item.bestPrice)}</p>
            <PriceBars values={item.sparkline} base={item.basePrice} label="Найкраща ціна за 30 днів" height={40} className="mb-0.5 shrink-0" />
          </div>
          <p className="mt-2 text-sm text-ink-3">
            зазвичай {formatPrice(item.basePrice)}, економія {formatPrice(item.discountAmount)}
            {item.bestShopsCount > 1 && ` · така ціна в ${item.bestShopsCount} магазинах`}
          </p>

          <div className="mt-4 flex gap-2 sm:mt-6">
            {item.bestUrl ? (
              <a href={item.bestUrl} target="_blank" rel="noopener noreferrer nofollow" onClick={() => onSignal(item, 'open')} className="btn btn-primary min-h-13 min-w-0 flex-1">
                <span className="truncate">До магазину · {item.bestShop.name}</span>
                <ExternalIcon size={16} strokeWidth={2} className="shrink-0" />
              </a>
            ) : null}
            <Link to={`/product/${item.id}`} onClick={() => onSignal(item, 'open')} className="btn btn-soft min-h-13 shrink-0">
              Історія ціни
            </Link>
          </div>
        </div>
      </div>
    </section>
  )
}

function EndSlide({ onRestart }: { onRestart: () => void }) {
  return (
    <section className="flex h-full snap-start flex-col items-center justify-center gap-4 px-6 text-center">
      <p className="display max-w-md text-balance text-[2.3rem] sm:text-5xl">Ви переглянули всі знижки на сьогодні</p>
      <p className="max-w-sm text-pretty text-ink-2">Нові з'являються щодня після оновлення цін. А поки можна переглянути ще раз або пошукати в каталозі.</p>
      <div className="flex flex-wrap justify-center gap-2">
        <button type="button" onClick={onRestart} className="btn btn-primary min-h-12">
          Ще раз
        </button>
        <Link to="/catalog" className="btn btn-soft min-h-12">
          Каталог
        </Link>
      </div>
    </section>
  )
}

const choiceClass = 'flex min-h-15 w-full items-center gap-3 rounded-2xl bg-surface-2 px-4 py-2 text-left font-medium leading-snug transition-colors hover:bg-surface-3'

/** «Що саме не так?»: відповідь вчить стрічку лише названої ознаки, а не всього підряд */
function WhySheet({ item, onPick }: { item: FeedItemDto | null; onPick: (reason: NotInterestedReason) => void }) {
  const close = useCallback(() => onPick(null), [onPick])
  if (!item) return null
  const options: { reason: NotInterestedReason; label: string; hint: string }[] = [
    { reason: 'item', label: 'Просто не цей товар', hint: 'вже маю або не та модель' },
    { reason: 'category', label: `Не цікавлять ${item.category.name.toLowerCase()}`, hint: 'більше не показувати категорію' },
    { reason: 'brand', label: `Не люблю ${item.brand}`, hint: 'більше не показувати бренд' },
    // Для найдешевшої смуги «задорого» прибрало б усе
    // Межа ціни нижча за цей товар; для найдешевших «задорого» не пропонуємо
    ...(budgetBelow(item.bestPrice) !== null ? [{ reason: 'price' as const, label: 'Задорого для мене', hint: `показувати лише до ${formatPrice(budgetBelow(item.bestPrice) as number)}` }] : []),
    { reason: 'shop', label: `Не купую в ${item.bestShop.name}`, hint: 'знижки цього магазину не показувати' },
  ]
  return (
    <Sheet
      open
      title="Що саме не так?"
      onClose={close}
      footer={
        <button type="button" onClick={close} className="btn btn-soft min-h-12 w-full">
          Пропустити
        </button>
      }
    >
      <ul className="flex flex-col gap-2">
        {options.map((o) => (
          <li key={o.reason}>
            <button type="button" className={choiceClass} onClick={() => onPick(o.reason)}>
              <span className="min-w-0 flex-1">
                {o.label}
                <span className="mt-0.5 block text-[0.8rem] font-normal text-ink-3">{o.hint}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Sheet>
  )
}

const KIND_NAME: Record<string, string> = { cat: 'категорія', grp: 'розділ', brand: 'бренд', price: 'ціна', tier: 'рівень', shop: 'магазин' }

function InterestChip({ i, onRemove }: { i: Interest; onRemove: () => void }) {
  return (
    <li className="flex items-center gap-1.5 rounded-[0.8rem] bg-surface-2 py-1 pl-3.5 pr-1 text-sm">
      <span className="text-ink-3">{KIND_NAME[i.kind]}:</span>
      <span className="font-semibold text-ink">{i.label}</span>
      <button type="button" onClick={onRemove} aria-label={`Забути: ${i.label}`} className="grid size-8 place-items-center rounded-[0.6rem] text-ink-3 hover:bg-surface-3 hover:text-ink">
        <CloseIcon size={16} />
      </button>
    </li>
  )
}

const chipClass = (active: boolean) => `btn min-h-10 gap-1.5 px-3.5 font-medium! ${active ? 'btn-primary' : 'btn-soft'}`

/** «До якої ціни показувати?»: готові межі з кількістю знижок у кожній і своє число */
function BudgetPicker({ value, pool, onChange }: { value: number | null; pool: FeedItemDto[]; onChange: (max: number | null) => void }) {
  const [own, setOwn] = useState(value && !BUDGET_PRESETS.includes(value as (typeof BUDGET_PRESETS)[number]) ? String(value) : '')
  const countUpTo = (max: number | null) => (max ? pool.filter((i) => i.bestPrice <= max).length : pool.length)
  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-wrap gap-2">
        {BUDGET_PRESETS.map((b) => (
          <li key={b}>
            <button type="button" aria-pressed={value === b} onClick={() => onChange(b)} className={chipClass(value === b)}>
              {value === b && <CheckIcon size={14} />}
              до {formatPrice(b)}
              <span className={`text-[0.8rem] ${value === b ? 'opacity-70' : 'text-ink-3'}`}>{formatNumber(countUpTo(b))}</span>
            </button>
          </li>
        ))}
        <li>
          <button type="button" aria-pressed={!value} onClick={() => onChange(null)} className={chipClass(!value)}>
            {!value && <CheckIcon size={14} />}
            Будь-яка ціна
          </button>
        </li>
      </ul>
      <form
        className="flex items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          const n = Number(own.replace(/\D/g, ''))
          if (n >= 100) onChange(n)
        }}
      >
        <label htmlFor="own-budget" className="shrink-0 text-[0.95rem] text-ink-2">
          Своя межа, ₴
        </label>
        <input
          id="own-budget"
          inputMode="numeric"
          autoComplete="off"
          value={own}
          onChange={(e) => setOwn(e.target.value.replace(/[^\d\s]/g, ''))}
          placeholder="напр. 7000"
          className="field h-11 flex-1 px-4 text-[0.95rem] outline-none placeholder:text-ink-3"
        />
        <button type="submit" className="btn btn-soft shrink-0">
          OK
        </button>
      </form>
      <p className="text-[0.8rem] leading-snug text-ink-3">Дорожчих знижок у стрічці не буде зовсім. Число біля межі — скільки знижок у неї вкладається сьогодні.</p>
    </div>
  )
}

function BudgetSheet({ open, value, pool, onChange, onClose }: { open: boolean; value: number | null; pool: FeedItemDto[]; onChange: (max: number | null) => void; onClose: () => void }) {
  return (
    <Sheet
      open={open}
      title="До якої ціни показувати?"
      onClose={onClose}
      footer={
        <button type="button" onClick={onClose} className="btn btn-primary min-h-12 w-full">
          Готово
        </button>
      }
    >
      <BudgetPicker
        value={value}
        pool={pool}
        onChange={(max) => {
          onChange(max)
          onClose()
        }}
      />
    </Sheet>
  )
}

/** Перше відкриття: межа ціни й цікаві категорії, щоб стрічка одразу була «своя». Можна пропустити */
function WelcomeSheet({ pool, onDone }: { pool: FeedItemDto[]; onDone: (max: number | null, cats: { slug: string; name: string }[]) => void }) {
  const [step, setStep] = useState(0)
  const [max, setMax] = useState<number | null>(null)
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const categories = useMemo(() => {
    const m = new Map<string, { slug: string; name: string; count: number }>()
    for (const i of pool) {
      if (max && i.bestPrice > max) continue
      const c = m.get(i.category.slug) ?? { slug: i.category.slug, name: i.category.name, count: 0 }
      c.count++
      m.set(i.category.slug, c)
    }
    return [...m.values()].sort((a, b) => b.count - a.count)
  }, [pool, max])
  const finish = () => onDone(max, categories.filter((c) => picked.has(c.slug)))
  return (
    <Sheet
      open
      title={step === 0 ? 'До якої ціни показувати знижки?' : 'Що вам цікаво?'}
      onClose={() => onDone(null, [])}
      footer={
        <div className="flex gap-2">
          <button type="button" onClick={() => (step === 0 ? onDone(null, []) : finish())} className="btn btn-soft min-h-12 flex-1">
            Пропустити
          </button>
          <button type="button" onClick={() => (step === 0 ? setStep(1) : finish())} className="btn btn-primary min-h-12 flex-1">
            {step === 0 ? 'Далі' : picked.size ? 'Показати знижки' : 'Показати все'}
          </button>
        </div>
      }
    >
      {step === 0 ? (
        <div className="flex flex-col gap-3">
          <p className="text-pretty text-ink-2">Налаштуємо стрічку під вас. Усе можна змінити будь-коли кнопками вгорі.</p>
          <BudgetPicker
            value={max}
            pool={pool}
            onChange={(m) => {
              setMax(m)
              setStep(1)
            }}
          />
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <p className="text-pretty text-ink-2">Виберіть кілька категорій: їх буде більше. Решту теж іноді показуватимемо, раптом там щось вартісне.</p>
          <ul className="flex flex-wrap gap-2">
            {categories.map((c) => {
              const on = picked.has(c.slug)
              return (
                <li key={c.slug}>
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => {
                      const next = new Set(picked)
                      if (on) next.delete(c.slug)
                      else next.add(c.slug)
                      setPicked(next)
                    }}
                    className={chipClass(on)}
                  >
                    {on && <CheckIcon size={14} />}
                    {c.name}
                    <span className={`text-[0.8rem] ${on ? 'opacity-70' : 'text-ink-3'}`}>{formatNumber(c.count)}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </Sheet>
  )
}

/** Що стрічка дізналась про глядача; тут же можна скасувати будь-що або додати інтереси самому */
function SettingsSheet({ open, profile, pool, today, onChange, onClose }: { open: boolean; profile: ReelsProfile; pool: FeedItemDto[]; today: number; onChange: (p: ReelsProfile) => void; onClose: () => void }) {
  const { likes, dislikes } = interests(profile, today)
  const categories = useMemo(() => {
    const m = new Map<string, { slug: string; name: string; count: number }>()
    for (const i of pool) {
      const c = m.get(i.category.slug) ?? { slug: i.category.slug, name: i.category.name, count: 0 }
      c.count++
      m.set(i.category.slug, c)
    }
    return [...m.values()].sort((a, b) => b.count - a.count)
  }, [pool])
  const on = (feature: string) => (profile.ev[feature]?.[0] ?? 0) > (profile.ev[feature]?.[1] ?? 0) + 1

  return (
    <Sheet
      open={open}
      title="Налаштування стрічки"
      onClose={onClose}
      footer={
        <div className="flex gap-2">
          <button type="button" onClick={() => onChange({ ...emptyProfile(), seen: profile.seen, hinted: true, onboarded: true })} className="btn btn-soft min-h-12 flex-1">
            Почати з нуля
          </button>
          <button type="button" onClick={onClose} className="btn btn-primary min-h-12 flex-1">
            Готово
          </button>
        </div>
      }
    >
      <div className="flex flex-col gap-7">
        <p className="text-pretty text-ink-2">Стрічка вчиться на тому, що ви дивитесь, відкриваєте й позначаєте. Це зберігається лише у вашому браузері.</p>
        <section>
          <h3 className="mb-3 font-semibold">Вам цікаво</h3>
          {likes.length ? (
            <ul className="flex flex-wrap gap-2">
              {likes.map((i) => (
                <InterestChip key={i.feature} i={i} onRemove={() => onChange(forgetFeature(profile, i.feature))} />
              ))}
            </ul>
          ) : (
            <p className="text-[0.95rem] text-ink-3">Поки нічого певного: погортайте трохи або виберіть категорії нижче.</p>
          )}
        </section>
        {dislikes.length > 0 && (
          <section>
            <h3 className="mb-3 font-semibold">Показуємо менше</h3>
            <ul className="flex flex-wrap gap-2">
              {dislikes.map((i) => (
                <InterestChip key={i.feature} i={i} onRemove={() => onChange(forgetFeature(profile, i.feature))} />
              ))}
            </ul>
          </section>
        )}
        <section>
          <h3 className="mb-3 font-semibold">Що вам цікаво?</h3>
          <ul className="flex flex-wrap gap-2">
            {categories.map((c) => {
              const f = `cat:${c.slug}`
              const active = on(f)
              return (
                <li key={c.slug}>
                  <button type="button" aria-pressed={active} onClick={() => onChange(setInterest(profile, f, c.name, !active, today))} className={chipClass(active)}>
                    {active && <CheckIcon size={14} />}
                    {c.name}
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
        <section>
          <h3 className="mb-3 font-semibold">До якої ціни показувати</h3>
          <BudgetPicker value={profile.maxPrice ?? null} pool={pool} onChange={(max) => onChange({ ...profile, maxPrice: max })} />
        </section>
      </div>
    </Sheet>
  )
}

export function ReelsPage() {
  const { data: pool, isLoading, isError, refetch } = useDeals()
  const { data: filters } = useFilters()
  const index = useMemo(() => (pool ? buildReelsIndex(pool, filters?.categories ?? []) : null), [pool, filters])
  const today = useMemo(() => dayNumber(), [])
  const profileRef = useRef<ReelsProfile>(loadProfile(today))
  const [profile, setProfile] = useState(profileRef.current)
  const [items, setItems] = useState<FeedItemDto[]>([])
  const [active, setActive] = useState(0)
  const activeRef = useRef(0)
  activeRef.current = active
  const [ended, setEnded] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const [hint, setHint] = useState(() => !profileRef.current.hinted)
  const [asking, setAsking] = useState<FeedItemDto | null>(null)
  const [settings, setSettings] = useState(false)
  const [budgetOpen, setBudgetOpen] = useState(false)
  const [welcome, setWelcome] = useState(() => !profileRef.current.onboarded && Object.keys(profileRef.current.ev).length === 0)
  const scroller = useRef<HTMLDivElement>(null)
  const random = useMemo(() => seededRandom(Date.now()), [])
  const enteredAt = useRef<{ index: number; at: number } | null>(null)
  /** Після якої картки перебудувати підготовлене наперед (після скіпу, лайку тощо) */
  const rebuildFrom = useRef<number | null>(null)
  /** На чому глядач затримався чи що вподобав у цьому перегляді: схоже піде вище */
  const engaged = useRef<FeedItemDto[]>([])
  const liked = useMemo(() => new Set(profile.liked), [profile])

  const update = useCallback(
    (p: ReelsProfile) => {
      profileRef.current = p
      setProfile(p)
      saveProfile(p, today)
    },
    [today],
  )

  /** Дописує до стрічки наступні картки; якщо знижок більше немає, показує останній екран */
  const extend = useCallback(
    (current: FeedItemDto[]) => {
      if (!pool || !index) return
      const next = pickNext(pool, { profile: profileRef.current, index, shown: current, engaged: engaged.current, today, random }, BATCH)
      setItems([...current, ...next])
      setEnded(next.length === 0)
    },
    [pool, index, random, today],
  )

  // Перша порція, щойно завантажились знижки, і наступні заздалегідь, поки глядач гортає
  useEffect(() => {
    if (!pool || !index || ended) return
    if (items.length === 0 || active >= items.length - AHEAD) extend(items)
  }, [pool, index, items, active, ended, extend])

  // Сторінка під стрічкою не прокручується, поки стрічка відкрита
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    document.title = 'Для вас · Справжні знижки'
    return () => {
      document.body.style.overflow = prev
    }
  }, [])

  const signal = useCallback(
    (item: FeedItemDto, s: ReelSignal, reason: NotInterestedReason = null) => {
      if (!index) return
      update(applySignal(profileRef.current, item, s, index, today, reason))
      if (s === 'like' || s === 'unlike') rebuildFrom.current = Math.max(rebuildFrom.current ?? 0, activeRef.current + 1)
      if (s === 'like' || s === 'open' || s === 'dwell' || s === 'long_dwell') engaged.current = [...engaged.current.filter((i) => i.id !== item.id), item].slice(-10)
      if (s === 'unlike' || s === 'not_interested' || s === 'quick_skip') engaged.current = engaged.current.filter((i) => i.id !== item.id)
    },
    [index, update, today],
  )

  const goTo = useCallback((i: number) => {
    const el = scroller.current
    if (el) el.scrollTo({ top: i * el.clientHeight, behavior: 'smooth' })
  }, [])

  /** Підготовлені наперед картки складались без останньої відповіді глядача: перебудовуємо їх */
  const rebuildAhead = useCallback(() => extend(items.slice(0, active + 1)), [extend, items, active])

  const answerWhy = useCallback(
    (reason: NotInterestedReason) => {
      const item = asking
      setAsking(null)
      if (!item) return
      signal(item, 'not_interested', reason)
      const what: Record<string, string> = {
        item: 'Зрозуміло, цей товар більше не покажемо',
        category: `Більше не показуємо: ${item.category.name.toLowerCase()}`,
        brand: `Більше не показуємо ${item.brand}`,
        price: `Тепер показуємо до ${formatPrice(profileRef.current.maxPrice ?? 0)}; змінити можна вгорі`,
        shop: `Більше не показуємо знижки ${item.bestShop.name}`,
      }
      setToast(reason ? (what[reason] ?? null) : `Покажемо менше схожого`)
      rebuildAhead()
      setTimeout(() => goTo(active + 1), 150)
    },
    [asking, signal, rebuildAhead, goTo, active],
  )

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 2400)
    return () => clearTimeout(t)
  }, [toast])

  // Яка картка зараз на екрані: від цього залежать перегляди й час, проведений на картці
  useEffect(() => {
    const root = scroller.current
    if (!root) return
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue
          const i = Number((e.target as HTMLElement).dataset.index)
          if (!Number.isNaN(i)) setActive(i)
        }
      },
      { root, threshold: 0.6 },
    )
    for (const el of root.querySelectorAll('section[data-index]')) io.observe(el)
    return () => io.disconnect()
  }, [items])

  useEffect(() => {
    const item = items[active]
    if (!item) return
    const prev = enteredAt.current
    // Стрічку щойно дописали, а картка та сама: час перегляду не скидаємо
    if (prev && prev.index === active) return
    if (prev) {
      const left = items[prev.index]
      const s = left ? dwellSignal(Date.now() - prev.at) : null
      if (left && s) {
        signal(left, s)
        // Відповідь глядача одразу враховується: картки після наступної перебираються заново
        rebuildFrom.current = active + 1
      }
    }
    enteredAt.current = { index: active, at: Date.now() }
    update({ ...profileRef.current, seen: { ...profileRef.current.seen, [String(item.id)]: today } })
    if (active > 0 && hint) {
      setHint(false)
      update({ ...profileRef.current, hinted: true })
    }
  }, [active, items, signal, update, today, hint])

  useEffect(() => {
    const from = rebuildFrom.current
    if (from === null || !pool || !index) return
    rebuildFrom.current = null
    if (items.length > from + 1) extend(items.slice(0, from + 1))
  }, [active, items, pool, index, extend])

  // Клавіатура на комп'ютері: стрілки й «пробіл» гортають, L — «Цікаво»
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (asking || settings || budgetOpen || welcome || e.target instanceof HTMLInputElement) return
      if (e.key === 'ArrowDown' || e.key === 'j' || e.key === ' ') {
        e.preventDefault()
        goTo(active + 1)
      } else if (e.key === 'ArrowUp' || e.key === 'k') {
        e.preventDefault()
        goTo(Math.max(0, active - 1))
      } else if (e.key === 'l' && items[active]) {
        signal(items[active], liked.has(items[active].id) ? 'unlike' : 'like')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [active, goTo, items, liked, signal, asking, settings, budgetOpen, welcome])

  const restart = () => {
    setEnded(false)
    setActive(0)
    enteredAt.current = null
    setItems([])
    scroller.current?.scrollTo({ top: 0 })
  }

  return (
    <div className="fixed inset-0 z-40 bg-canvas text-ink">
      <header className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-center justify-between gap-3 px-3 pt-[max(0.5rem,env(safe-area-inset-top))]">
        <Link to="/" className="btn pointer-events-auto min-h-10 gap-1.5 bg-canvas pl-2.5 pr-3 min-[360px]:pl-3 min-[360px]:pr-4 sm:btn-soft">
          <ArrowLeftIcon size={18} strokeWidth={2} />
          Знижки
        </Link>
        <div className="pointer-events-auto flex items-center gap-2">
          <button type="button" onClick={() => setBudgetOpen(true)} aria-label="Межа ціни" className="btn min-h-10 whitespace-nowrap bg-canvas px-3 min-[360px]:px-4 sm:btn-soft">
            {profile.maxPrice ? `до ${formatPrice(profile.maxPrice)}` : 'Будь-яка ціна'}
          </button>
          <button type="button" onClick={() => setSettings(true)} aria-label="Налаштування стрічки" title="Налаштування стрічки" className="btn min-h-10 w-10 bg-canvas px-0! sm:btn-soft">
            <FilterIcon size={18} />
          </button>
        </div>
      </header>

      {isLoading && <div className="grid h-full place-items-center text-ink-3">Підбираємо знижки…</div>}
      {isError && (
        <div className="mx-auto grid h-full max-w-2xl content-center px-4">
          <Notice
            title="Не вдалося завантажити знижки"
            action={
              <button type="button" onClick={() => refetch()} className="btn btn-primary">
                Спробувати ще раз
              </button>
            }
          />
        </div>
      )}

      {pool && (
        <div ref={scroller} className="h-full snap-y snap-mandatory overflow-y-auto overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {items.map((item, i) => (
            <Slide key={item.id} item={item} index={i} liked={liked.has(item.id)} near={Math.abs(i - active) <= 2} onSignal={signal} onNotInterested={setAsking} />
          ))}
          {ended && <EndSlide onRestart={restart} />}
        </div>
      )}

      {/* Кнопки гортання для комп'ютера */}
      {pool && items.length > 0 && (
        <div className="absolute right-4 top-1/2 hidden -translate-y-1/2 flex-col gap-2 lg:flex">
          <button type="button" aria-label="Попередня знижка" onClick={() => goTo(Math.max(0, active - 1))} disabled={active === 0} className="btn btn-soft size-12 px-0! disabled:opacity-40">
            <ArrowUpIcon />
          </button>
          <button type="button" aria-label="Наступна знижка" onClick={() => goTo(active + 1)} className="btn btn-soft size-12 px-0!">
            <ArrowDownIcon />
          </button>
        </div>
      )}

      {hint && items.length > 1 && active === 0 && (
        <div className="pointer-events-none absolute inset-x-0 top-[13%] flex justify-center" aria-hidden="true">
          <p className="flex animate-bounce items-center gap-2 rounded-[0.8rem] bg-ink px-4 py-2.5 text-[0.95rem] font-semibold text-canvas shadow-float">
            <ArrowUpIcon size={18} />
            Гортайте вгору
          </p>
        </div>
      )}

      {toast && (
        <p role="status" className="anim-rise absolute inset-x-4 top-16 z-10 mx-auto w-fit max-w-[calc(100%-2rem)] rounded-[0.8rem] bg-ink px-4 py-2.5 text-center text-[0.95rem] font-medium text-canvas shadow-float">
          {toast}
        </p>
      )}

      <WhySheet item={asking} onPick={answerWhy} />
      {pool && (
        <BudgetSheet
          open={budgetOpen}
          value={profile.maxPrice ?? null}
          pool={pool}
          onChange={(max) => {
            update({ ...profileRef.current, maxPrice: max })
            setToast(max ? `Показуємо знижки до ${formatPrice(max)}` : 'Показуємо знижки за будь-яку ціну')
          }}
          onClose={() => {
            setBudgetOpen(false)
            rebuildAhead()
          }}
        />
      )}
      {pool && welcome && (
        <WelcomeSheet
          pool={pool}
          onDone={(max, cats) => {
            let p: ReelsProfile = { ...profileRef.current, maxPrice: max, onboarded: true }
            for (const c of cats) p = setInterest(p, `cat:${c.slug}`, c.name, true, today)
            update(p)
            setWelcome(false)
            // Стрічка ще не горталась: складаємо її заново під відповіді
            enteredAt.current = null
            setActive(0)
            extend([])
            scroller.current?.scrollTo({ top: 0 })
          }}
        />
      )}
      {pool && (
        <SettingsSheet
          open={settings}
          profile={profile}
          pool={pool}
          today={today}
          onChange={update}
          onClose={() => {
            setSettings(false)
            rebuildAhead()
          }}
        />
      )}
    </div>
  )
}
