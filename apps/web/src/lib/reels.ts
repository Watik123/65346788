import { formatPrice, type CategoryNodeDto, type FeedItemDto } from '@znyzhky/shared'

/**
 * Стрічка «Для вас»: справжні знижки по одній на весь екран, як відео в TikTok.
 *
 * Як складається порядок (картка за карткою):
 *  1. Якість знижки без урахування глядача: відсотки й гривні економії, свіже падіння ціни,
 *     скільки магазинів продає товар, наскільки категорія цікава для «просто погортати».
 *  2. Смак глядача. Кожен товар описано ознаками: категорія та її розділ, бренд, цінова смуга,
 *     дешевий чи дорогий він серед своєї категорії, розмір знижки, магазин, популярність, характерні
 *     слова назви (Galaxy, AirPods, Roborock…). Кожна дія глядача — доказ «за» чи «проти» всіх ознак
 *     товару: затримався, відкрив, «Цікаво» — за; проскролив одразу, «Не цікаво» — проти. «Не цікаво»
 *     з поясненням («задорого», «не цей бренд»…) б'є лише по названій ознаці.
 *     Докази старіють (за 3 тижні важать удвічі менше), а впевненість залежить від їхньої кількості:
 *     один лайк бренду — слабкий доказ, десять — сильний. Про що мало відомо, те стрічка час від часу
 *     перевіряє сама (вибірка Томпсона: оцінка ознаки береться з урахуванням її невизначеності).
 *  3. Схоже на щойно вподобане: що більше спільних ознак із товарами, на яких глядач затримався в цьому
 *     перегляді, то вище.
 *  4. Різноманіття: категорія не повторюється на трьох картках поспіль, варіанти однієї моделі й той
 *     самий код моделі не йдуть разом, бренд і категорія, яких щойно було багато, відходять далі.
 *  5. Новизна: побачене в минулі візити йде в кінець черги; кожна п'ята картка розвідувальна.
 * Усе це зберігається лише в браузері глядача.
 */

/** Наскільки категорія цікава для «просто погортати», від −1 до 1; решта категорій нейтральні */
const CATEGORY_APPEAL: Record<string, number> = {
  smartfony: 1,
  navushnyky: 0.8,
  'smart-hodynnyky': 0.8,
  planshety: 0.7,
  televizory: 0.7,
  'ihrovi-konsoli': 0.9,
  'portatyvna-akustyka': 0.6,
  monitory: 0.4,
  fotoaparaty: 0.5,
  'roboty-pylososy': 0.5,
  kavovarky: 0.4,
  aerohryli: 0.4,
  'zaryadni-stantsii': 0.3,
  saundbary: 0.3,
  powerbanky: 0.2,
  feny: 0.1,
  vytyazhky: -0.6,
  'varylni-poverkhni': -0.5,
  dukhovky: -0.4,
  boilery: -0.6,
  prasky: -0.4,
  'posudomyini-mashyny': -0.3,
  'pralni-mashyny': -0.2,
  'mikrokhvylovi-pechi': -0.3,
  routery: -0.2,
  plyty: -0.4,
  'morozylni-kamery': -0.4,
  'sushylni-mashyny': -0.2,
}

// ───────────────────────── Ознаки товару ─────────────────────────

/** Вид ознаки: від нього залежить, наскільки вона важить у смаку глядача */
export type FeatureKind = 'cat' | 'grp' | 'brand' | 'price' | 'tier' | 'disc' | 'shop' | 'pop' | 'word'

const KIND_WEIGHT: Record<FeatureKind, number> = { cat: 1, grp: 0.35, brand: 0.6, price: 0.45, tier: 0.3, disc: 0.2, shop: 0.2, pop: 0.15, word: 0.25 }

/** Цінові смуги, ₴ */
export const PRICE_BANDS = [500, 1500, 4000, 10_000, 25_000, 60_000] as const

export function priceBand(price: number): number {
  const i = PRICE_BANDS.findIndex((b) => price < b)
  return i === -1 ? PRICE_BANDS.length : i
}

/** Нижня межа цінової смуги, ₴ */
export const bandFloor = (band: number): number => (band <= 0 ? 0 : (PRICE_BANDS[Math.min(band, PRICE_BANDS.length) - 1] as number))

