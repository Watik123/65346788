import {
  formatPercent,
  formatPrice,
  formatShops,
  type FeedItemDto,
} from "@znyzhky/shared";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Link } from "react-router";
import { isStaticMode } from "../api/client";
import {
  ArrowDownIcon,
  ArrowLeftIcon,
  ArrowUpIcon,
  BanIcon,
  CategoryIcon,
  CheckIcon,
  ExternalIcon,
  HeartIcon,
  LinkIcon,
} from "../components/icons";
import { Sparkline } from "../components/Sparkline";
import {
  applySignal,
  dayNumber,
  dwellSignal,
  isFreshDrop,
  isLowest,
  loadProfile,
  pickNext,
  saveProfile,
  seededRandom,
  type ReelSignal,
  type ReelsProfile,
} from "../lib/reels";
import { useDeals } from "../lib/queries";

/** Скільки карток готувати наперед і коли добирати наступні */
const BATCH = 8;
const AHEAD = 4;

/** Посилання на сторінку товару для «Поділитися» */
function productLink(id: number): string {
  const base = `${window.location.origin}${window.location.pathname}`;
  return isStaticMode
    ? `${base}#/product/${id}`
    : `${window.location.origin}/product/${id}`;
}

function Photo({
  item,
  className = "",
}: {
  item: FeedItemDto;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  if (!item.imageUrl || failed)
    return (
      <div
        className={`grid place-items-center text-ink-3 ${className}`}
        role="img"
        aria-label={`${item.brand}: фото відсутнє`}
      >
        <CategoryIcon
          slug={item.category.slug}
          size={72}
          strokeWidth={1.2}
          className="opacity-60"
        />
      </div>
    );
  return (
    <img
      src={item.imageUrl}
      alt={item.name}
      decoding="async"
      referrerPolicy="no-referrer"
      draggable={false}
      onError={() => setFailed(true)}
      className={`object-contain ${className}`}
    />
  );
}

interface SlideProps {
  item: FeedItemDto;
  index: number;
  liked: boolean;
  near: boolean;
  onSignal: (item: FeedItemDto, s: ReelSignal) => void;
  onNotInterested: (item: FeedItemDto) => void;
}

function RailButton({
  label,
  onClick,
  active = false,
  children,
}: {
  label: string;
  onClick: () => void;
  active?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className="group flex flex-col items-center gap-1 text-[0.7rem] font-semibold text-ink"
    >
      <span
        className={`grid size-12 place-items-center rounded-full border shadow-sm backdrop-blur transition-colors ${active ? "border-transparent bg-accent text-accent-ink" : "border-line bg-surface/85 text-ink group-hover:border-ink-3"}`}
      >
        {children}
      </span>
      <span className="whitespace-nowrap rounded-full bg-surface/70 px-1.5 text-[0.65rem] backdrop-blur">
        {label}
      </span>
    </button>
  );
}

function ShareRailButton({ id }: { id: number }) {
  const [copied, setCopied] = useState(false);
  return (
    <RailButton
      label={copied ? "Скопійовано" : "Посилання"}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(productLink(id));
          setCopied(true);
          setTimeout(() => setCopied(false), 1800);
        } catch {
          // Буфер обміну недоступний: посилання є на сторінці товару
        }
      }}
    >
      {copied ? <CheckIcon size={22} /> : <LinkIcon size={22} />}
    </RailButton>
  );
}

