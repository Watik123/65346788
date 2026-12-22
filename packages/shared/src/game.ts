import type { CategoryRefDto } from './api'
import { formatPercent, formatPrice, pluralUk } from './format'

/**
 * Гра «Наїбалово чи знижка?»: щодня десять товарів із закресленою ціною, однакові для всіх. Треба вгадати,
 * чи товар справді коштував дорожче. Відбір і правила вироку — в apps/api/src/services/game.ts.
 */
export const GAME_ROUNDS = 10

/**
 * Чим закінчилась перевірка:
 *  - flat: ціна весь час та сама, закресленої не було жодного дня;
 *  - was_lower: закресленої не було, а дешевше бувало;
 *  - raised: перед «знижкою» ціну ненадовго підняли;
 *  - drop: товар справді довго коштував дорожче.
 */
export type GameKind = 'flat' | 'was_lower' | 'raised' | 'drop'

export interface GameRoundDto {
  id: number
  name: string
  brand: string
  category: CategoryRefDto
  imageUrl: string
  price: number
  /** Ціна, яку магазин закреслив */
  oldPrice: number
  claimedPercent: number
  /** Справжня знижка чи ні: це і є відповідь */
  real: boolean
  kind: GameKind
  /** Скільки днів ми стежимо за ціною товару в цьому магазині */
  days: number
  low: number
  high: number
  /** Звична ціна до зміни; для незмінної ціни дорівнює поточній */
  usual: number
  /** Скільки днів тримається поточна ціна */
  sinceDays: number
  /** Ціна магазину по днях, від старих до нових */
  history: number[]
}

export interface GameResponse {
  /** Доба даних, до якої належить десятка */
  day: string | null
  /** Попередня доба з даними: серія не переривається, якщо збір цін пропустив день */
  prevDay: string | null
  number: number
  rounds: GameRoundDto[]
}

const daysText = (n: number) => `${n} ${pluralUk(n, 'день', 'дні', 'днів')}`

/** Вирок одним-двома реченнями: лише те, що видно з цін */
export function gameFact(r: GameRoundDto): string {
  const never = `Закреслених ${formatPrice(r.oldPrice)} за цей час не було жодного дня.`
  switch (r.kind) {
    case 'flat':
      return `Ціна та сама вже ${daysText(r.days)}. ${never}`
    case 'was_lower':
      return `За ${daysText(r.days)} дорожче не було, а дешевше було: ${formatPrice(r.low)}. ${never}`
    case 'raised':
      return `Ціну ненадовго підняли до ${formatPrice(r.high)}, а потім «знизили» назад. Закреслених ${formatPrice(r.oldPrice)} за ${daysText(r.days)} не було жодного разу.`
    case 'drop':
      return `Зазвичай коштувало ${formatPrice(r.usual)}. Тепер справді на ${formatPercent((1 - r.price / r.usual) * 100)} дешевше. Нова ціна тримається ${daysText(r.sinceDays)}.`
  }
}

/** Звання за результат; вважаємо частку, бо інколи раундів менше десяти */
export function gameTitle(score: number, total: number): string {
  const share = total > 0 ? score / total : 0
  if (share === 1) return 'Тебе не наїбеш'
  if (share >= 0.8) return 'Майже не наїбеш'
  if (share >= 0.6) return 'Іноді ведешся'
  if (share >= 0.4) return 'Рівень підкинутої монетки'
  return 'Маркетологи тебе обожнюють'
}

/** Текст, яким хваляться: відповідей не видає */
export function gameShareText(number: number, hits: readonly boolean[], link: string): string {
  const score = hits.filter(Boolean).length
  return `Наїбалово чи знижка? №${number}\n${score}/${hits.length} · ${gameTitle(score, hits.length)}\n${hits.map((h) => (h ? '🟩' : '🟥')).join('')}\n${link}`
}
