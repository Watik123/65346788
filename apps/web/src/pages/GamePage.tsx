import { formatPercent, formatPrice, gameFact, gameShareText, gameTitle, pluralUk, type GameResponse, type GameRoundDto } from '@znyzhky/shared'
import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react'
import { Link } from 'react-router'
import { isStaticMode } from '../api/client'
import { GameChart } from '../components/GameChart'
import { CheckIcon, CloseIcon } from '../components/icons'
import { Media } from '../components/Media'
import { Notice } from '../components/Notice'
import { answerRound, loadGame, saveGame, startGame } from '../lib/game'
import { useGame } from '../lib/queries'

const gameLink = () => (isStaticMode ? `${location.origin}${location.pathname}#/game` : `${location.origin}/game`)

/** На скільки пікселів треба потягнути картку, щоб це вважалось відповіддю */
const SWIPE = 90

/** Картку можна тягнути вбік: вліво — «наїбалово», вправо — «знижка» */
function useSwipe(onAnswer: (real: boolean) => void, enabled: boolean) {
  const [dx, setDx] = useState(0)
  const from = useRef<number | null>(null)
  const end = (e: PointerEvent, cancelled = false) => {
    if (from.current === null) return
    const d = e.clientX - from.current
    from.current = null
    setDx(0)
    if (!cancelled && Math.abs(d) >= SWIPE) onAnswer(d > 0)
  }
  return {
    dx,
    dragging: from.current !== null,
    handlers: enabled
      ? {
          onPointerDown: (e: PointerEvent) => {
            if (e.button !== 0) return
            from.current = e.clientX
            e.currentTarget.setPointerCapture?.(e.pointerId)
          },
          onPointerMove: (e: PointerEvent) => {
            if (from.current !== null) setDx(e.clientX - from.current)
          },
          onPointerUp: (e: PointerEvent) => end(e),
          onPointerCancel: (e: PointerEvent) => end(e, true),
        }
      : {},
  }
}

