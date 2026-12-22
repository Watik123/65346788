import type { FeedItemDto } from './api'
import { familyKey, hitWeight, isKnownBrand } from './hot'
import { modelKey } from './models'

/**
 * «Топ до 5 000 ₴»: коротка добірка речей, які хочеться купити одразу. Це не сортування, а відбір: товар
 * або проходить усі умови, або його тут немає, навіть якщо добірка вийде короткою. Умови такі:
 *  - річ для себе (навушники, колонка, годинник, тример…), а не чайник чи витяжка;
 *  - ціна помітно нижча за типову і найнижча за місяць;
 *  - товару можна вірити: бренд, який у цій категорії цінують, багато добрих відгуків або 3+ магазини;
 *  - є фото, і відгуки не погані.
 * Далі — порядок: бажаність і вигідність порівну, свіжі падіння ціни вище, без повторів моделей.
 */
export const TOP_BUDGETS = [1000, 2000, 5000] as const
export type TopBudget = (typeof TOP_BUDGETS)[number]
export const DEFAULT_TOP_BUDGET: TopBudget = 5000
export const TOP_LIMIT = 24

const MIN_PERCENT = 15
const MIN_AMOUNT = 150
/** Менше чотирьох тижнів цін: казати «найнижча за місяць» рано */
const MIN_DAYS = 28
/** Нижче цієї оцінки товар уже не «вау»: краще коротша добірка */
const MIN_SCORE = 0.5

/** Наскільки річ із категорії хочеться купити «під настрій», від 0 до 1. Категорій, яких тут немає, у добірці не буває */
const IMPULSE: Readonly<Record<string, number>> = {
  navushnyky: 1,
  'ihrovi-konsoli': 1,
  'portatyvna-akustyka': 1,
  'smart-hodynnyky': 0.95,
  smartfony: 0.9,
  planshety: 0.9,
  fotoaparaty: 0.9,
  'roboty-pylososy': 0.9,
  monitory: 0.8,
  aerohryli: 0.8,
  elektrobrytvy: 0.8,
  'zubni-shchitky': 0.8,
  powerbanky: 0.75,
  kavovarky: 0.75,
  saundbary: 0.75,
  feny: 0.65,
  pylososy: 0.5,
}

const AUDIO = ['apple', 'samsung', 'sony', 'xiaomi', 'redmi', 'jbl', 'marshall', 'bose', 'beats', 'sennheiser', 'soundcore', 'anker', 'audio-technica', 'skullcandy', 'nothing', 'huawei', 'hyperx', 'razer', 'logitech', 'steelseries', 'corsair', 'asus', 'hator', 'edifier', 'harman kardon', 'ultimate ears', 'tronsmart']
/** Бренди, які в цій категорії справді цінують: Braun — серед тримерів, а не серед навушників */
const LOVED: Readonly<Record<string, readonly string[]>> = {
  navushnyky: AUDIO,
  'portatyvna-akustyka': AUDIO,
  saundbary: AUDIO,
  'smart-hodynnyky': ['apple', 'samsung', 'garmin', 'xiaomi', 'redmi', 'amazfit', 'huawei', 'honor', 'oneplus', 'nothing', 'google'],
  powerbanky: ['anker', 'baseus', 'ugreen', 'xiaomi', 'redmi', 'samsung', 'ecoflow', 'belkin'],
  elektrobrytvy: ['braun', 'philips', 'panasonic', 'xiaomi', 'remington', 'wahl', 'babyliss'],
  'zubni-shchitky': ['oral-b', 'braun', 'philips', 'xiaomi', 'oclean'],
  feny: ['dyson', 'braun', 'philips', 'panasonic', 'rowenta', 'babyliss', 'remington', 'xiaomi', 'dreame', 'valera', 'shark'],
  kavovarky: ['delonghi', "de'longhi", 'krups', 'philips', 'nespresso', 'bosch', 'wacaco'],
  aerohryli: ['philips', 'tefal', 'ninja', 'xiaomi', 'cosori', 'moulinex'],
}

const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
const loved = (i: FeedItemDto) => LOVED[i.category.slug]?.includes(i.brand.trim().toLowerCase()) ?? false

