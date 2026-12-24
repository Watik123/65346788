import { CATEGORY_APPEAL, familyKey, GAME_ROUNDS, isKnownBrand, type GameKind, type GameResponse, type GameRoundDto } from '@znyzhky/shared'
import type { PrismaClient } from '../generated/prisma/client'
import { claimedOldPrice } from '../jobs/recompute-deals'
import { DAY_MS, parseDay } from '../lib/dates'
import { dayString, latestDataDay } from './common'

/**
 * Відбір для гри «Наїбалово чи знижка?». Помилково назвати знижку дутою не можна, тож беремо лише очевидні
 * випадки, а все сумнівне пропускаємо:
 *  - «дута»: закресленої ціни (навіть на 10% меншої) за весь час не було жодного дня в жодному магазині;
 *  - «справжня»: більшу частину останніх 45 днів у цьому ж магазині товар коштував помітно дорожче,
 *    а закреслена ціна близька до тієї, що була насправді.
 */

/** Перша гра: від неї рахується номер */
const FIRST_DAY = parseDay('2026-12-21')
const MIN_CLAIM = 15
const MAX_CLAIM = 75
const MIN_PRICE = 300
/** Витяжки, бойлери й праски вгадувати нудно */
const MIN_APPEAL = -0.45
/** Менше місяця цін цього магазину: судити рано */
const MIN_POINTS = 30
/** Закреслену ціну, якої не було п'ять тижнів, уже не виправдати давнішою ціною */
const MIN_FAKE_DAYS = 35
const RECENT = 45
const HISTORY_DAYS = 60
/** Через скільки днів той самий товар може повернутись у гру: дутих багато, справжніх менше */
export const CYCLE = { fake: 30, real: 12 }
const CHUNK = 60

export interface PriceDay {
  day: number
  price: number
}
export type GameVerdict = Pick<GameRoundDto, 'real' | 'kind' | 'days' | 'low' | 'high' | 'usual' | 'sinceDays' | 'history'>

const median = (xs: number[]): number => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] as number

/**
 * Вирок за цінами. mine — ціна цього магазину по днях (від старих до нових, день = номер доби),
 * marketMax — найвища ціна товару в усіх магазинах за весь час. null: випадок не очевидний.
 */
export function judge(price: number, oldPrice: number, mine: readonly PriceDay[], marketMax: number, confirmed: boolean): GameVerdict | null {
  if (mine.length < MIN_POINTS || oldPrice <= price) return null
  const prices = mine.map((p) => p.price)
  const first = mine[0] as PriceDay
  const last = mine[mine.length - 1] as PriceDay
  if (last.price !== price) return null
  const low = Math.min(...prices)
  const high = Math.max(...prices)
  const same = (p: number) => p <= price * 1.02
  // Початок відрізка, на якому ціна вже поточна
  let start = prices.length - 1
  while (start > 0 && same(prices[start - 1] as number)) start--
  const common = { days: last.day - first.day + 1, low, high, sinceDays: last.day - (mine[start] as PriceDay).day + 1, history: fillDays(mine) }

  if (confirmed) {
    const recent = prices.slice(-RECENT)
    const usual = median(recent.filter((p) => !same(p)).concat(recent.every(same) ? [price] : []))
    const pricey = recent.filter((p) => p >= price * 1.1).length / recent.length
    if (pricey < 0.5 || price > usual * 0.87 || oldPrice > usual * 1.15) return null
    return { ...common, real: true, kind: 'drop', usual }
  }

  if (marketMax > oldPrice * 0.9 || common.days < MIN_FAKE_DAYS) return null
  const fake = (kind: GameKind): GameVerdict => ({ ...common, real: false, kind, usual: price })
  if (same(high)) return fake(low >= price * 0.98 ? 'flat' : 'was_lower')
  // Ненадовго підняли й опустили: до підйому щонайменше три тижні було не дорожче, ніж тепер
  let up = start - 1
  while (up >= 0 && (prices[up] as number) >= price * 1.08) up--
  const raisedDays = start - 1 - up
  if (raisedDays >= 1 && raisedDays <= 14 && up >= 20 && prices.slice(0, up + 1).every(same)) return fake('raised')
  return null
}

/** Ціни останніх HISTORY_DAYS діб; пропущені доби заповнює попередня ціна */
function fillDays(mine: readonly PriceDay[]): number[] {
  const byDay = new Map(mine.map((p) => [p.day, p.price]))
  const end = (mine[mine.length - 1] as PriceDay).day
  const from = Math.max((mine[0] as PriceDay).day, end - HISTORY_DAYS + 1)
  let price = (mine.findLast((p) => p.day <= from) ?? (mine[0] as PriceDay)).price
  const out: number[] = []
  for (let d = from; d <= end; d++) {
    price = byDay.get(d) ?? price
    out.push(price)
  }
  return out
}

/** Стабільне «випадкове» число: та сама доба дає ту саму десятку всім */
export function hash(text: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193)
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d)
  return (h ^ (h >>> 13)) >>> 0
}

/**
 * Черга товарів на добу. Кожен товар закріплено за однією добою циклу, тож сьогоднішні не повторяться,
 * доки цикл не мине. Якщо на добу товарів забракне, беремо ті, чия черга найдалі від сьогодні.
 */