export function priceBandLabel(band: number): string {
  if (band === 0) return `до ${formatPrice(PRICE_BANDS[0])}`
  if (band >= PRICE_BANDS.length) return `від ${formatPrice(PRICE_BANDS[PRICE_BANDS.length - 1] as number)}`
  return `${formatPrice(PRICE_BANDS[band - 1] as number).replace(' ₴', '')}–${formatPrice(PRICE_BANDS[band] as number)}`
}

const TIER_LABEL = { budget: 'бюджетні в своїй категорії', mid: 'середні за ціною в своїй категорії', premium: 'дорожчі в своїй категорії' }
const DISC_BANDS = [20, 30, 40] as const
const discBand = (pct: number) => DISC_BANDS.filter((b) => pct >= b).length
const DISC_LABEL = ['знижки до 20%', 'знижки 20–30%', 'знижки 30–40%', 'знижки від 40%']
const popBand = (shops: number) => (shops <= 1 ? 1 : shops <= 3 ? 2 : 3)
const POP_LABEL = ['', 'товари одного магазину', 'товари 2–3 магазинів', 'товари багатьох магазинів']

const brandKey = (brand: string) => brand.trim().toLowerCase()
export const kindOf = (feature: string) => feature.slice(0, feature.indexOf(':')) as FeatureKind

export interface ReelsIndex {
  /** Ознаки кожного товару пулу */
  features: Map<number, string[]>
  /** Людська назва ознаки для панелі налаштувань */
  labels: Map<string, string>
}

const WORD_RE = /[\p{L}][\p{L}+]{2,}/gu
const COLOR_WORDS = /^(black|white|silver|gold|blue|red|green|pink|purple|gray|grey|graphite|midnight|starlight|titanium|natural|desert|cream|чорн\S*|біл\S*|сір\S*|срібл\S*|золот\S*|син\S*|червон\S*|зелен\S*|рожев\S*|фіолет\S*|блакит\S*|бежев\S*|графіт\S*)$/u

/** Слова назви без бренду й кольорів, малими літерами */
function nameWords(item: Pick<FeedItemDto, 'name' | 'brand'>): string[] {
  const brand = brandKey(item.brand)
  const out = new Set<string>()
  for (const m of item.name.toLowerCase().replace(/\(.*?\)/g, ' ').matchAll(WORD_RE)) {
    const w = m[0]
    if (w !== brand && !COLOR_WORDS.test(w) && !/\d/.test(w)) out.add(w)
  }
  return [...out]
}

/**
 * Ознаки всіх товарів пулу. Цінові «ярус» (дешевий чи дорогий серед своєї категорії) і характерні слова
 * залежать від усього пулу, тож рахуються разом: слово, що є майже в кожній назві категорії («смартфон»),
 * нічого не каже, а слово з однієї назви не допоможе знайти схоже.
 */
