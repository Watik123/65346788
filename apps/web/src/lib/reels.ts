import type { FeedItemDto } from "@znyzhky/shared";

/**
 * Стрічка «Для вас»: справжні знижки по одній на весь екран, як відео в TikTok.
 *
 * Порядок будується на ходу, картка за карткою:
 *  1. Якість знижки: наскільки ціна нижча за типову (у відсотках і гривнях), чи свіже падіння,
 *     скільки магазинів продає товар (знайоміші речі), наскільки цікава категорія загалом.
 *  2. Інтерес саме цього глядача: категорії й бренди, на яких він затримується, що відкриває,
 *     що позначив «Цікаво» чи «Не цікаво», а що проскролив одразу. Зберігається лише в його браузері.
 *  3. Різноманіття: категорія не повторюється на трьох картках поспіль, варіанти однієї моделі
 *     (кольори, пам'ять) не йдуть разом, бренд і категорія, яких щойно було багато, відходять далі.
 *  4. Новизна й розвідка: побачене в минулі візити йде в кінець черги; частина карток навмисне
 *     з категорій, про які ще нічого не відомо, щоб стрічка не замикалась на одному.
 */

/** Наскільки категорія цікава для «просто погортати», від −1 до 1; решта категорій нейтральні */
const CATEGORY_APPEAL: Record<string, number> = {
  smartfony: 1,
  navushnyky: 0.8,
  "smart-hodynnyky": 0.8,
  planshety: 0.7,
  televizory: 0.7,
  "ihrovi-konsoli": 0.9,
  "portatyvna-akustyka": 0.6,
  monitory: 0.4,
  fotoaparaty: 0.5,
  "roboty-pylososy": 0.5,
  kavovarky: 0.4,
  aerohryli: 0.4,
  "zaryadni-stantsii": 0.3,
  saundbary: 0.3,
  powerbanky: 0.2,
  vytyazhky: -0.6,
  "varylni-poverkhni": -0.5,
  dukhovky: -0.4,
  boilery: -0.6,
  prasky: -0.4,
  "posudomyini-mashyny": -0.3,
  "pralni-mashyny": -0.2,
  "mikrokhvylovi-pechi": -0.3,
  routery: -0.2,
  plyty: -0.4,
  "morozylni-kamery": -0.4,
  "sushylni-mashyny": -0.2,
  feny: 0.1,
};

export interface ReelsProfile {
  v: 1;
  /** Інтерес до категорій і брендів, від −3 до 3 */
  cat: Record<string, number>;
  brand: Record<string, number>;
  /** Коли товар востаннє показувався: id → номер доби */
  seen: Record<string, number>;
  /** Позначені «Цікаво» (у порядку додавання) та «Не цікаво» */
  liked: number[];
  hidden: number[];
  /** Уже бачив підказку «гортайте» */
  hinted?: boolean;
}

export const emptyProfile = (): ReelsProfile => ({
  v: 1,
  cat: {},
  brand: {},
  seen: {},
  liked: [],
  hidden: [],
});

const STORAGE_KEY = "znyzhky.reels.v1";
const SEEN_DAYS = 14;
const MAX_SEEN = 3000;

export function loadProfile(): ReelsProfile {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyProfile();
    const p = JSON.parse(raw) as ReelsProfile;
    return p && p.v === 1 ? { ...emptyProfile(), ...p } : emptyProfile();
  } catch {
    return emptyProfile();
  }
}

export function saveProfile(p: ReelsProfile, today = dayNumber()): void {
  // Старі перегляди забуваємо, щоб сховище не росло
  const seen = Object.entries(p.seen).filter(([, d]) => today - d <= SEEN_DAYS);
  seen.sort((a, b) => b[1] - a[1]);
  const compact: ReelsProfile = {
    ...p,
    seen: Object.fromEntries(seen.slice(0, MAX_SEEN)),
    liked: p.liked.slice(-500),
    hidden: p.hidden.slice(-1000),
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(compact));
  } catch {
    // Приватне вікно чи заборонене сховище: стрічка працює, просто не запам'ятовує
  }
}

export const dayNumber = (now = Date.now()) => Math.floor(now / 86_400_000);

/** Що глядач зробив з карткою */
export type ReelSignal =
  | "quick_skip"
  | "dwell"
  | "long_dwell"
  | "like"
  | "unlike"
  | "not_interested"
  | "open";

const SIGNAL_WEIGHTS: Record<ReelSignal, { cat: number; brand: number }> = {
  quick_skip: { cat: -0.12, brand: -0.05 },
  dwell: { cat: 0.2, brand: 0.1 },
  long_dwell: { cat: 0.45, brand: 0.25 },
  like: { cat: 1, brand: 0.6 },
  unlike: { cat: -1, brand: -0.6 },
  not_interested: { cat: -1.5, brand: -0.4 },
  open: { cat: 0.8, brand: 0.5 },
};

const clamp = (x: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, x));

