import type { FeedFacets, FeedItemDto, FeedQueryParams } from './api'
import { hitWeight } from './hot'

/**
 * Фільтри за брендом і моделлю. Окремого поля «модель» магазини не дають, лише назву («Смартфон Apple
 * iPhone 18 Pro 2TB Black (MG8X4)») і код виробника, у кожного кольору свій. Тому модель беремо з назви:
 * слова після бренду до першого слова, яке описує вже варіант (пам'ять, розмір, колір, комплект).
 * Так усі кольори й обсяги пам'яті iPhone 18 Pro — одна модель.
 */

/** Ключ для посилання й порівняння: «Black+Decker» → «blackdecker», «Buds 4 Pro» і «Buds4 Pro» → «buds4pro», «Pro+» → «proplus» */
export const facetSlug = (s: string): string =>
  s
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/(?<=[\p{L}\p{N}])\+(?=\s|$)/gu, 'plus')
    .replace(/[^\p{L}\p{N}]+/gu, '')

const COLORS =
  'black|white|silver|gold|golden|blue|red|green|pink|purple|violet|gray|grey|graphite|midnight|starlight|titanium|natural|desert|cream|glacier|burgundy|coral|yellow|orange|brown|beige|navy|mint|lavender|lilac|rose|bronze|copper|obsidian|charcoal|ivory|sand|olive|teal|onyx|matte|space|dark|light|deep|sky|night|true|pearl|latte|cobalt|turquoise|inox|bk|wh'
/** З цього слова починається опис варіанта, а не модель */
const STOP = new RegExp(
  `^(${COLORS}|gps|lte|cellular|dual|sim|esim|e-sim|with|for|and|by|case|band|aluminium|aluminum|stainless|kit|body|only|usb|type-c|bluetooth|bt|amoled|wi-fi|wifi|smart|android|google|tws|true|wireless|earbuds|headphones?|heat|inverter|ua|eu|\\d+([.,]\\d+)?(gb|tb|гб|тб|mm|мм|mah|w|wh|hz|kg|кг|l|л|мл|см|cm|вт|квт)|\\d+/\\d+(gb|tb|гб|тб)?|\\+)$`,
  'iu',
)
/** Пропускаємо, але модель на цьому не закінчується: «Galaxy A18 5G», «Beats by Dr. Dre Solo 4» */
const SKIP = /^([245]g|qled|oled|qd-oled|led|new|the|dr\.|dre|-|–)$/iu
/** «4,8» (об'єм чаші) — не модель, а «17» (Redmi 17) чи «2474» — модель */
const LOOKS_LIKE_MODEL = /[a-z]|(^|\s)\d{2,}(\s|$)/i
const MAX_WORDS = 4