export function buildReelsIndex(pool: readonly FeedItemDto[], categories: readonly CategoryNodeDto[] = []): ReelsIndex {
  const parent = new Map<string, { slug: string; name: string }>()
  const walk = (nodes: readonly CategoryNodeDto[], root: { slug: string; name: string } | null) => {
    for (const n of nodes) {
      const r = root ?? { slug: n.slug, name: n.name }
      if (root) parent.set(n.slug, r)
      walk(n.children, r)
    }
  }
  walk(categories, null)

  const byCat = new Map<string, number[]>()
  for (const i of pool) byCat.set(i.category.slug, [...(byCat.get(i.category.slug) ?? []), i.bestPrice])
  for (const prices of byCat.values()) prices.sort((a, b) => a - b)
  const tierOf = (i: FeedItemDto): keyof typeof TIER_LABEL | null => {
    const prices = byCat.get(i.category.slug) ?? []
    if (prices.length < 6) return null
    const rank = prices.findIndex((p) => p >= i.bestPrice) / prices.length
    return rank < 0.33 ? 'budget' : rank < 0.67 ? 'mid' : 'premium'
  }

  const words = new Map<number, string[]>()
  const df = new Map<string, number>()
  const catDf = new Map<string, number>()
  const catSize = new Map<string, number>()
  for (const i of pool) {
    const w = nameWords(i)
    words.set(i.id, w)
    catSize.set(i.category.slug, (catSize.get(i.category.slug) ?? 0) + 1)
    for (const x of w) {
      df.set(x, (df.get(x) ?? 0) + 1)
      catDf.set(`${i.category.slug}|${x}`, (catDf.get(`${i.category.slug}|${x}`) ?? 0) + 1)
    }
  }
  const maxDf = Math.max(3, pool.length * 0.03)
  // Назва виду товару («праска», «гарнітура») є майже в кожній назві своєї категорії: це не модель
  const isTypeWord = (cat: string, w: string) => (catDf.get(`${cat}|${w}`) ?? 0) >= Math.max(2, (catSize.get(cat) ?? 0) * 0.3)

  const features = new Map<number, string[]>()
  const labels = new Map<string, string>()
  for (const i of pool) {
    const f: string[] = []
    const add = (key: string, label: string | null) => {
      f.push(key)
      if (label) labels.set(key, label)
    }
    add(`cat:${i.category.slug}`, i.category.name)
    const p = parent.get(i.category.slug)
    if (p) add(`grp:${p.slug}`, p.name)
    if (i.brand) add(`brand:${brandKey(i.brand)}`, i.brand)
    const band = priceBand(i.bestPrice)
    add(`price:${band}`, priceBandLabel(band))
    const tier = tierOf(i)
    if (tier) add(`tier:${tier}`, TIER_LABEL[tier])
    const d = discBand(i.discountPercent)
    add(`disc:${d}`, DISC_LABEL[d] as string)
    if (i.bestShop.slug) add(`shop:${i.bestShop.slug}`, i.bestShop.name)
    const pop = popBand(i.shopsCount)
    add(`pop:${pop}`, POP_LABEL[pop] as string)
    const informative = (words.get(i.id) ?? []).filter((w) => (df.get(w) ?? 0) >= 2 && (df.get(w) ?? 0) <= maxDf && !isTypeWord(i.category.slug, w))
    informative.sort((a, b) => (df.get(a) ?? 0) - (df.get(b) ?? 0))
    for (const w of informative.slice(0, 3)) add(`word:${w}`, w)
    features.set(i.id, f)
  }
  return { features, labels }
}

// ───────────────────────── Профіль глядача ─────────────────────────

/** Докази щодо ознаки: [за, проти, доба останнього оновлення] */
export type Evidence = [number, number, number]

export interface ReelsProfile {
  v: 2
  ev: Record<string, Evidence>
  /** Назви ознак, щоб показати їх у налаштуваннях навіть без пулу */
  labels: Record<string, string>
  /** Коли товар востаннє показувався: id → номер доби */
  seen: Record<string, number>
  /** Позначені «Цікаво» (у порядку додавання) та «Не цікаво» */
  liked: number[]
  hidden: number[]
  /** Уже бачив підказку «гортайте» */
  hinted?: boolean
  /** Найвища ціна, яку глядач хоче бачити (сам обрав); null чи немає — будь-яка */
  maxPrice?: number | null
  /** Уже бачив знайомство (ціна й категорії) при першому відкритті */
  onboarded?: boolean
}

/** Межі ціни на вибір: «до 1 000 ₴» і так далі */
export const BUDGET_PRESETS = [1000, 3000, 5000, 10_000, 25_000, 50_000] as const

/** Найбільша з меж, нижча за ціну товару: «задорого» для товару за 18 000 ₴ — це «до 10 000 ₴» */
export function budgetBelow(price: number): number | null {
  const below = BUDGET_PRESETS.filter((b) => b < price)
  return below.length ? (below[below.length - 1] as number) : null
}

/** Чи вкладається товар у межу ціни глядача */
export const withinBudget = (item: Pick<FeedItemDto, 'bestPrice'>, p: Pick<ReelsProfile, 'maxPrice'>) => !p.maxPrice || item.bestPrice <= p.maxPrice

export const emptyProfile = (): ReelsProfile => ({ v: 2, ev: {}, labels: {}, seen: {}, liked: [], hidden: [] })

const STORAGE_KEY = 'znyzhky.reels.v1'
const SEEN_DAYS = 14
const MAX_SEEN = 3000
/** За стільки діб доказ важить удвічі менше */
const HALF_LIFE_DAYS = 21

interface ProfileV1 {
  v: 1
  cat: Record<string, number>
  brand: Record<string, number>
  seen: Record<string, number>
  liked: number[]
  hidden: number[]
  hinted?: boolean
}