function Progress({ rounds, answers, current }: { rounds: GameRoundDto[]; answers: boolean[]; current: number }) {
  return (
    <ol className="flex gap-1" aria-label={`Товар ${current + 1} з ${rounds.length}`}>
      {rounds.map((r, i) => {
        const answer = answers[i]
        const tone = answer === undefined ? (i === current ? 'bg-ink' : 'bg-surface-3') : answer === r.real ? 'bg-tag' : 'bg-bad'
        return <li key={r.id} className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${tone}`} />
      })}
    </ol>
  )
}

function Round({ round, answer, last, onAnswer, onNext }: { round: GameRoundDto; answer: boolean | undefined; last: boolean; onAnswer: (real: boolean) => void; onNext: () => void }) {
  const open = answer !== undefined
  const { dx, dragging, handlers } = useSwipe(onAnswer, !open)
  const next = useRef<HTMLButtonElement>(null)
  const byKeyboard = useRef(false)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return
      byKeyboard.current = true
      if (!open && e.key === 'ArrowLeft') onAnswer(false)
      else if (!open && e.key === 'ArrowRight') onAnswer(true)
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onAnswer])
  // Хто грає з клавіатури, після відповіді стоїть на «Далі»: Enter веде до наступного товару
  useEffect(() => {
    if (open && byKeyboard.current) next.current?.focus({ preventScroll: true })
  }, [open])

  const right = open && answer === round.real
  return (
    <>
      <div
        {...handlers}
        className={`relative mt-4 select-none overflow-hidden rounded-3xl bg-surface-2 ${open ? '' : 'cursor-grab touch-pan-y active:cursor-grabbing'} ${dragging ? '' : 'transition-transform duration-300 ease-(--ease-out-soft)'}`}
        style={dx ? { transform: `translateX(${dx}px) rotate(${dx / 28}deg)` } : undefined}
      >
        {!open &&
          ([
            [false, 'Наїбалово', 'right-5 rotate-6 bg-tag-ink text-white'],
            [true, 'Знижка', 'left-5 -rotate-6 bg-tag text-tag-ink'],
          ] as const).map(([real, label, cls]) => (
            <span key={label} aria-hidden="true" className={`display absolute top-5 z-10 rounded-xl px-3.5 py-2.5 text-3xl ${cls}`} style={{ opacity: Math.min(1, Math.max(0, (real ? dx : -dx) / SWIPE)) }}>
              {label}
            </span>
          ))}
        <div className={`stage pointer-events-none transition-[height] duration-500 ease-(--ease-out-soft) ${open ? 'h-24 sm:h-32' : 'h-[clamp(8rem,calc(100dvh-28rem),20rem)]'}`}>
          <Media imageUrl={round.imageUrl} alt="" categorySlug={round.category.slug} brand={round.brand} pad={open ? 'p-3' : 'p-6'} className="size-full" />
        </div>
        {/* Цінник: після відповіді жовтіє, лише якщо знижка справжня */}
        <div className={`relative isolate p-5 transition-colors duration-300 ${open && round.real ? 'text-tag-ink' : ''}`}>
          {open && <span className={`label-fill absolute inset-0 -z-10 ${round.real ? 'bg-tag' : 'bg-bad-weak'}`} aria-hidden="true" />}
          <h2 className="line-clamp-2 text-lg font-medium leading-snug">{round.name}</h2>
          <p className="mt-3 flex flex-wrap items-end gap-x-3 gap-y-2">
            <span className="price text-[2.75rem]">{formatPrice(round.price)}</span>
            <span className="flex items-center gap-2.5 pb-1">
              <s className={`price text-lg font-medium! ${open ? 'opacity-70' : 'text-ink-3'}`}>{formatPrice(round.oldPrice)}</s>
              <span className="rounded-[7px] border-[1.5px] border-current px-1.5 py-1 text-sm font-bold leading-none">−{formatPercent(round.claimedPercent)}</span>
            </span>
          </p>
          {open && (
            <div className="anim-rise mt-5">
              <p role="status" className={`display text-[1.6rem] ${round.real ? '' : 'text-bad'}`}>
                {right ? 'Вгадано!' : 'Мимо.'} {round.real ? 'Це справжня знижка' : 'Це наїбалово'}
              </p>
              <p className="mt-2 text-pretty text-[0.95rem] leading-snug">{gameFact(round)}</p>
              <div className="mt-4">
                <GameChart round={round} />
              </div>
            </div>
          )}
        </div>
      </div>

      {open ? (
        <button ref={next} type="button" onClick={onNext} className="btn btn-primary mt-3 min-h-15 w-full rounded-2xl text-lg">
          {last ? 'Показати результат' : 'Далі'}
        </button>
      ) : (
        <div className="mt-3 grid grid-cols-2 gap-3">
          <button type="button" onClick={() => onAnswer(false)} className="btn btn-primary min-h-15 rounded-2xl text-lg">
            Наїбалово
          </button>
          <button type="button" onClick={() => onAnswer(true)} className="btn min-h-15 rounded-2xl bg-tag text-lg text-tag-ink">
            Знижка
          </button>
        </div>
      )}
    </>
  )
}

function ShareButton({ text }: { text: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'manual'>('idle')
  const share = async () => {
    // На телефоні — звичне меню «Поділитись», на комп'ютері — копія в буфер
    if (typeof navigator.share === 'function' && matchMedia('(pointer: coarse)').matches) {
      try {
        await navigator.share({ text })
        return
      } catch (e) {
        if (e instanceof Error && e.name === 'AbortError') return
      }
    }
    try {
      await navigator.clipboard.writeText(text)
      setState('copied')
      setTimeout(() => setState('idle'), 2000)
    } catch {
      setState('manual')
    }
  }
  return (
    <>
      <button type="button" onClick={() => void share()} className="btn btn-primary mt-6 min-h-15 w-full rounded-2xl text-lg">
        {state === 'copied' ? 'Скопійовано, кидай у чат' : 'Похвалитись'}
      </button>
      {state === 'manual' && <textarea readOnly rows={4} value={text} onFocus={(e) => e.target.select()} aria-label="Текст результату" className="mt-3 w-full rounded-2xl bg-canvas p-4 text-sm" />}
    </>
  )
}

function Result({ game, answers, streak, best }: { game: GameResponse; answers: boolean[]; streak: number; best: number }) {
  const hits = game.rounds.map((r, i) => answers[i] === r.real)
  const score = hits.filter(Boolean).length
  const deals = game.rounds.filter((r) => r.real)
  return (
    <div className="anim-rise mt-5">
      <div className="rounded-3xl bg-surface-2 px-5 py-8 text-center sm:px-8 sm:py-10">
        <p className="price text-[6.5rem] sm:text-[8rem]">
          {score}
          <span className="text-ink-3">/{hits.length}</span>
        </p>
        <h2 className="display mt-4 text-[1.9rem] sm:text-4xl">{gameTitle(score, hits.length)}</h2>
        <ol className="mt-6 flex justify-center gap-1.5" aria-label="Відповіді по черзі">
          {hits.map((ok, i) => (
            <li key={i} className={`grid aspect-square max-w-8 flex-1 place-items-center rounded-[7px] ${ok ? 'bg-tag text-tag-ink' : 'bg-bad text-canvas'}`} aria-label={ok ? 'вгадано' : 'мимо'}>
              {ok ? <CheckIcon size={16} strokeWidth={2.75} /> : <CloseIcon size={16} strokeWidth={2.75} />}
            </li>
          ))}
        </ol>
        <p className="mt-5 text-pretty text-[0.95rem] text-ink-2">
          Серія: {streak} {pluralUk(streak, 'день', 'дні', 'днів')} поспіль{best > streak ? `, рекорд ${best}` : ''}. Нова десятка завтра вранці.
        </p>
        <ShareButton text={gameShareText(game.number, hits, gameLink())} />
      </div>

      <h2 className="display mt-12 text-2xl">А ці знижки були справжні</h2>
      <ul className="mt-5 grid gap-5">
        {deals.map((r) => (
          <li key={r.id} className="group relative flex items-center gap-4">
            <Media imageUrl={r.imageUrl} alt="" categorySlug={r.category.slug} brand={r.brand} className="size-24 shrink-0 rounded-2xl" />
            <div className="min-w-0">
              <p className="line-clamp-2 text-[0.95rem] font-medium leading-snug">
                <Link to={`/product/${r.id}`} className="outline-offset-4 after:absolute after:inset-0 after:rounded-2xl after:content-['']">
                  {r.name}
                </Link>
              </p>
              <p className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1">
                <span className="price text-[1.3rem]">{formatPrice(r.price)}</span>
                <span className="tag text-sm">−{formatPercent((1 - r.price / r.usual) * 100)}</span>
              </p>
              <p className="mt-1 text-[0.8rem] text-ink-3">зазвичай {formatPrice(r.usual)}</p>
            </div>
          </li>
        ))}
      </ul>
      <Link to="/top" className="link mt-7 inline-block">
        Ще справжні: топ до 5000
      </Link>
    </div>
  )
}

function Play({ game }: { game: GameResponse }) {
  const [save, setSave] = useState(() => startGame(game, loadGame()))
  // Який товар на екрані: після відповіді лишаємось на ньому, доки людина не натисне «Далі»
  const [at, setAt] = useState(save.answers.length)
  const round = game.rounds[at]
  // Фото наступного товару вантажимо наперед, щоб гра не чекала
  const nextImage = game.rounds[at + 1]?.imageUrl
  useEffect(() => {
    if (!nextImage) return
    const img = new Image()
    img.referrerPolicy = 'no-referrer'
    img.src = nextImage
  }, [nextImage])
  const answer = useCallback(
    (real: boolean) =>
      setSave((s) => {
        if (s.answers.length !== at) return s
        const next = answerRound(s, real)
        saveGame(next)
        return next
      }),
    [at],
  )
  return (
    <>
      <div className="mt-4 sm:mt-6">
        <Progress rounds={game.rounds} answers={save.answers} current={Math.min(at, game.rounds.length - 1)} />
      </div>
      {round ? (
        <Round key={round.id} round={round} answer={save.answers[at]} last={at === game.rounds.length - 1} onAnswer={answer} onNext={() => { setAt(at + 1); window.scrollTo(0, 0) }} />
      ) : (
        <Result game={game} answers={save.answers} streak={save.streak} best={save.bestStreak} />
      )}
    </>
  )
}

/** Щоденна гра: десять товарів із закресленою ціною, треба відрізнити справжню знижку від дутої */
export function GamePage() {
  const { data, isError, refetch } = useGame()
  useEffect(() => {
    document.title = 'Наїбалово чи знижка? · Справжні знижки'
  }, [])
  return (
    <div className="mx-auto max-w-md">
      <h1 className="display text-[1.9rem] sm:text-[2.6rem]">Наїбалово чи знижка?</h1>
      <p className="mt-2.5 text-[0.95rem] leading-snug text-ink-2 sm:text-base">
        {data && data.rounds.length > 0 && `Гра №${data.number}. `}Вгадай, чи товар справді коштував дорожче. Тягни картку або тисни кнопку.
      </p>
      {isError ? (
        <div className="mt-6">
          <Notice
            title="Не вдалося завантажити гру"
            action={
              <button type="button" onClick={() => void refetch()} className="btn btn-primary">
                Спробувати ще раз
              </button>
            }
          />
        </div>
      ) : !data ? (
        <div className="skeleton mt-6 h-96 rounded-3xl" aria-hidden="true" />
      ) : data.rounds.length === 0 ? (
        <div className="mt-6">
          <Notice title="Сьогодні гри немає">Не назбиралось знижок, про які можна сказати напевно. Зазирни завтра.</Notice>
        </div>
      ) : (
        <Play key={data.day} game={data} />
      )}
    </div>
  )
}