function Slide({
  item,
  index,
  liked,
  near,
  onSignal,
  onNotInterested,
}: SlideProps) {
  const fresh = isFreshDrop(item.sparkline);
  const lowest = isLowest(item);
  return (
    <section
      data-index={index}
      aria-label={item.name}
      className="relative flex h-full snap-start snap-always items-center justify-center overflow-hidden"
    >
      {/* Розмитий фон із того самого фото: заповнює екран, а маленькі фото магазинів не розтягуються */}
      {near && item.imageUrl && (
        <img
          src={item.imageUrl}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="pointer-events-none absolute inset-0 size-full scale-125 object-cover opacity-30 blur-3xl saturate-150"
        />
      )}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-canvas/40 via-transparent to-canvas/90" />

      <div className="relative flex w-full max-w-md flex-col gap-4 px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-16">
        <div className="relative">
          <div className="relative mx-auto w-fit">
            <div className="grid aspect-square w-[min(62vw,320px,40dvh)] place-items-center overflow-hidden rounded-3xl bg-white p-5 shadow-lg ring-1 ring-black/5">
              {near ? <Photo item={item} className="size-full" /> : null}
            </div>
            <span className="tabular absolute -left-2 -top-2 rounded-full bg-accent px-3 py-1.5 text-lg font-extrabold text-accent-ink shadow-md">
              −{formatPercent(item.discountPercent)}
            </span>
            {(fresh || lowest) && (
              <span className="absolute -bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-ink px-3 py-1 text-xs font-semibold text-canvas shadow-md">
                {lowest ? "Найнижча ціна за 30 днів" : "Ціна щойно впала"}
              </span>
            )}
          </div>
          {/* Дії праворуч від фото, як у відеострічках */}
          <div className="absolute right-0 top-1/2 flex -translate-y-1/2 flex-col gap-3 sm:-right-12">
            <RailButton
              label="Цікаво"
              active={liked}
              onClick={() => onSignal(item, liked ? "unlike" : "like")}
            >
              <HeartIcon size={22} filled={liked} />
            </RailButton>
            <RailButton label="Не цікаво" onClick={() => onNotInterested(item)}>
              <BanIcon size={22} />
            </RailButton>
            <ShareRailButton id={item.id} />
          </div>
        </div>

        <div className="min-w-0 pt-1">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-3">
            {item.category.name} · {formatShops(item.shopsCount)}
          </p>
          <h2 className="mt-1 line-clamp-3 text-lg font-bold leading-snug text-balance text-ink">
            {item.name}
          </h2>
          <p className="mt-2 flex flex-wrap items-baseline gap-x-2.5">
            <span className="tabular text-3xl font-extrabold tracking-tight text-ink">
              {formatPrice(item.bestPrice)}
            </span>
            <span className="tabular text-sm font-semibold text-accent">
              економія {formatPrice(item.discountAmount)}
            </span>
          </p>
          <p className="tabular text-sm text-ink-3">
            зазвичай {formatPrice(item.basePrice)}
          </p>
          <Sparkline
            values={item.sparkline}
            label="Найкраща ціна за 30 днів"
            className="mt-2 h-9 w-full max-w-60"
          />
        </div>

        <div className="flex gap-2">
          {item.bestUrl ? (
            <a
              href={item.bestUrl}
              target="_blank"
              rel="noopener noreferrer nofollow"
              onClick={() => onSignal(item, "open")}
              className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full bg-accent px-5 text-[0.95rem] font-bold text-accent-ink shadow-sm transition-opacity hover:opacity-90"
            >
              До магазину · {item.bestShop.name}
              <ExternalIcon size={18} />
            </a>
          ) : null}
          <Link
            to={`/product/${item.id}`}
            onClick={() => onSignal(item, "open")}
            className="inline-flex min-h-12 items-center justify-center rounded-full border border-line bg-surface/85 px-5 text-sm font-semibold text-ink backdrop-blur transition-colors hover:border-ink-3"
          >
            Історія ціни
          </Link>
        </div>
      </div>
    </section>
  );
}

function EndSlide({ onRestart }: { onRestart: () => void }) {
  return (
    <section className="flex h-full snap-start flex-col items-center justify-center gap-4 px-6 text-center">
      <p className="text-2xl font-bold text-balance text-ink">
        Ви переглянули всі знижки на сьогодні
      </p>
      <p className="max-w-sm text-ink-2">
        Нові з'являються щодня після оновлення цін. А поки можна переглянути ще
        раз або пошукати в каталозі.
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        <button
          type="button"
          onClick={onRestart}
          className="min-h-12 rounded-full bg-accent px-5 font-bold text-accent-ink"
        >
          Ще раз
        </button>
        <Link
          to="/catalog"
          className="inline-flex min-h-12 items-center rounded-full border border-line bg-surface px-5 font-semibold text-ink"
        >
          Каталог
        </Link>
      </div>
    </section>
  );
}