/** Профіль першої версії (лише інтерес до категорій і брендів) переводиться в докази */
function migrate(p: ProfileV1, today: number): ReelsProfile {
  const ev: Record<string, Evidence> = {}
  for (const [kind, map] of [['cat', p.cat], ['brand', p.brand]] as const)
    for (const [k, a] of Object.entries(map ?? {})) ev[`${kind}:${k}`] = [Math.max(0, a) * 2, Math.max(0, -a) * 2, today]
  return { ...emptyProfile(), ev, seen: p.seen ?? {}, liked: p.liked ?? [], hidden: p.hidden ?? [], hinted: p.hinted }
}

export function loadProfile(today = dayNumber()): ReelsProfile {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return emptyProfile()
    const p = JSON.parse(raw) as ReelsProfile | ProfileV1
    if (p?.v === 2) return { ...emptyProfile(), ...p }
    if (p?.v === 1) return migrate(p, today)
    return emptyProfile()
  } catch {
    return emptyProfile()
  }
}

export function saveProfile(p: ReelsProfile, today = dayNumber()): void {
  // Старі перегляди й майже забуті докази прибираємо, щоб сховище не росло
  const seen = Object.entries(p.seen).filter(([, d]) => today - d <= SEEN_DAYS)
  seen.sort((a, b) => b[1] - a[1])
  const ev = Object.fromEntries(Object.entries(p.ev).filter(([, e]) => decayed(e, today).some((x, i) => i < 2 && x >= 0.05)))
  const labels = Object.fromEntries(Object.entries(p.labels).filter(([k]) => k in ev))
  const compact: ReelsProfile = { ...p, ev, labels, seen: Object.fromEntries(seen.slice(0, MAX_SEEN)), liked: p.liked.slice(-500), hidden: p.hidden.slice(-1000) }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(compact))
  } catch {
    // Приватне вікно чи заборонене сховище: стрічка працює, просто не запам'ятовує
  }
}

export const dayNumber = (now = Date.now()) => Math.floor(now / 86_400_000)

function decayed([pos, neg, day]: Evidence, today: number): Evidence {
  const k = Math.pow(0.5, Math.max(0, today - day) / HALF_LIFE_DAYS)
  return [pos * k, neg * k, today]
}

/** Середня оцінка ознаки від −1 (не подобається) до 1, обережна при малій кількості доказів */
export function affinity(e: Evidence | undefined, today: number): number {
  if (!e) return 0
  const [pos, neg] = decayed(e, today)
  return (pos - neg) / (pos + neg + 2)
}

/** Що глядач зробив з карткою */
export type ReelSignal = 'flick' | 'quick_skip' | 'dwell' | 'long_dwell' | 'like' | 'unlike' | 'not_interested' | 'open'

/** Чому «Не цікаво»; null — без пояснення */
export type NotInterestedReason = 'category' | 'brand' | 'price' | 'shop' | 'item' | null

/** Скільки доказу «за» (додатне) чи «проти» (від'ємне) дає дія, для кожної ознаки товару */
const SIGNAL_EVIDENCE: Record<Exclude<ReelSignal, 'not_interested'>, number> = {
  // Перегорнув, не встигнувши роздивитись: картка явно не зачепила
  flick: -0.6,
  quick_skip: -0.35,
  dwell: 0.4,
  long_dwell: 0.9,
  open: 1.5,
  like: 2,
  unlike: -2,
}

function addEvidence(ev: Record<string, Evidence>, feature: string, amount: number, today: number) {
  const [pos, neg] = decayed(ev[feature] ?? [0, 0, today], today)
  // «Скасувати» прибирає власний доказ, а не додає протилежний
  ev[feature] = amount >= 0 ? [pos + amount, neg, today] : [pos, neg - amount, today]
}