/** Модель із назви товару без бренду: «iPhone 18 Pro», «WH-1000XM6»; null, якщо в назві її немає */
export function modelName(item: Pick<FeedItemDto, 'name' | 'brand'>): string | null {
  const text = item.name
    .replace(/\(.*?\)|\[.*?\]/g, ' | ')
    .replace(/\d+([.,]\d+)?\s?(''|"|″|”|дюйм\S*)/g, ' ')
    .replace(/(\d)\s+(gb|tb|гб|тб|mah|mm|мм|hz|л|мл|кг|вт|квт)(?!\p{L})/giu, '$1$2')
  const words = text.split(/\s+/).filter(Boolean)
  const brand = facetSlug(item.brand)
  // Бренд буває з кількох слів («Black & Decker», «Cooper & Hunter»): шукаємо, де закінчується його запис
  let start = -1
  for (let i = 0; i < words.length && start < 0; i++) {
    let joined = ''
    for (let j = i; j < Math.min(words.length, i + 4); j++) {
      joined += facetSlug(words[j] as string)
      if (joined === brand && brand) {
        start = j + 1
        break
      }
      if (!brand.startsWith(joined)) break
    }
  }
  // «iPhone 18 Pro, 1 TB, Silver» чи «OlymBuds3 HiFuture»: бренду немає або після нього моделі немає,
  // тоді модель починається з першого латинського слова, яке не бренд
  const afterBrand = start < 0 ? null : readModel(words.slice(start))
  if (afterBrand) return afterBrand
  const first = words.findIndex((w) => /^[a-z]/i.test(w) && !brand.startsWith(facetSlug(w)))
  return first < 0 || first === start ? null : readModel(words.slice(first).filter((w) => facetSlug(w) !== brand))
}

function readModel(words: string[]): string | null {
  const out: string[] = []
  for (const raw of words) {
    if (raw === '|') {
      if (out.length) break
      continue
    }
    const w = raw.replace(/^[,;:]+|[,;:]+$/g, '')
    if (SKIP.test(w)) {
      if (out.length && /^[-–]$/.test(w)) break
      continue
    }
    if (!w || STOP.test(w) || !/[a-z0-9]/i.test(w) || /\p{Script=Cyrillic}{2}/u.test(w)) {
      if (out.length) break
      continue
    }
    out.push(w)
    if (out.length === MAX_WORDS || /[,;]$/.test(raw)) break
  }
  const model = out.join(' ')
  return LOOKS_LIKE_MODEL.test(model) ? model : null
}

/** Ключ моделі разом із брендом: «apple.iphone18pro» */
export function modelKey(item: Pick<FeedItemDto, 'name' | 'brand'>): string | null {
  const m = modelName(item)
  const slug = m && facetSlug(m)
  return slug ? `${facetSlug(item.brand)}.${slug}` : null
}

export interface FacetSource extends Pick<FeedItemDto, 'name' | 'brand' | 'category' | 'bestPrice'> {
  /** Магазини, де товар у наявності */
  shops: readonly string[]
}

/** Чи проходить товар фільтри за брендом і моделлю */
export function matchesBrandModel(item: Pick<FeedItemDto, 'name' | 'brand'>, q: Pick<FeedQueryParams, 'brand' | 'model'>): boolean {
  if (q.brand?.length && !q.brand.includes(facetSlug(item.brand))) return false
  if (q.model?.length) {
    const key = modelKey(item)
    if (key === null || !q.model.includes(key)) return false
  }
  return true
}

/**
 * Що є сенс вибирати далі: категорії, магазини, бренди, моделі й межі цін. Кожен список рахується за всіма
 * фільтрами, крім власного (інакше після вибору одного бренду інші б зникли). Категорії й бренди не зважають
 * і на модель: з іншою категорією чи брендом вона скидається. items уже відфільтровані за знижкою й оцінкою;
 * categorySlugs — вибрана категорія з підкатегоріями, null — усі.
 */
export function computeFacets(all: readonly FacetSource[], q: Pick<FeedQueryParams, 'shop' | 'brand' | 'model' | 'minPrice' | 'maxPrice'>, categorySlugs: ReadonlySet<string> | null): FeedFacets {
  const inCategory = (i: FacetSource) => categorySlugs === null || categorySlugs.has(i.category.slug)
  const inShop = (i: FacetSource) => q.shop === undefined || q.shop.some((s) => i.shops.includes(s))
  const inPrice = (i: FacetSource) => (q.minPrice === undefined || i.bestPrice >= q.minPrice) && (q.maxPrice === undefined || i.bestPrice <= q.maxPrice)
  const items = all.filter((i) => inCategory(i) && inShop(i))
  const priced = items.filter(inPrice)

  const categories: Record<string, number> = {}
  const shops: Record<string, number> = {}
  for (const i of all) {
    if (!inPrice(i) || !matchesBrandModel(i, { brand: q.brand })) continue
    if (inShop(i)) categories[i.category.slug] = (categories[i.category.slug] ?? 0) + 1
    if (inCategory(i) && matchesBrandModel(i, { model: q.model })) for (const s of new Set(i.shops)) shops[s] = (shops[s] ?? 0) + 1
  }

  interface Group {
    spellings: Map<string, number>
    brand: string
    count: number
    hit: number
  }
  const brands = new Map<string, Group>()
  const models = new Map<string, Group>()
  const add = (to: Map<string, Group>, key: string, label: string, item: FacetSource) => {
    const g = to.get(key) ?? { spellings: new Map<string, number>(), brand: item.brand, count: 0, hit: 0 }
    g.count++
    g.hit = Math.max(g.hit, hitWeight(item))
    g.spellings.set(label, (g.spellings.get(label) ?? 0) + 1)
    to.set(key, g)
  }
  for (const i of priced) {
    const slug = facetSlug(i.brand)
    if (!slug) continue
    add(brands, slug, i.brand, i)
    if (q.brand?.length && !q.brand.includes(slug)) continue
    const key = modelKey(i)
    if (key) add(models, key, modelName(i) as string, i)
  }
  // Найчастіше написання, за рівності — перше за абеткою, щоб сервер і сайт без сервера давали те саме
  const label = (g: Group) => [...g.spellings].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0]?.[0] ?? ''
  const list = (from: Map<string, Group>) =>
    [...from]
      .sort(([ka, a], [kb, b]) => b.count - a.count || b.hit - a.hit || (ka < kb ? -1 : 1))
      .map(([key, g]) => ({ key, label: label(g), count: g.count, brand: g.brand }))

  const prices = items.filter((i) => matchesBrandModel(i, q)).map((i) => i.bestPrice)
  return {
    categories,
    shops,
    brands: list(brands).map(({ key, label, count }) => ({ key, label, count })),
    models: list(models),
    priceRange: prices.length ? { min: Math.min(...prices), max: Math.max(...prices) } : null,
  }
}
