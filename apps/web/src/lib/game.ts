import type { GameResponse } from '@znyzhky/shared'

/** Що пам'ятає браузер: сьогоднішні відповіді й серію днів. Нікуди не надсилається */
export interface GameSave {
  day: string
  /** Товари десятки: якщо після оновлення даних вона інша, починаємо її спочатку */
  ids: number[]
  /** true — «знижка», false — «наїбалово» */
  answers: boolean[]
  streak: number
  bestStreak: number
  /** Доба останньої дограної гри */
  lastDone: string | null
}

const STORAGE_KEY = 'znyzhky.game.v1'

export function loadGame(): GameSave | null {
  try {
    const v = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as Partial<GameSave> | null
    if (!v || typeof v.day !== 'string' || !Array.isArray(v.answers) || !Array.isArray(v.ids)) return null
    return { day: v.day, ids: v.ids, answers: v.answers.map(Boolean), streak: Number(v.streak) || 0, bestStreak: Number(v.bestStreak) || 0, lastDone: typeof v.lastDone === 'string' ? v.lastDone : null }
  } catch {
    return null
  }
}

export function saveGame(save: GameSave): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(save))
  } catch {
    // Приватний режим: гра працює, лише не запам'ятає серію
  }
}

/** Стан на початок: сьогоднішня десятка продовжується з того самого місця, нова починається з нуля */
export function startGame(game: GameResponse, saved: GameSave | null): GameSave {
  const day = game.day ?? ''
  const ids = game.rounds.map((r) => r.id)
  if (saved && saved.day === day && (saved.lastDone === day || saved.ids.join() === ids.join()) && saved.answers.length <= ids.length) return { ...saved, ids }
  // Пропущений день обриває серію; день без даних — ні, бо грати не було в що
  const alive = saved?.lastDone === day || (saved?.lastDone !== null && saved?.lastDone === game.prevDay)
  return { day, ids, answers: [], streak: alive ? (saved?.streak ?? 0) : 0, bestStreak: saved?.bestStreak ?? 0, lastDone: saved?.lastDone ?? null }
}

export function answerRound(save: GameSave, answer: boolean): GameSave {
  if (save.answers.length >= save.ids.length) return save
  const answers = [...save.answers, answer]
  if (answers.length < save.ids.length || save.lastDone === save.day) return { ...save, answers }
  const streak = save.streak + 1
  return { ...save, answers, streak, bestStreak: Math.max(save.bestStreak, streak), lastDone: save.day }
}