export function ReelsPage() {
  const { data: pool, isLoading, isError, refetch } = useDeals();
  const profileRef = useRef<ReelsProfile>(loadProfile());
  const [liked, setLiked] = useState<Set<number>>(
    () => new Set(profileRef.current.liked),
  );
  const [items, setItems] = useState<FeedItemDto[]>([]);
  const [active, setActive] = useState(0);
  const [ended, setEnded] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [hint, setHint] = useState(() => !profileRef.current.hinted);
  const scroller = useRef<HTMLDivElement>(null);
  const random = useMemo(() => seededRandom(Date.now()), []);
  const today = useMemo(() => dayNumber(), []);
  const enteredAt = useRef<{ index: number; at: number } | null>(null);

  const update = useCallback(
    (p: ReelsProfile) => {
      profileRef.current = p;
      saveProfile(p, today);
    },
    [today],
  );

  /** Дописує до стрічки наступні картки; якщо знижок більше немає, показує останній екран */
  const extend = useCallback(
    (current: FeedItemDto[]) => {
      if (!pool) return;
      const next = pickNext(
        pool,
        { profile: profileRef.current, shown: current, today, random },
        BATCH,
      );
      setItems([...current, ...next]);
      setEnded(next.length === 0);
    },
    [pool, random, today],
  );

  // Перша порція, щойно завантажились знижки, і наступні заздалегідь, поки глядач гортає
  useEffect(() => {
    if (!pool || ended) return;
    if (items.length === 0 || active >= items.length - AHEAD) extend(items);
  }, [pool, items, active, ended, extend]);

  // Сторінка під стрічкою не прокручується, поки стрічка відкрита
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.title = "Для вас · Справжні знижки";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  const signal = useCallback(
    (item: FeedItemDto, s: ReelSignal) => {
      update(applySignal(profileRef.current, item, s));
      if (s === "like" || s === "unlike")
        setLiked(new Set(profileRef.current.liked));
    },
    [update],
  );

  const goTo = useCallback((index: number) => {
    const el = scroller.current;
    if (el) el.scrollTo({ top: index * el.clientHeight, behavior: "smooth" });
  }, []);

  const notInterested = useCallback(
    (item: FeedItemDto) => {
      signal(item, "not_interested");
      setToast(`Покажемо менше: ${item.category.name.toLowerCase()}`);
      // Підготовлені наперед картки складались без цієї відповіді: перебудовуємо їх
      extend(items.slice(0, active + 1));
      setTimeout(() => goTo(active + 1), 150);
    },
    [signal, items, active, extend, goTo],
  );

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2200);
    return () => clearTimeout(t);
  }, [toast]);

  // Яка картка зараз на екрані: від цього залежать перегляди й час, проведений на картці
  useEffect(() => {
    const root = scroller.current;
    if (!root) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          const index = Number((e.target as HTMLElement).dataset.index);
          if (!Number.isNaN(index)) setActive(index);
        }
      },
      { root, threshold: 0.6 },
    );
    for (const el of root.querySelectorAll("section[data-index]"))
      io.observe(el);
    return () => io.disconnect();
  }, [items]);

  useEffect(() => {
    const item = items[active];
    if (!item) return;
    const prev = enteredAt.current;
    // Стрічку щойно дописали, а картка та сама: час перегляду не скидаємо
    if (prev && prev.index === active) return;
    if (prev) {
      const left = items[prev.index];
      const s = left ? dwellSignal(Date.now() - prev.at) : null;
      if (left && s) signal(left, s);
    }
    enteredAt.current = { index: active, at: Date.now() };
    update({
      ...profileRef.current,
      seen: { ...profileRef.current.seen, [String(item.id)]: today },
    });
    if (active > 0 && hint) {
      setHint(false);
      update({ ...profileRef.current, hinted: true });
    }
  }, [active, items, signal, update, today, hint]);

  // Клавіатура на комп'ютері: стрілки й «пробіл» гортають, L — «Цікаво»
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      if (e.key === "ArrowDown" || e.key === "j" || e.key === " ") {
        e.preventDefault();
        goTo(active + 1);
      } else if (e.key === "ArrowUp" || e.key === "k") {
        e.preventDefault();
        goTo(Math.max(0, active - 1));
      } else if (e.key === "l" && items[active]) {
        signal(items[active], liked.has(items[active].id) ? "unlike" : "like");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, goTo, items, liked, signal]);

  const restart = () => {
    setEnded(false);
    setActive(0);
    enteredAt.current = null;
    setItems([]);
    scroller.current?.scrollTo({ top: 0 });
  };

  return (
    <div className="fixed inset-0 z-40 bg-canvas text-ink">
      <header className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-center justify-between gap-3 px-3 pt-[max(0.5rem,env(safe-area-inset-top))]">
        <Link
          to="/"
          className="pointer-events-auto inline-flex h-10 items-center gap-1.5 rounded-full border border-line bg-surface/85 pl-2.5 pr-4 text-sm font-semibold backdrop-blur hover:border-ink-3"
        >
          <ArrowLeftIcon size={18} />
          Знижки
        </Link>
        <p className="rounded-full bg-surface/70 px-3 py-1 text-sm font-bold backdrop-blur">
          Для вас
        </p>
      </header>

      {isLoading && (
        <div className="grid h-full place-items-center text-ink-3">
          Підбираємо знижки…
        </div>
      )}
      {isError && (
        <div className="grid h-full place-items-center px-6 text-center">
          <div>
            <p className="font-semibold">Не вдалося завантажити знижки</p>
            <button
              type="button"
              onClick={() => refetch()}
              className="mt-3 min-h-11 rounded-full bg-accent px-5 font-semibold text-accent-ink"
            >
              Спробувати ще раз
            </button>
          </div>
        </div>
      )}

      {pool && (
        <div
          ref={scroller}
          className="h-full snap-y snap-mandatory overflow-y-auto overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          aria-live="off"
        >
          {items.map((item, i) => (
            <Slide
              key={item.id}
              item={item}
              index={i}
              liked={liked.has(item.id)}
              near={Math.abs(i - active) <= 2}
              onSignal={signal}
              onNotInterested={notInterested}
            />
          ))}
          {ended && <EndSlide onRestart={restart} />}
        </div>
      )}

      {/* Кнопки гортання для комп'ютера */}
      {pool && items.length > 0 && (
        <div className="absolute right-4 top-1/2 hidden -translate-y-1/2 flex-col gap-2 lg:flex">
          <button
            type="button"
            aria-label="Попередня знижка"
            onClick={() => goTo(Math.max(0, active - 1))}
            disabled={active === 0}
            className="grid size-11 place-items-center rounded-full border border-line bg-surface text-ink disabled:opacity-40"
          >
            <ArrowUpIcon />
          </button>
          <button
            type="button"
            aria-label="Наступна знижка"
            onClick={() => goTo(active + 1)}
            className="grid size-11 place-items-center rounded-full border border-line bg-surface text-ink"
          >
            <ArrowDownIcon />
          </button>
        </div>
      )}

      {hint && items.length > 1 && active === 0 && (
        <div className="pointer-events-none absolute inset-x-0 top-[38%] flex justify-center">
          <p className="flex animate-bounce items-center gap-2 rounded-full bg-ink/85 px-4 py-2 text-sm font-semibold text-canvas shadow-lg">
            <ArrowUpIcon size={18} />
            Гортайте вгору
          </p>
        </div>
      )}

      {toast && (
        <p
          role="status"
          className="absolute inset-x-0 top-16 mx-auto w-fit rounded-full bg-ink px-4 py-2 text-sm font-semibold text-canvas shadow-lg"
        >
          {toast}
        </p>
      )}
    </div>
  );
}
