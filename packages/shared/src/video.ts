import { formatPercent, formatPrice } from './format'
import type { GameRoundDto } from './game'

/**
 * Щоденні ролики для TikTok, Reels і Shorts: товар із закресленою ціною, пауза на вгадування, справжня ціна
 * по днях, вирок. Щодня два, дутий і справжній, щоб відповідь не можна було знати наперед.
 */

/** Матюк у відео ріже покази, тож у роликах і підписах слово із зірочкою */
export const VIDEO_WORD = 'наї*алово'

/** Товар для ролика і його сторінки в магазинах: звідти беремо велике фото */
export type VideoCandidate = GameRoundDto & { pages: string[] }

/** Кандидати на добу, найкращі спершу: якщо фото першого не вдалось узяти, ролик буде про наступного */
export interface VideoPlan {
  day: string | null
  fake: VideoCandidate[]
  real: VideoCandidate[]
}

export interface VideoDto {
  /** Шлях до mp4 і кадру-обкладинки відносно сайту */
  file: string
  poster: string
  productId: number
  name: string
  real: boolean
  /** Готовий підпис до ролика */
  caption: string
  bytes: number
}

export interface VideosResponse {
  day: string | null
  videos: VideoDto[]
}

/** Підпис відповіді не видає: людина має додивитись */
export function videoCaption(r: Pick<GameRoundDto, 'name' | 'price' | 'claimedPercent'>): string {
  return `${r.name} за ${formatPrice(r.price)}, магазин обіцяє −${formatPercent(r.claimedPercent)}. Знижка чи ${VIDEO_WORD}? Пиши свою версію до того, як побачиш графік 👇\n\nЩе 10 таких щодня: гра за посиланням у профілі.\n\n#знижки #техніка #покупки #україна`
}
