import type { FeedItemDto } from './api'

/**
 * «Спершу цікаві»: порядок головної стрічки. Велика знижка на чайник чи витяжку мало кого цікавить,
 * а iPhone, консоль чи хороші навушники зі знижкою хочеться побачити першими. Тож товар оцінюється
 * двічі й обидві оцінки множаться:
 *  - бажаність: наскільки категорія цікава для «просто погортати», чи це модель, яку всі знають і хочуть
 *    (iPhone, PlayStation, AirPods, Galaxy S…), скільки магазинів її продають і скільки в неї відгуків,
 *    чи це відомий бренд, а не безіменний товар;
 *  - вигідність: відсоток і гривні знижки, найнижча ціна за місяць чи свіже падіння ціни.
 * Бажаність важить більше: iPhone −15% вище, ніж праска −50%. Потім список розбавляється: варіанти
 * однієї моделі (кольори, пам'ять) не стоять підряд, а та сама категорія не йде трьома картками поспіль.
 */

/** Наскільки категорія цікава для «просто погортати», від −1 до 1; невідомі категорії нейтральні */
export const CATEGORY_APPEAL: Readonly<Record<string, number>> = {
  smartfony: 1,
  'ihrovi-konsoli': 1,
  navushnyky: 0.8,
  'smart-hodynnyky': 0.75,
  planshety: 0.75,
  noutbuky: 0.8,
  televizory: 0.7,
  'portatyvna-akustyka': 0.55,
  fotoaparaty: 0.5,
  monitory: 0.45,
  saundbary: 0.3,
  'zaryadni-stantsii': 0.25,
  kavovarky: 0.25,
  powerbanky: 0.2,
  aerohryli: 0.2,
  'roboty-pylososy': 0.1,
  feny: 0,
  elektrobrytvy: 0,
  'zubni-shchitky': -0.1,
  pylososy: -0.1,
  heneratory: -0.1,
  routery: -0.2,
  kondytsionery: -0.2,
  hryli: -0.3,
  kholodylnyky: -0.3,
  'pralni-mashyny': -0.3,
  ochyshchuvachi: -0.3,
  blendery: -0.4,
  vidparyuvachi: -0.4,
  'kukhonni-kombainy': -0.4,
  'mikrokhvylovi-pechi': -0.4,
  sokovyzhymalky: -0.4,
  zvolozhuvachi: -0.4,
  ventyliatory: -0.4,
  obihrivachi: -0.4,
  'posudomyini-mashyny': -0.4,
  'sushylni-mashyny': -0.4,
  miksery: -0.5,
  elektrochainyky: -0.5,
  tostery: -0.5,
  prasky: -0.5,
  multivarky: -0.5,
  khlibopichky: -0.5,
  dukhovky: -0.5,
  plyty: -0.5,
  'morozylni-kamery': -0.5,
  'varylni-poverkhni': -0.6,
  boilery: -0.7,
  vytyazhky: -0.7,
}

const PHONES = ['smartfony']
const AUDIO = ['navushnyky', 'portatyvna-akustyka', 'saundbary']
const SCREENS = ['televizory', 'monitory']

/**
 * Моделі, які знають і чекають на знижку. Вага від 0 до 1; категорія обмежує правило, щоб «чохол для
 * iPhone» чи «годинник GoPro 2» безіменного бренду не стали хітом.
 */