/** Новий профіль з урахуванням дії глядача (старий не змінюється) */
export function applySignal(
  p: ReelsProfile,
  item: Pick<FeedItemDto, "id" | "brand" | "category">,
  signal: ReelSignal,
): ReelsProfile {
  const w = SIGNAL_WEIGHTS[signal];
  const cat = item.category.slug;
  const brand = brandKey(item.brand);
  const next: ReelsProfile = {
    ...p,
    cat: { ...p.cat, [cat]: clamp((p.cat[cat] ?? 0) + w.cat, -3, 3) },
    brand: brand
      ? { ...p.brand, [brand]: clamp((p.brand[brand] ?? 0) + w.brand, -3, 3) }
      : p.brand,
  };
  if (signal === "like")
    next.liked = [...p.liked.filter((id) => id !== item.id), item.id];
  if (signal === "unlike") next.liked = p.liked.filter((id) => id !== item.id);
  if (signal === "not_interested")
    next.hidden = [...p.hidden.filter((id) => id !== item.id), item.id];
  return next;
}

/** Як довго глядач дивився на картку → сигнал (або нічого, якщо час нейтральний) */
export function dwellSignal(ms: number): ReelSignal | null {
  if (ms < 1200) return "quick_skip";
  if (ms >= 9000) return "long_dwell";
  if (ms >= 3500) return "dwell";
  return null;
}

const brandKey = (brand: string) => brand.trim().toLowerCase();

const COLOR_WORDS =
  /\b(black|white|silver|gold|blue|red|green|pink|purple|gray|grey|graphite|midnight|starlight|titanium|natural|desert|чорн\S*|біл\S*|сір\S*|срібл\S*|золот\S*|син\S*|червон\S*|зелен\S*|рожев\S*|фіолет\S*|блакит\S*|бежев\S*|графіт\S*)\b/giu;

/**
 * «Сімейство» товару: та сама модель у різних кольорах чи з різною пам'яттю.
 * Бренд і два наступні значущі слова назви, без пам'яті, кольорів і дужок.
 */
export function familyKey(item: Pick<FeedItemDto, "name" | "brand">): string {
  const brand = brandKey(item.brand);
  const words = item.name
    .toLowerCase()
    .replace(/\(.*?\)|\[.*?\]|\{.*?\}/g, " ")
    .replace(/\b\d+\s?(gb|tb|гб|тб)\b/giu, " ")
    .replace(/\b\d+\/\d+\b/g, " ")
    .replace(COLOR_WORDS, " ")
    .replace(/[^\p{L}\p{N}+]+/gu, " ")
    .trim()
    .split(" ")
    .filter(Boolean);
  const at = brand ? words.indexOf(brand.split(" ")[0] as string) : -1;
  const rest = at >= 0 ? words.slice(at + 1) : words.slice(1);
  return `${brand}|${rest.slice(0, 2).join(" ")}`;
}

/**
 * Коди моделі з назви (EAF7B, QE75QN900FUXUA, SM-F976…): той самий товар буває в стрічці двічі під
 * різними назвами, якщо зіставлення магазинів його не об'єднало. Лише слова з літерами й цифрами від 4 знаків.
 */
export function modelCodes(name: string): string[] {
  const out = new Set<string>();
  for (const w of name.toUpperCase().split(/[^\p{L}\p{N}-]+/u)) {
    const code = w.replace(/-/g, "");
    if (
      code.length >= 4 &&
      /\p{Lu}/u.test(code) &&
      /\d/.test(code) &&
      !/^\d+(GB|TB|MAH|W|MM|HZ)$/.test(code) &&
      !/^\d+\/\d+/.test(w)
    )
      out.add(code);
  }
  return [...out];
}

interface ItemKeys {
  family: string;
  codes: string[];
  quality: number;
}

const keysCache = new WeakMap<FeedItemDto, ItemKeys>();
function keysOf(item: FeedItemDto): ItemKeys {
  let k = keysCache.get(item);
  if (!k) {
    k = {
      family: familyKey(item),
      codes: modelCodes(item.name),
      quality: baseQuality(item),
    };
    keysCache.set(item, k);
  }
  return k;
}

/** Ціна впала за останні кілька днів (за графіком найкращої ціни) */
export function isFreshDrop(sparkline: readonly number[], days = 3): boolean {
  if (sparkline.length < days + 1) return false;
  const last = sparkline[sparkline.length - 1] as number;
  const before = sparkline[sparkline.length - 1 - days] as number;
  return last < before;
}

/** Найнижча ціна за весь графік (30 днів) */
export function isLowest(
  item: Pick<FeedItemDto, "bestPrice" | "sparkline">,
): boolean {
  return (
    item.sparkline.length >= 14 &&
    item.sparkline.every((p) => item.bestPrice <= p)
  );
}