/** Новий профіль з урахуванням дії глядача (старий не змінюється) */
export function applySignal(p: ReelsProfile, item: FeedItemDto, signal: ReelSignal, index: ReelsIndex, today = dayNumber(), reason: NotInterestedReason = null): ReelsProfile {
  const ev = { ...p.ev }
  const labels = { ...p.labels }
  const features = index.features.get(item.id) ?? []
  for (const f of features) {
    const label = index.labels.get(f)
    if (label) labels[f] = label
  }
  const next: ReelsProfile = { ...p, ev, labels }

  if (signal === 'not_interested') {
    next.hidden = [...p.hidden.filter((id) => id !== item.id), item.id]
    const named = (kind: FeatureKind) => features.filter((f) => kindOf(f) === kind)
    switch (reason) {
      case 'category':
        for (const f of named('cat')) addEvidence(ev, f, -5, today)
        for (const f of named('grp')) addEvidence(ev, f, -1, today)
        break
      case 'brand':
        for (const f of named('brand')) addEvidence(ev, f, -5, today)
        break
      case 'shop':
        for (const f of named('shop')) addEvidence(ev, f, -5, today)
        break
      case 'price': {
        // Задорого: глядач отримує явну межу ціни, яку бачить угорі стрічки й може змінити
        const limit = budgetBelow(item.bestPrice)
        if (limit !== null) next.maxPrice = p.maxPrice ? Math.min(p.maxPrice, limit) : limit
        break
      }
      case 'item':
        // Саме цей товар (вже має, не ця модель): трохи менше схожих моделей
        for (const f of named('word')) addEvidence(ev, f, -1, today)
        break
      default:
        for (const f of features) addEvidence(ev, f, kindOf(f) === 'cat' ? -1.5 : -1, today)
    }
    return next
  }

  if (signal === 'like') next.liked = [...p.liked.filter((id) => id !== item.id), item.id]
  if (signal === 'unlike') next.liked = p.liked.filter((id) => id !== item.id)
  const amount = SIGNAL_EVIDENCE[signal]
  for (const f of features) {
    if (signal === 'unlike') {
      // Скасований лайк: прибираємо доданий ним доказ «за»
      const [pos, neg] = decayed(ev[f] ?? [0, 0, today], today)
      ev[f] = [Math.max(0, pos + amount), neg, today]
    } else addEvidence(ev, f, amount, today)
  }
  // Сусідні цінові смуги теж трохи: хто дивиться товари за 10–25 тисяч, тому цікаві й за 8
  const band = priceBand(item.bestPrice)
  if (signal !== 'unlike')
    for (const b of [band - 1, band + 1])
      if (b >= 0 && b <= PRICE_BANDS.length) {
        addEvidence(ev, `price:${b}`, amount / 2, today)
        labels[`price:${b}`] = priceBandLabel(b)
      }
  return next
}

/** Глядач сам додав чи прибрав інтерес (панель налаштувань) */
export function setInterest(p: ReelsProfile, feature: string, label: string, on: boolean, today = dayNumber()): ReelsProfile {
  const ev = { ...p.ev }
  if (on) ev[feature] = [6, 0, today]
  else delete ev[feature]
  return { ...p, ev, labels: { ...p.labels, [feature]: label } }
}

/** Забути все, що стрічка дізналась про ознаку; «price:3+» — про смугу 3 і всі дорожчі */
export function forgetFeature(p: ReelsProfile, feature: string): ReelsProfile {
  const ev = { ...p.ev }
  const from = /^price:(\d+)\+$/.exec(feature)
  if (from) for (let b = Number(from[1]); b <= PRICE_BANDS.length; b++) delete ev[`price:${b}`]
  else delete ev[feature]
  return { ...p, ev }
}

export interface Interest {
  feature: string
  kind: FeatureKind
  label: string
  /** від −1 до 1 */
  score: number
}

/** Ознаки, які видно в налаштуваннях: у вподобаннях лише ті, що глядач сам упізнає */
const VISIBLE_KINDS: FeatureKind[] = ['cat', 'brand', 'price', 'tier', 'shop', 'grp']
const LIKE_KINDS: FeatureKind[] = ['cat', 'brand', 'price', 'tier']

