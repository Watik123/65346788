import { CATEGORY_APPEAL, type GameRoundDto, type VideoCandidate, type VideoPlan } from '@znyzhky/shared'
import type { PrismaClient } from '../generated/prisma/client'
import { DAY_MS } from '../lib/dates'
import { dayString, latestDataDay } from './common'
import { CYCLE, gamePool, getGame, obviousRounds, queueForDay } from './game'

/** У стрічці гортають швидко: −15% ніхто не помітить */
const MIN_CLAIM = 20
/** Скільки кандидатів готувати: частина магазинів не дає роботам фото */
const CANDIDATES = 12
/** Серед стількох перших у черзі обираємо найцікавіші, решта лише про запас: інакше ті самі хіти поверталися б надто часто */
const CHOICE = 5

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

  const pick = async (status: 'fake' | 'real'): Promise<VideoCandidate[]> => {
    const items = pool.filter((d) => d.status === status && (d.claimedPercent as number) >= MIN_CLAIM && !families.has(d.family))
    const out: (GameRoundDto & { shopId: number })[] = []
    // Зсув на пів циклу: товар потрапляє у ролик якнайдалі від дня, коли він у грі
    for await (const { item, round } of obviousRounds(prisma, queueForDay(items, today + CYCLE[status] / 2, CYCLE[status]), end)) {
      if (families.has(item.family)) continue
      families.add(item.family)
      out.push({ ...round, shopId: item.bestShopId as number })
      if (out.length >= CANDIDATES) break
    }
    const offers = await prisma.offer.findMany({ where: { productId: { in: out.map((r) => r.id) }, inStock: true }, select: { productId: true, shopId: true, url: true }, orderBy: { price: 'asc' } })
    // Спершу магазин, про чию ціну ролик, потім інші з тим самим товаром
    const ready = out.map(({ shopId, ...r }) => ({ ...r, pages: offers.filter((o) => o.productId === r.id).sort((a, b) => Number(b.shopId === shopId) - Number(a.shopId === shopId)).map((o) => o.url) }))
    return [...ready.slice(0, CHOICE).sort((a, b) => punch(b) - punch(a)), ...ready.slice(CHOICE)]
  }
  return { day: dayString(end), fake: await pick('fake'), real: await pick('real') }
}
