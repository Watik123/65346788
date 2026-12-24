import { CATEGORY_APPEAL, type GameRoundDto, type VideoPlan } from '@znyzhky/shared'
import type { PrismaClient } from '../generated/prisma/client'
import { DAY_MS } from '../lib/dates'
import { dayString, latestDataDay } from './common'
import { CYCLE, gamePool, getGame, obviousRounds, queueForDay } from './game'

/** У стрічці гортають швидко: −15% ніхто не помітить */
const MIN_CLAIM = 20
/** Скільки кандидатів готувати: фото частини товарів може не завантажитись */
const CANDIDATES = 6

/** Наскільки товар чіпляє у стрічці: бажана річ і гучна обіцянка */
export const punch = (r: Pick<GameRoundDto, 'claimedPercent' | 'category'>): number => (CATEGORY_APPEAL[r.category.slug] ?? -1) + r.claimedPercent / 50

/** Товари для сьогоднішніх роликів. Правила вироку ті самі, що в грі, але товари інші, щоб не видавати її відповіді */
export async function getVideoPlan(prisma: PrismaClient): Promise<VideoPlan> {
  const end = await latestDataDay(prisma)
  if (!end) return { day: null, fake: [], real: [] }
  const today = Math.round(end.getTime() / DAY_MS)
  const inGame = new Set((await getGame(prisma)).rounds.map((r) => r.id))
  const pool = await gamePool(prisma)
  const families = new Set(pool.filter((d) => inGame.has(d.id)).map((d) => d.family))

  const pick = async (status: 'fake' | 'real'): Promise<GameRoundDto[]> => {
    const items = pool.filter((d) => d.status === status && (d.claimedPercent as number) >= MIN_CLAIM && !families.has(d.family))
    const out: GameRoundDto[] = []
    // Зсув на пів циклу: товар потрапляє у ролик якнайдалі від дня, коли він у грі
    for await (const { item, round } of obviousRounds(prisma, queueForDay(items, today + CYCLE[status] / 2, CYCLE[status]), end)) {
      if (families.has(item.family)) continue
      families.add(item.family)
      out.push(round)
      if (out.length >= CANDIDATES) break
    }
    return out.sort((a, b) => punch(b) - punch(a))
  }
  return { day: dayString(end), fake: await pick('fake'), real: await pick('real') }
}