export function queueForDay<T extends { id: number }>(items: readonly T[], day: number, cycle: number): T[] {
  const key = (id: number) => {
    const distance = (((hash(`c${id}`) - day) % cycle) + cycle) % cycle
    return distance === 0 ? 0 : 1 + Math.abs(distance - cycle / 2)
  }
  return items.map((item) => ({ item, key: key(item.id), tie: hash(`${day}:${item.id}`) })).sort((a, b) => a.key - b.key || a.tie - b.tie).map((x) => x.item)
}

/** Назва без коду виробника в дужках: у грі важлива річ, а не артикул */
const cleanName = (name: string) => name.replace(/\s*\((?=[^)]*\d)[A-Z0-9 ./_-]{5,}\)/g, '').trim() || name

/** Товари, які взагалі можна показувати: відома марка, цікава категорія, є фото й закреслена ціна */
export async function gamePool(prisma: PrismaClient) {
  const deals = await prisma.productDeal.findMany({
    where: { status: { in: ['fake', 'real'] }, claimedPercent: { gte: MIN_CLAIM, lte: MAX_CLAIM }, bestPrice: { gte: MIN_PRICE }, product: { imageUrl: { not: null } } },
    select: { productId: true, status: true, bestShopId: true, bestPrice: true, claimedPercent: true, product: { select: { name: true, brand: true, imageUrl: true, category: { select: { slug: true, name: true } } } } },
    orderBy: { productId: 'asc' },
  })
  return deals.filter((d) => isKnownBrand(d.product.brand) && (CATEGORY_APPEAL[d.product.category.slug] ?? -1) >= MIN_APPEAL).map((d) => ({ ...d, id: d.productId, family: familyKey(d.product) }))
}
export type PoolItem = Awaited<ReturnType<typeof gamePool>>[number]

/** Іде чергою і віддає лише очевидні випадки, уже з вироком. Ціни читає порціями: зазвичай вистачає першої */
export async function* obviousRounds(prisma: PrismaClient, queue: readonly PoolItem[], end: Date): AsyncGenerator<{ item: PoolItem; round: GameRoundDto }> {
  for (let at = 0; at < queue.length; at += CHUNK) {
    const chunk = queue.slice(at, at + CHUNK)
    const ids = chunk.map((d) => d.id)
    const [points, offers] = await Promise.all([
      prisma.pricePoint.findMany({ where: { productId: { in: ids }, inStock: true, date: { lte: end } }, select: { productId: true, shopId: true, date: true, price: true }, orderBy: { date: 'asc' } }),
      prisma.offer.findMany({ where: { productId: { in: ids }, inStock: true }, select: { productId: true, shopId: true, rawData: true } }),
    ])
    for (const d of chunk) {
      const { product } = d
      const oldPrice = claimedOldPrice(offers.find((o) => o.productId === d.id && o.shopId === d.bestShopId)?.rawData ?? null)
      if (oldPrice === null) continue
      const own = points.filter((p) => p.productId === d.id)
      const mine = own.filter((p) => p.shopId === d.bestShopId).map((p) => ({ day: Math.round(p.date.getTime() / DAY_MS), price: p.price }))
      const verdict = judge(d.bestPrice, oldPrice, mine, own.reduce((m, p) => Math.max(m, p.price), 0), d.status === 'real')
      if (verdict) yield { item: d, round: { id: d.id, name: cleanName(product.name), brand: product.brand, category: product.category, imageUrl: product.imageUrl as string, price: d.bestPrice, oldPrice, claimedPercent: d.claimedPercent as number, ...verdict } }
    }
  }
}

export async function getGame(prisma: PrismaClient): Promise<GameResponse> {
  const end = await latestDataDay(prisma)
  if (!end) return { day: null, prevDay: null, number: 0, rounds: [] }
  const today = Math.round(end.getTime() / DAY_MS)
  const prev = await prisma.pricePoint.aggregate({ _max: { date: true }, where: { date: { lt: end } } })
  const meta = { day: dayString(end), prevDay: prev._max.date ? dayString(prev._max.date) : null, number: Math.max(1, today - Math.round(FIRST_DAY.getTime() / DAY_MS) + 1) }
  const pool = await gamePool(prisma)

  // Одна сім'я моделей — раз, той самий бренд чи категорія — не більше двох на гру
  const families = new Set<string>()
  const used = new Map<string, number>()
  const count = (k: string) => used.get(k) ?? 0

  const pick = async (status: 'fake' | 'real', want: number): Promise<GameRoundDto[]> => {
    const out: GameRoundDto[] = []
    if (want <= 0) return out
    for await (const { item, round } of obviousRounds(prisma, queueForDay(pool.filter((d) => d.status === status), today, CYCLE[status]), end)) {
      const keys = [`b:${round.brand.toLowerCase()}`, `c:${round.category.slug}`]
      if (families.has(item.family) || keys.some((k) => count(k) >= 2)) continue
      families.add(item.family)
      for (const k of keys) used.set(k, count(k) + 1)
      out.push(round)
      if (out.length >= want) break
    }
    return out
  }

  // Скільки справжніх серед десяти, щодня по-різному (4–6): інакше останні відповіді можна було б вирахувати
  const real = await pick('real', 4 + (hash(`n${today}`) % 3))
  const fake = await pick('fake', GAME_ROUNDS - real.length)
  // Без справжніх чи без дутих гри немає
  const rounds = real.length && fake.length && real.length + fake.length >= GAME_ROUNDS / 2 ? [...real, ...fake].sort((a, b) => hash(`${today}/${a.id}`) - hash(`${today}/${b.id}`)) : []
  return { ...meta, rounds }
}