/** Що стрічка знає про глядача: помітні вподобання й те, чого показуємо менше */
export function interests(p: ReelsProfile, today = dayNumber()): { likes: Interest[]; dislikes: Interest[] } {
  const all: Interest[] = []
  for (const [feature, e] of Object.entries(p.ev)) {
    const kind = kindOf(feature)
    if (!VISIBLE_KINDS.includes(kind)) continue
    const [pos, neg] = decayed(e, today)
    if (pos + neg < 1.2) continue
    const score = affinity(e, today)
    all.push({ feature, kind, label: p.labels[feature] ?? feature.slice(feature.indexOf(':') + 1), score })
  }
  // Кілька відкинутих смуг аж до найдорожчої — це одне «задорого»: показуємо однією позначкою
  let dislikes = all.filter((i) => i.score <= -0.25)
  const badBands = new Set(dislikes.filter((i) => i.kind === 'price').map((i) => Number(i.feature.slice(6))))
  let from = PRICE_BANDS.length + 1
  while (badBands.has(from - 1)) from--
  if (from <= PRICE_BANDS.length && PRICE_BANDS.length - from >= 1) {
    const merged = dislikes.filter((i) => i.kind === 'price' && Number(i.feature.slice(6)) >= from)
    dislikes = dislikes.filter((i) => !merged.includes(i))
    dislikes.push({ feature: `price:${from}+`, kind: 'price', label: `від ${formatPrice(bandFloor(from))}`, score: Math.min(...merged.map((i) => i.score)) })
  }
  return {
    likes: all.filter((i) => i.score >= 0.25 && LIKE_KINDS.includes(i.kind)).sort((a, b) => b.score - a.score).slice(0, 15),
    dislikes: dislikes.sort((a, b) => a.score - b.score),
  }
}

/** Як довго глядач дивився на картку → сигнал (або нічого, якщо час нейтральний) */
export function dwellSignal(ms: number): ReelSignal | null {
  if (ms < 600) return 'flick'
  if (ms < 1200) return 'quick_skip'
  if (ms >= 9000) return 'long_dwell'
  if (ms >= 3500) return 'dwell'
  return null
}

// ───────────────────────── Якість і схожість ─────────────────────────

/**
 * «Сімейство» товару: та сама модель у різних кольорах чи з різною пам'яттю.
 * Бренд і два наступні значущі слова назви, без пам'яті, кольорів і дужок.
 */
export function familyKey(item: Pick<FeedItemDto, 'name' | 'brand'>): string {
  const brand = brandKey(item.brand)
  const words = item.name
    .toLowerCase()
    .replace(/\(.*?\)|\[.*?\]|\{.*?\}/g, ' ')
    .replace(/\b\d+\s?(gb|tb|гб|тб)\b/giu, ' ')
    .replace(/\b\d+\/\d+\b/g, ' ')
    .replace(/[^\p{L}\p{N}+]+/gu, ' ')
    .trim()
    .split(' ')
    .filter((w) => w && !COLOR_WORDS.test(w))
  const at = brand ? words.indexOf(brand.split(' ')[0] as string) : -1
  const rest = at >= 0 ? words.slice(at + 1) : words.slice(1)
  return `${brand}|${rest.slice(0, 2).join(' ')}`
}

/**
 * Коди моделі з назви (EAF7B, QE75QN900FUXUA, SM-F976…): той самий товар буває в стрічці двічі під
 * різними назвами, якщо зіставлення магазинів його не об'єднало. Лише слова з літерами й цифрами від 4 знаків.
 */
export function modelCodes(name: string): string[] {
  const out = new Set<string>()
  for (const w of name.toUpperCase().split(/[^\p{L}\p{N}/-]+/u)) {
    if (w.includes('/')) continue
    const code = w.replace(/-/g, '')
    if (code.length >= 4 && /\p{Lu}/u.test(code) && /\d/.test(code) && !/^\d+(GB|TB|MAH|W|MM|HZ)$/.test(code)) out.add(code)
  }
  return [...out]
}

/** Ціна впала за останні кілька днів (за графіком найкращої ціни) */
export function isFreshDrop(sparkline: readonly number[], days = 3): boolean {
  if (sparkline.length < days + 1) return false
  const last = sparkline[sparkline.length - 1] as number
  const before = sparkline[sparkline.length - 1 - days] as number
  return last < before
}

/** Найнижча ціна за весь графік (30 днів) */
export function isLowest(item: Pick<FeedItemDto, 'bestPrice' | 'sparkline'>): boolean {
  return item.sparkline.length >= 14 && item.sparkline.every((p) => item.bestPrice <= p)
}

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x))

/** Якість знижки без урахування глядача, приблизно від 0 до 1 */
export function baseQuality(item: FeedItemDto): number {
  const pct = clamp(item.discountPercent, 0, 50) / 50
  const money = clamp(Math.log10(Math.max(item.discountAmount, 1)) / 4.5, 0, 1)
  const shops = Math.min(item.shopsCount, 6) / 6
  const reviews = clamp(Math.log10(1 + item.reviewCount) / 3, 0, 1)
  const appeal = CATEGORY_APPEAL[item.category.slug] ?? 0
  return 0.38 * pct + 0.24 * money + 0.12 * shops + 0.06 * reviews + 0.12 * appeal + (isFreshDrop(item.sparkline) ? 0.08 : 0)
}