/** Ціна впала за останні три дні */
export const isFreshDrop = (i: Pick<FeedItemDto, 'sparkline'>): boolean => {
  const s = i.sparkline
  return s.length >= 4 && (s[s.length - 1] as number) < (s[s.length - 4] as number)
}

/** Чи варто показувати товар у добірці взагалі */
export function isTopWorthy(i: FeedItemDto): boolean {
  if (!(i.category.slug in IMPULSE) || !i.imageUrl) return false
  if (i.discountPercent < MIN_PERCENT || i.discountAmount < MIN_AMOUNT) return false
  if (i.sparkline.length < MIN_DAYS || i.sparkline.some((p) => p < i.bestPrice)) return false
  if (i.rating !== null && i.reviewCount > 0 && i.rating < 4) return false
  const praised = i.rating !== null && i.rating >= 4.5 && i.reviewCount >= 10
  return (loved(i) || hitWeight(i) > 0 || praised || i.shopsCount >= 3) && topScore(i) >= MIN_SCORE
}

export function topScore(i: FeedItemDto): number {
  const name = Math.max(hitWeight(i), loved(i) ? 0.8 : isKnownBrand(i.brand) ? 0.35 : 0.2)
  const social = 0.6 * clamp01(Math.log10(1 + i.reviewCount) / 1.5) + 0.4 * clamp01((i.shopsCount - 1) / 3)
  const want = 0.35 * (IMPULSE[i.category.slug] ?? 0) + 0.5 * name + 0.15 * social
  // −40% і 2 000 ₴ економії — максимум; економія в гривнях відрізняє річ від дрібнички за 200 ₴
  const deal = 0.6 * clamp01(i.discountPercent / 40) + 0.4 * clamp01(Math.log10(Math.max(i.discountAmount, 100) / 100) / 1.3)
  return want ** 0.5 * deal ** 0.5 * (isFreshDrop(i) ? 1.1 : 1)
}

/** «Series 3 AIO3540» і «AIO 3540» — та сама річ під різними назвами: порівнюємо номер моделі (не ємність у mAh) */
function numberKey(i: FeedItemDto): string | null {
  const digits = i.name.replace(/\(.*?\)/g, ' ').match(/(?<!\d)\d{4,}(?!\d|\s*(?:mah|мач|мАг|w|вт))/iu)?.[0]
  return digits ? `${i.brand.trim().toLowerCase()}#${digits}` : null
}

/** Код виробника в дужках: один годинник буває під брендом Redmi в одному магазині й Xiaomi в іншому */
function codeKey(i: FeedItemDto): string | null {
  const code = i.name.match(/\(([A-Z0-9][A-Z0-9/-]{5,})\)/)?.[1]
  return code && /\d/.test(code) ? `code:${code}` : null
}

/** Добірка до вказаної ціни: найкращі першими, одна модель — одна картка, категорії й бренди чергуються */
export function pickTop(items: readonly FeedItemDto[], maxPrice: number, limit = TOP_LIMIT): FeedItemDto[] {
  const pool = items.filter((i) => i.bestPrice <= maxPrice && isTopWorthy(i)).map((item) => ({ item, score: topScore(item), keys: [familyKey(item), modelKey(item), numberKey(item), codeKey(item)] }))
  const out: FeedItemDto[] = []
  const seen = new Set<string>()
  const cats = new Map<string, number>()
  const brands = new Map<string, number>()
  const brandOf = (i: FeedItemDto) => i.brand.trim().toLowerCase()
  while (out.length < limit) {
    let best: (typeof pool)[number] | null = null
    let bestValue = 0
    for (const p of pool) {
      if (p.keys.some((k) => k !== null && seen.has(k))) continue
      const v = p.score * 0.9 ** (cats.get(p.item.category.slug) ?? 0) * 0.85 ** (brands.get(brandOf(p.item)) ?? 0)
      if (v > bestValue || (v === bestValue && best && p.item.id < best.item.id)) {
        best = p
        bestValue = v
      }
    }
    if (!best) break
    const { item, keys } = best
    out.push(item)
    for (const k of keys) if (k !== null) seen.add(k)
    cats.set(item.category.slug, (cats.get(item.category.slug) ?? 0) + 1)
    brands.set(brandOf(item), (brands.get(brandOf(item)) ?? 0) + 1)
  }
  return out
}