const HITS: { re: RegExp; weight: number; cats?: readonly string[] }[] = [
  { re: /\biphone\b/i, weight: 1, cats: PHONES },
  { re: /playstation|\bps ?5\b|dualsense|nintendo|\bswitch (2|lite|oled)\b|\bxbox\b/i, weight: 1, cats: ['ihrovi-konsoli'] },
  { re: /steam deck|\brog ally\b|legion go|meta quest/i, weight: 0.9 },
  { re: /\bairpods\b/i, weight: 1, cats: AUDIO },
  { re: /\bmacbook\b/i, weight: 1 },
  { re: /\bipad\b/i, weight: 0.9, cats: ['planshety'] },
  { re: /apple watch/i, weight: 0.9, cats: ['smart-hodynnyky'] },
  { re: /galaxy (s\d{2}|(z ?)?(fold|flip))/i, weight: 0.9, cats: PHONES },
  { re: /\bpixel \d/i, weight: 0.8, cats: PHONES },
  { re: /\b(wh|wf)-?1000 ?xm\d|\bult wear\b/i, weight: 0.8, cats: AUDIO },
  { re: /\bdyson\b/i, weight: 0.8 },
  { re: /gopro hero|\binsta360\b|\bdji (osmo|pocket|action|mini|neo)\b/i, weight: 0.8 },
  { re: /galaxy (buds|watch|tab s)/i, weight: 0.7 },
  { re: /\bmarshall\b/i, weight: 0.7, cats: AUDIO },
  { re: /\b(qd-)?oled\b/i, weight: 0.7, cats: SCREENS },
  { re: /\bxiaomi \d{2}|\bredmi note \d{2}|\bpoco [fx]\d/i, weight: 0.6, cats: PHONES },
  { re: /\bbose\b|\bbeats\b|sennheiser (momentum|accentum)/i, weight: 0.6, cats: AUDIO },
  { re: /garmin (fenix|forerunner|epix|venu|instinct|tactix)/i, weight: 0.6, cats: ['smart-hodynnyky'] },
  { re: /fujifilm x|sony (alpha|a7|zv-)|canon eos r|nikon z/i, weight: 0.6, cats: ['fotoaparaty'] },
  { re: /\bjbl (charge|flip|xtreme|boombox|go|clip|partybox|tour|live|quantum)/i, weight: 0.5, cats: AUDIO },
  { re: /nothing phone|\boneplus\b|motorola (edge|razr)/i, weight: 0.5, cats: PHONES },
  { re: /odyssey|alienware|rog swift|\b(240|360|480|500) ?hz\b/i, weight: 0.5, cats: ['monitory'] },
  { re: /\bkindle\b/i, weight: 0.5 },
]

/** Бренди, які люди знають; товар безіменного бренду цікавить помітно менше */
const KNOWN_BRANDS = new Set(
  [
    'apple', 'samsung', 'sony', 'google', 'xiaomi', 'redmi', 'poco', 'nintendo', 'microsoft', 'xbox', 'playstation', 'valve', 'meta', 'asus',
    'lenovo', 'acer', 'msi', 'hp', 'dell', 'gigabyte', 'huawei', 'honor', 'oneplus', 'motorola', 'nothing', 'realme', 'oppo', 'vivo', 'lg',
    'philips', 'panasonic', 'tcl', 'hisense', 'aoc', 'benq', 'viewsonic', 'iiyama', 'canon', 'nikon', 'fujifilm', 'gopro', 'dji', 'insta360',
    'garmin', 'amazfit', 'jbl', 'marshall', 'bose', 'sennheiser', 'beats', 'audiotechnica', 'shure', 'beyerdynamic', 'skullcandy', 'anker',
    'soundcore', 'ugreen', 'baseus', 'harmankardon', 'ultimateears', 'bangolufsen', 'steelseries', 'hyperx', 'logitech', 'razer', 'corsair',
    'dyson', 'roborock', 'dreame', 'ecovacs', 'irobot', 'braun', 'oralb', 'bosch', 'siemens', 'electrolux', 'aeg', 'miele', 'delonghi',
    'krups', 'kitchenaid', 'tefal', 'rowenta', 'moulinex', 'ecoflow', 'bluetti', 'tplink', 'kindle', 'amazon',
  ],
)

const brandKey = (brand: string) => brand.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')
export const isKnownBrand = (brand: string): boolean => KNOWN_BRANDS.has(brandKey(brand))
const clamp01 = (x: number) => Math.min(1, Math.max(0, x))

/** Наскільки товар — відома модель, на яку чекають знижку, від 0 до 1 */
export function hitWeight(item: Pick<FeedItemDto, 'name' | 'brand' | 'category'>): number {
  const text = `${item.brand} ${item.name}`
  let best = 0
  for (const h of HITS) {
    if (h.weight > best && (!h.cats || h.cats.includes(item.category.slug)) && h.re.test(text)) best = h.weight
  }
  return best
}