interface ItemKeys {
  family: string
  codes: string[]
  quality: number
}

const keysCache = new WeakMap<FeedItemDto, ItemKeys>()
function keysOf(item: FeedItemDto): ItemKeys {
  let k = keysCache.get(item)
  if (!k) {
    k = { family: familyKey(item), codes: modelCodes(item.name), quality: baseQuality(item) }
    keysCache.set(item, k)
  }
  return k
}

// ───────────────────────── Вибір наступних карток ─────────────────────────

export interface PickContext {
  profile: ReelsProfile
  index: ReelsIndex
  /** Що вже показано в цьому перегляді, від старих до нових */
  shown: readonly FeedItemDto[]
  /** На чому глядач затримався чи що вподобав у цьому перегляді, від старих до нових */
  engaged?: readonly FeedItemDto[]
  today: number
  random: () => number
}

/** Скільки останніх карток не можуть бути з тієї самої категорії */
const CATEGORY_GAP = 3
/** Скільки останніх карток не можуть бути тією самою моделлю */
const FAMILY_GAP = 40
/** Кожна котра картка розвідувальна */
const EXPLORE_EVERY = 5
/** Наскільки смак глядача важить порівняно з якістю знижки */
const TASTE_WEIGHT = 0.3
/** Наскільки невизначеність ознаки розхитує її оцінку (розвідка) */
const UNCERTAINTY = 0.7

/** Нормальний розподіл із рівномірного (Бокс — Мюллер) */
function gauss(random: () => number): number {
  const u = Math.max(random(), 1e-9)
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * random())
}

/**
 * Оцінка ознаки для цієї порції карток: середнє з урахуванням невизначеності (вибірка Томпсона).
 * Про що доказів мало, те інколи оцінюється вище, ніж є, і стрічка це перевіряє.
 */
function sampleAffinity(e: Evidence | undefined, today: number, random: () => number): number {
  const [pos, neg] = e ? decayed(e, today) : [0, 0]
  const a = pos + 1
  const b = neg + 1
  const sd = Math.sqrt((a * b) / ((a + b) ** 2 * (a + b + 1))) * 2
  return clamp((pos - neg) / (pos + neg + 2) + gauss(random) * sd * UNCERTAINTY, -1, 1)
}

/** Ознака, яку глядач явно відкинув («не ця категорія», «не цей бренд», «не цей магазин») */
function rejected(e: Evidence | undefined, today: number): boolean {
  if (!e) return false
  const [pos, neg] = decayed(e, today)
  return neg >= 3.5 && (pos - neg) / (pos + neg + 2) <= -0.55
}

const HARD_KINDS = new Set<FeatureKind>(['cat', 'brand', 'shop'])