/** Якість знижки без урахування глядача, приблизно від 0 до 1 */
export function baseQuality(item: FeedItemDto): number {
  const pct = clamp(item.discountPercent, 0, 50) / 50;
  const money = clamp(Math.log10(Math.max(item.discountAmount, 1)) / 4.5, 0, 1);
  const shops = Math.min(item.shopsCount, 6) / 6;
  const reviews = clamp(Math.log10(1 + item.reviewCount) / 3, 0, 1);
  const appeal = CATEGORY_APPEAL[item.category.slug] ?? 0;
  return (
    0.38 * pct +
    0.24 * money +
    0.12 * shops +
    0.06 * reviews +
    0.12 * appeal +
    (isFreshDrop(item.sparkline) ? 0.08 : 0)
  );
}

export interface PickContext {
  profile: ReelsProfile;
  /** Що вже показано в цьому перегляді, від старих до нових */
  shown: readonly FeedItemDto[];
  today: number;
  random: () => number;
}

/** Скільки останніх карток не можуть бути з тієї самої категорії */
const CATEGORY_GAP = 3;
/** Скільки останніх карток не можуть бути тією самою моделлю */
const FAMILY_GAP = 40;
/** Кожна котра картка розвідувальна */
const EXPLORE_EVERY = 5;

/** Оцінка кандидата на наступну картку з урахуванням глядача й уже показаного; null — не показувати зараз */
export function candidateScore(
  item: FeedItemDto,
  ctx: PickContext,
  explore: boolean,
  recentCats: Map<string, number>,
  recentBrands: string[],
  families: Set<string>,
  catTotals: Map<string, number>,
): number | null {
  const cat = item.category.slug;
  const shown = ctx.shown;
  for (
    let i = shown.length - 1;
    i >= Math.max(0, shown.length - CATEGORY_GAP + 1);
    i--
  )
    if (shown[i]?.category.slug === cat) return null;
  const keys = keysOf(item);
  if (families.has(keys.family) || keys.codes.some((c) => families.has(c)))
    return null;

  const catAff = ctx.profile.cat[cat] ?? 0;
  if (catAff <= -2.5) return null;
  const brandAff = ctx.profile.brand[brandKey(item.brand)] ?? 0;

  let s = keys.quality;
  if (explore) {
    // Розвідка: категорії, про які ще мало відомо, і більше випадковості
    s += Math.abs(catAff) < 0.3 ? 0.25 : 0;
    s += ctx.random() * 0.35;
  } else {
    s += 0.16 * catAff + 0.07 * brandAff;
    s += ctx.random() * 0.12;
  }
  // Категорія вже траплялась останнім часом або забирає забагато стрічки
  s -= 0.16 * (recentCats.get(cat) ?? 0);
  if (
    shown.length >= 8 &&
    (catTotals.get(cat) ?? 0) / shown.length > 0.12 + Math.max(0, catAff) * 0.06
  )
    s -= 0.3;
  if (recentBrands.at(-1) === brandKey(item.brand)) s -= 0.25;
  else if (recentBrands.includes(brandKey(item.brand))) s -= 0.08;
  // Бачене в минулі візити йде далі в чергу
  const seenDay = ctx.profile.seen[String(item.id)];
  if (seenDay !== undefined && seenDay < ctx.today) s -= 0.45;
  return s;
}

/** Наступні count карток стрічки з пулу знижок */
export function pickNext(
  pool: readonly FeedItemDto[],
  ctx: PickContext,
  count: number,
): FeedItemDto[] {
  const hidden = new Set(ctx.profile.hidden);
  const used = new Set(ctx.shown.map((i) => i.id));
  const shown = [...ctx.shown];
  const out: FeedItemDto[] = [];
  for (let n = 0; n < count; n++) {
    const recent = shown.slice(-12);
    const recentCats = new Map<string, number>();
    for (const i of recent)
      recentCats.set(
        i.category.slug,
        (recentCats.get(i.category.slug) ?? 0) + 1,
      );
    const recentBrands = shown.slice(-4).map((i) => brandKey(i.brand));
    const families = new Set(
      shown
        .slice(-FAMILY_GAP)
        .flatMap((i) => [keysOf(i).family, ...keysOf(i).codes]),
    );
    const catTotals = new Map<string, number>();
    for (const i of shown)
      catTotals.set(i.category.slug, (catTotals.get(i.category.slug) ?? 0) + 1);
    const explore = (shown.length + 1) % EXPLORE_EVERY === 0;

    let best: FeedItemDto | null = null;
    let bestScore = -Infinity;
    for (const item of pool) {
      if (used.has(item.id) || hidden.has(item.id)) continue;
      const s = candidateScore(
        item,
        { ...ctx, shown },
        explore,
        recentCats,
        recentBrands,
        families,
        catTotals,
      );
      if (s !== null && s > bestScore) {
        best = item;
        bestScore = s;
      }
    }
    // Обмеження різноманіття вичерпали пул: беремо будь-яку непоказану знижку
    best ??= pool.find((i) => !used.has(i.id) && !hidden.has(i.id)) ?? null;
    if (!best) break;
    used.add(best.id);
    shown.push(best);
    out.push(best);
  }
  return out;
}

/** Детермінований генератор випадкових чисел для тестів і стабільного порядку в межах візиту */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}