/** Наскільки товар хочеться побачити, від 0 до 1, незалежно від знижки */
export function desirability(item: Pick<FeedItemDto, 'name' | 'brand' | 'category' | 'reviewCount' | 'shopsCount'>): number {
  const category = ((CATEGORY_APPEAL[item.category.slug] ?? 0) + 1) / 2
  const hit = hitWeight(item)
  // 100 відгуків чи 6 магазинів — уже популярна модель
  const social = 0.6 * clamp01(Math.log10(1 + item.reviewCount) / 2) + 0.4 * clamp01((item.shopsCount - 1) / 5)
  const known = hit > 0 || isKnownBrand(item.brand) ? 1 : 0.55
  return clamp01((0.45 * category + 0.35 * hit + 0.2 * social) * known)
}

/** Наскільки вигідна знижка, від 0 до 1 */
export function dealStrength(item: Pick<FeedItemDto, 'discountPercent' | 'discountAmount' | 'bestPrice' | 'sparkline'>): number {
  const pct = clamp01(item.discountPercent / 40)
  // 100 ₴ економії — нуль, 20 000 ₴ — максимум
  const money = clamp01(Math.log10(Math.max(item.discountAmount, 1) / 100) / 2.3)
  const s = item.sparkline
  const lowest = s.length >= 14 && s.every((p) => item.bestPrice <= p)
  const freshDrop = s.length >= 4 && (s[s.length - 1] as number) < (s[s.length - 4] as number)
  return clamp01(0.55 * pct + 0.3 * money + (lowest || freshDrop ? 0.15 : 0))
}

/** Оцінка для «Спершу цікаві», від 0 до 1: бажаність важить більше за вигідність */
export function hotScore(item: FeedItemDto): number {
  return desirability(item) ** 0.7 * dealStrength(item) ** 0.3
}

const COLOR_WORDS =
  /^(black|white|silver|gold|blue|red|green|pink|purple|gray|grey|graphite|midnight|starlight|titanium|natural|desert|cream|glacier|burgundy|coral|чорн\S*|біл\S*|сір\S*|срібл\S*|золот\S*|син\S*|червон\S*|зелен\S*|рожев\S*|фіолет\S*|блакит\S*|бежев\S*|графіт\S*)$/u

/** Модель без кольору й пам'яті: «iPhone 18 Pro 2TB Black» і «iPhone 18 Pro 1TB Silver» — одна сім'я */
export function familyKey(item: Pick<FeedItemDto, 'name' | 'brand'>): string {
  const brand = item.brand.trim().toLowerCase()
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
 * Список за «Спершу цікаві»: найкраща оцінка першою, але кожен наступний варіант тієї ж моделі
 * опускається (×0,5 за кожен уже показаний), категорія, що вже була на одній із двох попередніх карток,
 * трохи відступає (×0,85), як і бренд, що був на чотирьох попередніх (×0,85 за кожну). Порядок однаковий
 * щоразу для тих самих даних.
 */
export function rankHot(items: readonly FeedItemDto[]): FeedItemDto[] {
  const pool = items.map((item) => ({ item, score: hotScore(item), family: familyKey(item) }))
  pool.sort((a, b) => b.score - a.score || a.item.id - b.item.id)
  const familySeen = new Map<string, number>()
  const out: FeedItemDto[] = []
  const recentCats: string[] = []
  const recentBrands: string[] = []
  while (pool.length) {
    let bestAt = 0
    let bestValue = -1
    for (let i = 0; i < pool.length; i++) {
      const p = pool[i] as (typeof pool)[number]
      // Оцінки відсортовані: далі навіть без штрафів не буде краще
      if (p.score <= bestValue) break
      let v = p.score * 0.5 ** (familySeen.get(p.family) ?? 0)
      if (recentCats.includes(p.item.category.slug)) v *= 0.85
      const brand = p.item.brand.toLowerCase()
      for (const b of recentBrands) if (b === brand) v *= 0.85
      if (v > bestValue) {
        bestValue = v
        bestAt = i
      }
    }
    const [picked] = pool.splice(bestAt, 1) as [(typeof pool)[number]]
    out.push(picked.item)
    familySeen.set(picked.family, (familySeen.get(picked.family) ?? 0) + 1)
    recentCats.push(picked.item.category.slug)
    if (recentCats.length > 2) recentCats.shift()
    recentBrands.push(picked.item.brand.toLowerCase())
    if (recentBrands.length > 4) recentBrands.shift()
  }
  return out
}