/** Наступні count карток стрічки з пулу знижок */
export function pickNext(pool: readonly FeedItemDto[], ctx: PickContext, count: number): FeedItemDto[] {
  const hidden = new Set(ctx.profile.hidden)
  const used = new Set(ctx.shown.map((i) => i.id))
  const shown = [...ctx.shown]
  const out: FeedItemDto[] = []
  const featuresOf = (i: FeedItemDto) => ctx.index.features.get(i.id) ?? []

  // Оцінки ознак на цю порцію: одна вибірка на ознаку, щоб порядок у порції був послідовним
  const sampled = new Map<string, number>()
  const taste = (f: string) => {
    let s = sampled.get(f)
    if (s === undefined) {
      s = sampleAffinity(ctx.profile.ev[f], ctx.today, ctx.random)
      sampled.set(f, s)
    }
    return s
  }
  const blocked = new Set(Object.entries(ctx.profile.ev).filter(([f, e]) => HARD_KINDS.has(kindOf(f)) && rejected(e, ctx.today)).map(([f]) => f))

  // Ознаки того, що глядач щойно вподобав: схоже піднімається вище
  const recentEngaged = (ctx.engaged ?? []).slice(-6).map((i) => new Set(featuresOf(i)))
  const similarity = (fs: string[]) => {
    let best = 0
    const total = fs.reduce((s, f) => s + KIND_WEIGHT[kindOf(f)], 0) || 1
    for (const e of recentEngaged) {
      let shared = 0
      for (const f of fs) if (e.has(f)) shared += KIND_WEIGHT[kindOf(f)]
      best = Math.max(best, shared / total)
    }
    return best
  }

  for (let n = 0; n < count; n++) {
    const recentCats = new Map<string, number>()
    for (const i of shown.slice(-12)) recentCats.set(i.category.slug, (recentCats.get(i.category.slug) ?? 0) + 1)
    const lastCats = new Set(shown.slice(-(CATEGORY_GAP - 1)).map((i) => i.category.slug))
    const recentBrands = shown.slice(-4).map((i) => brandKey(i.brand))
    const brandTotals = new Map<string, number>()
    for (const i of shown) brandTotals.set(brandKey(i.brand), (brandTotals.get(brandKey(i.brand)) ?? 0) + 1)
    const families = new Set(shown.slice(-FAMILY_GAP).flatMap((i) => [keysOf(i).family, ...keysOf(i).codes]))
    const catTotals = new Map<string, number>()
    for (const i of shown) catTotals.set(i.category.slug, (catTotals.get(i.category.slug) ?? 0) + 1)
    const explore = (shown.length + 1) % EXPLORE_EVERY === 0

    let best: FeedItemDto | null = null
    let bestScore = -Infinity
    for (const item of pool) {
      if (used.has(item.id) || hidden.has(item.id) || !withinBudget(item, ctx.profile)) continue
      const cat = item.category.slug
      if (lastCats.has(cat)) continue
      const keys = keysOf(item)
      if (families.has(keys.family) || keys.codes.some((c) => families.has(c))) continue
      const fs = featuresOf(item)
      if (fs.some((f) => blocked.has(f))) continue

      let s = keys.quality
      let personal = 0
      for (const f of fs) personal += KIND_WEIGHT[kindOf(f)] * taste(f)
      const catEvidence = ctx.profile.ev[`cat:${cat}`]
      if (explore) {
        // Розвідка: смак важить менше, а категорії, про які ще мало відомо, вище
        s += personal * TASTE_WEIGHT * 0.3 + ctx.random() * 0.3
        if (!catEvidence || catEvidence[0] + catEvidence[1] < 1) s += 0.2
      } else {
        s += personal * TASTE_WEIGHT + similarity(fs) * 0.18 + ctx.random() * 0.08
      }
      // Категорія вже траплялась останнім часом або забирає забагато стрічки (улюблена може більше)
      const catAff = affinity(catEvidence, ctx.today)
      s -= 0.16 * (recentCats.get(cat) ?? 0)
      if (shown.length >= 8 && (catTotals.get(cat) ?? 0) / shown.length > 0.12 + Math.max(0, catAff) * 0.12) s -= 0.3
      const brand = brandKey(item.brand)
      if (recentBrands.at(-1) === brand) s -= 0.25
      else if (recentBrands.includes(brand)) s -= 0.08
      // Навіть улюблений бренд не займає більше п'ятої частини стрічки
      if (shown.length >= 8 && (brandTotals.get(brand) ?? 0) / shown.length > 0.2) s -= 0.25
      // «Задорого»: смуга, від якої глядач явно відмовився, майже зникає (але не зовсім: раптом там −60%)
      if (rejected(ctx.profile.ev[`price:${priceBand(item.bestPrice)}`], ctx.today)) s -= 0.45
      // Бачене в минулі візити йде далі в чергу
      const seenDay = ctx.profile.seen[String(item.id)]
      if (seenDay !== undefined && seenDay < ctx.today) s -= 0.45

      if (s > bestScore) {
        best = item
        bestScore = s
      }
    }
    // Обмеження різноманіття вичерпали пул: беремо будь-яку непоказану знижку, крім відкинутого
    best ??= pool.find((i) => !used.has(i.id) && !hidden.has(i.id) && withinBudget(i, ctx.profile) && !featuresOf(i).some((f) => blocked.has(f))) ?? null
    if (!best) break
    used.add(best.id)
    shown.push(best)
    out.push(best)
  }
  return out
}

/** Детермінований генератор випадкових чисел для тестів і стабільного порядку в межах візиту */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296
  }
}
