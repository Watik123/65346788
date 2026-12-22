import { formatPercent, formatPrice, gameFact, gameShareText, gameTitle, pluralUk, type GameResponse, type GameRoundDto } from '@znyzhky/shared'
import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react'
import { Link } from 'react-router'
import { isStaticMode } from '../api/client'
import { GameChart } from '../components/GameChart'
import { CheckIcon, CloseIcon } from '../components/icons'
import { Media } from '../components/Media'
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
    <ol className="flex gap-1.5" aria-label={`Товар ${current + 1} з ${rounds.length}`}>
      {rounds.map((r, i) => {
        const answer = answers[i]
        const tone = answer === undefined ? (i === current ? 'bg-ink-3' : 'bg-line') : answer === r.real ? 'bg-accent' : 'bg-bad'
        return <li key={r.id} className={`h-1.5 flex-1 rounded-full ${tone}`} />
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
        className={`relative mt-4 select-none overflow-hidden rounded-3xl border border-line bg-surface shadow-md ${open ? '' : 'cursor-grab touch-pan-y active:cursor-grabbing'} ${dragging ? '' : 'transition-transform duration-200'}`}
        style={dx ? { transform: `translateX(${dx}px) rotate(${dx / 28}deg)` } : undefined}
      >
        {!open &&
          ([
            [false, 'Наїбалово', 'right-4 rotate-6 border-bad text-bad'],
            [true, 'Знижка', 'left-4 -rotate-6 border-accent text-accent'],
          ] as const).map(([real, label, cls]) => (
            <span key={label} aria-hidden="true" className={`absolute top-5 z-10 rounded-xl border-4 bg-surface px-3 py-1 text-xl font-extrabold uppercase ${cls}`} style={{ opacity: Math.min(1, Math.max(0, (real ? dx : -dx) / SWIPE)) }}>
              {label}
            </span>
          ))}
        <div className={`pointer-events-none bg-white p-4 transition-[height] duration-300 ${open ? 'h-28' : 'h-[clamp(8rem,calc(100dvh-29rem),20rem)]'}`}>
          <Media imageUrl={round.imageUrl} alt="" categorySlug={round.category.slug} brand={round.brand} className="size-full !bg-white" />
        </div>
        <div className="p-4 sm:p-5">
          <h2 className="line-clamp-2 text-lg font-bold leading-snug">{round.name}</h2>
          <p className="mt-2 flex flex-wrap items-baseline gap-x-3">
            <span className="tabular text-3xl font-extrabold tracking-tight">{formatPrice(round.price)}</span>
            <s className="tabular text-lg text-ink-3">{formatPrice(round.oldPrice)}</s>
            <span className="tabular rounded-full bg-surface-2 px-2.5 py-0.5 text-sm font-bold">−{formatPercent(round.claimedPercent)}</span>
          </p>
          {open && (
            <div className="game-pop mt-4">
              <p role="status" className={`flex items-center gap-2 font-bold ${right ? 'text-accent' : 'text-bad'}`}>
                {right ? <CheckIcon size={20} /> : <CloseIcon size={20} />}
                {right ? 'Вгадано!' : 'Мимо.'} {round.real ? 'Це справжня знижка' : 'Це наїбалово'}
              </p>
              <div className="mt-4">
                <GameChart round={round} />
              </div>
              <p className="mt-3 text-pretty text-sm text-ink-2">{gameFact(round)}</p>
            </div>
          )}
        </div>
      </div>

      {open ? (
        <button ref={next} type="button" onClick={onNext} className="mt-4 min-h-14 w-full rounded-2xl bg-ink text-base font-bold text-canvas">
          {last ? 'Показати результат' : 'Далі'}
        </button>
      ) : (
        <div className="mt-4 grid grid-cols-2 gap-3">
          <button type="button" onClick={() => onAnswer(false)} className="min-h-14 rounded-2xl bg-bad-weak text-base font-bold text-bad">
            Наїбалово
          </button>
          <button type="button" onClick={() => onAnswer(true)} className="min-h-14 rounded-2xl bg-accent-weak text-base font-bold text-accent">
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
      <button type="button" onClick={() => void share()} className="mt-6 min-h-14 w-full rounded-2xl bg-accent text-base font-bold text-accent-ink">
        {state === 'copied' ? 'Скопійовано, кидай у чат' : 'Похвалитись'}
      </button>
      {state === 'manual' && <textarea readOnly rows={4} value={text} onFocus={(e) => e.target.select()} aria-label="Текст результату" className="mt-3 w-full rounded-xl border border-line bg-surface p-3 text-sm" />}
    </>
  )
}

function Result({ game, answers, streak, best }: { game: GameResponse; answers: boolean[]; streak: number; best: number }) {
  const hits = game.rounds.map((r, i) => answers[i] === r.real)
  const score = hits.filter(Boolean).length
  const deals = game.rounds.filter((r) => r.real)
  return (
    <div className="game-pop mt-6">
      <div className="rounded-3xl border border-line bg-surface p-6 text-center shadow-md">
        <p className="tabular text-6xl font-extrabold tracking-tight">
          {score}
          <span className="text-ink-3">/{hits.length}</span>
        </p>
        <h2 className="mt-2 text-2xl font-bold">{gameTitle(score, hits.length)}</h2>
        <ol className="mt-5 flex justify-center gap-1.5" aria-label="Відповіді по черзі">
          {hits.map((ok, i) => (
            <li key={i} className={`grid size-7 place-items-center rounded-md ${ok ? 'bg-accent text-accent-ink' : 'bg-bad text-surface'}`} aria-label={ok ? 'вгадано' : 'мимо'}>
              {ok ? <CheckIcon size={16} /> : <CloseIcon size={16} />}
            </li>
          ))}
        </ol>
        <p className="mt-5 text-sm text-ink-2">
          Серія: {streak} {pluralUk(streak, 'день', 'дні', 'днів')} поспіль{best > streak ? `, рекорд ${best}` : ''}. Нова десятка завтра вранці.
        </p>
        <ShareButton text={gameShareText(game.number, hits, gameLink())} />
      </div>

      <h2 className="mt-8 text-xl font-bold tracking-tight">А ці знижки були справжні</h2>
      <ul className="mt-3 grid gap-3">
        {deals.map((r) => (
          <li key={r.id} className="relative flex items-center gap-3 rounded-2xl border border-line bg-surface p-3 hover:shadow-md">
            <Media imageUrl={r.imageUrl} alt="" categorySlug={r.category.slug} brand={r.brand} className="size-16 shrink-0 rounded-xl" />
            <div className="min-w-0">
              <p className="line-clamp-2 text-sm font-semibold leading-snug">
                <Link to={`/product/${r.id}`} className="after:absolute after:inset-0 after:content-['']">
                  {r.name}
                </Link>
              </p>
              <p className="tabular mt-1 text-sm">
                <span className="font-bold">{formatPrice(r.price)}</span> <span className="text-ink-3">зазвичай {formatPrice(r.usual)}</span>
              </p>
            </div>
          </li>
        ))}
      </ul>
      <Link to="/top" className="mt-4 inline-flex min-h-11 items-center font-medium text-accent underline-offset-4 hover:underline">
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
      <div className="mt-5">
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
      <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
        Наїбалово чи знижка?{data && data.rounds.length > 0 && <span className="tabular ml-2 text-base font-semibold text-ink-3">№{data.number}</span>}
      </h1>
      <p className="mt-1 text-sm text-ink-2">Вгадай, чи товар справді коштував дорожче. Тягни картку або тисни кнопку.</p>
      {isError ? (
        <div className="mt-6 rounded-2xl border border-line bg-surface p-8 text-center">
          <p className="font-semibold">Не вдалося завантажити гру</p>
          <button type="button" onClick={() => void refetch()} className="mt-4 min-h-11 rounded-full bg-ink px-5 text-sm font-semibold text-canvas">
            Спробувати ще раз
          </button>
        </div>
      ) : !data ? (
        <div className="skeleton mt-6 h-96 rounded-3xl" aria-hidden="true" />
      ) : data.rounds.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-line bg-surface p-8 text-center">
          <p className="font-semibold">Сьогодні гри немає</p>
          <p className="mt-1 text-sm text-ink-2">Не назбиралось знижок, про які можна сказати напевно. Зазирни завтра.</p>
        </div>
      ) : (
        <Play key={data.day} game={data} />
      )}
    </div>
  )
}
