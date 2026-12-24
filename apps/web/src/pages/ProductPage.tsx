import { formatPercent, formatPrice, formatRating, formatReviews, type DealDto, type OfferDto, type ProductDetailResponse } from '@znyzhky/shared'
import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'
import { ArrowLeftIcon, CheckIcon, LinkIcon } from '../components/icons'
import { DealVerdict } from '../components/DealVerdict'
import { Media } from '../components/Media'
import { Notice } from '../components/Notice'
import { OffersList } from '../components/OffersList'
import { PriceBars } from '../components/PriceBars'
import { PriceHistoryChart } from '../components/PriceHistoryChart'
import { Rating } from '../components/Rating'
import { ApiRequestError } from '../api/client'
import { useFilters, useProduct } from '../lib/queries'

/** Хто дає найкращу ціну: часто кілька магазинів мають ту саму, тоді називаємо всіх */
function bestShopsText(deal: DealDto, offers: OfferDto[]): string {
  const inStock = offers.filter((o) => o.inStock)
  const best = inStock.filter((o) => o.isBest).map((o) => o.shop.name)
  if (best.length <= 1) return `Найкраща пропозиція: ${best[0] ?? deal.bestShop.name}.`
  const list = `${best.slice(0, -1).join(', ')} і ${best[best.length - 1] as string}`
  return best.length === inStock.length ? `Ціна однакова в усіх магазинах, де товар є: ${list}.` : `Найкраща ціна однакова в ${best.length} магазинах: ${list}.`
}

const STATUS: Record<DealDto['status'], string> = {
  real: 'Справжня знижка',
  fake: 'Знижка не підтверджена',
  insufficient_data: 'Замало даних для висновку',
  none: 'Знижки зараз немає',
}

const BAR_DAYS = 60
const DAY_MS = 86_400_000

/** Найкраща ціна за кожну з останніх діб: дні, коли збору не було, дістають ціну попереднього дня */
function dailyPrices(points: { date: string; price: number }[], days: number): number[] {
  const last = points.at(-1)
  if (!last) return []
  const byDay = new Map(points.map((p) => [p.date, p.price]))
  const end = Date.parse(`${last.date}T00:00:00Z`)
  const out: number[] = []
  let price: number | undefined
  for (let t = Date.parse(`${(points[0] as { date: string }).date}T00:00:00Z`); t <= end; t += DAY_MS) {
    price = byDay.get(new Date(t).toISOString().slice(0, 10)) ?? price
    if (price !== undefined) out.push(price)
  }
  return out.slice(-days)
}

/** Великий цінник: жовтий, якщо знижка справжня, інакше сірий */
function PriceLabel({ product }: { product: ProductDetailResponse }) {
  const { deal, offers } = product
  const bars = useMemo(() => dailyPrices(product.history.market, BAR_DAYS), [product.history.market])
  if (!deal) {
    return (
      <div className="rounded-3xl bg-surface-2 p-6 sm:p-8">
        <p className="display text-2xl leading-tight">Зараз немає в наявності</p>
        <p className="mt-2 text-ink-2">Жоден із магазинів, за якими ми стежимо, зараз цей товар не продає. Нижче останні відомі ціни та історія.</p>
      </div>
    )
  }
  const real = deal.status === 'real'
  const muted = real ? 'text-tag-ink-2' : 'text-ink-2'
  return (
    <div>
      <div className={`rounded-3xl p-5 sm:p-8 ${real ? 'bg-tag text-tag-ink' : 'bg-surface-2'}`}>
        <p className="flex items-start justify-between gap-4">
          <span className={`text-lg font-semibold ${deal.status === 'fake' ? 'text-bad' : ''}`}>{STATUS[deal.status]}</span>
          {real && <span className="display text-[2rem] sm:text-[2.75rem]">−{formatPercent(deal.discountPercent)}</span>}
        </p>
        <p className="price mt-8 text-[clamp(3rem,15vw,3.9rem)] sm:mt-10 sm:text-[5.5rem]">{formatPrice(deal.bestPrice)}</p>
        <div className="mt-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-5">
          <p className={`leading-snug ${muted}`}>
            {deal.basePrice !== null && (
              <span className="block">
                {real ? 'Зазвичай' : 'Типова ціна'} {formatPrice(deal.basePrice)}
              </span>
            )}
            {real && <span className="block">Економія {formatPrice(deal.discountAmount)}</span>}
          </p>
          <PriceBars values={bars} base={deal.basePrice} label={`Найкраща ціна за ${bars.length} днів`} height={56} bar={3} gap={1} grow={real} className="h-12 w-full sm:h-14 sm:w-auto" />
        </div>
      </div>
      <p className="mt-3.5 text-pretty text-[0.95rem] text-ink-2">{bestShopsText(deal, offers)}</p>
    </div>
  )
}

/** Скопіювати посилання на товар: ним можна поділитись, сторінка відкриється одразу на цьому товарі */
function ShareButton() {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // браузер не дав доступу до буфера обміну: адресу видно в рядку адреси
    }
  }
  return (
    <button type="button" onClick={copy} className="btn btn-soft">
      {copied ? <CheckIcon size={18} /> : <LinkIcon size={18} />}
      <span aria-live="polite">{copied ? 'Скопійовано' : 'Скопіювати посилання'}</span>
    </button>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 border-t border-line pt-3.5">
      <dt className="text-sm text-ink-3">{label}</dt>
      <dd className="price mt-2 text-[1.35rem] sm:text-3xl">{value}</dd>
    </div>
  )
}

function ProductBody({ product, shopOrder, dataDay }: { product: ProductDetailResponse; shopOrder: string[]; dataDay: string | null }) {
  const { deal } = product
  useEffect(() => {
    document.title = `${product.name}: справжні знижки`
  }, [product.name])

  return (
    <>
      <nav aria-label="Навігація" className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-ink-3">
        <Link to="/" className="-my-1 inline-flex items-center gap-1.5 py-1 font-medium text-ink transition-colors hover:text-ink-2">
          <ArrowLeftIcon size={16} strokeWidth={2} /> Знижки
        </Link>
        <span aria-hidden="true">/</span>
        {product.category.parent && (
          <>
            <span>{product.category.parent.name}</span>
            <span aria-hidden="true">/</span>
          </>
        )}
        <Link to={`/catalog?category=${product.category.slug}`} className="transition-colors hover:text-ink">
          {product.category.name}
        </Link>
      </nav>

      <div className="mt-5 grid gap-x-14 gap-y-7 sm:mt-7 lg:grid-cols-2">
        <Media imageUrl={product.imageUrl} alt={product.name} categorySlug={product.category.slug} brand={product.brand} pad="p-[9%]" className="aspect-[6/5] w-full rounded-3xl sm:rounded-[2rem] lg:sticky lg:top-24 lg:aspect-square lg:self-start" />

        <div className="flex min-w-0 flex-col gap-7">
          <div>
            <p className="font-medium text-ink-3">{product.brand}</p>
            <h1 className="display mt-2 text-pretty text-[1.8rem] leading-[1.06] sm:text-[2.6rem] sm:leading-[1.04]">{product.name}</h1>
            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1 text-[0.95rem]">
              <Rating rating={product.rating} reviewCount={product.reviewCount} />
              {product.modelCode && <span className="text-ink-3">Модель: {product.modelCode}</span>}
            </div>
          </div>

          <PriceLabel product={product} />
          <div>
            <ShareButton />
          </div>
          {deal && <DealVerdict deal={deal} />}
        </div>
      </div>

      <section className="mt-16 sm:mt-24" aria-labelledby="history-title">
        <h2 id="history-title" className="display text-[1.9rem] sm:text-5xl">
          Історія ціни
        </h2>
        <p className="mt-3 text-pretty text-ink-2">Найкраща ціна ринку по днях, серед магазинів, де товар є в наявності.</p>

        {deal && (
          <dl className="mt-8 grid grid-cols-2 gap-x-5 gap-y-6 md:grid-cols-4 md:gap-x-8">
            <Stat label="Зараз" value={formatPrice(deal.bestPrice)} />
            <Stat label="Мінімум за 30 днів" value={deal.min30 !== null ? formatPrice(deal.min30) : '–'} />
            <Stat label="Мінімум за 60 днів" value={deal.min60 !== null ? formatPrice(deal.min60) : '–'} />
            <Stat label="Типова ціна" value={deal.basePrice !== null ? formatPrice(deal.basePrice) : '–'} />
          </dl>
        )}

        <div className="mt-9">
          <PriceHistoryChart product={product} shopOrder={shopOrder} dataDay={dataDay} />
        </div>
      </section>

      <section className="mt-16 sm:mt-24" aria-labelledby="offers-title">
        <h2 id="offers-title" className="display text-[1.9rem] sm:text-5xl">
          Пропозиції магазинів
        </h2>
        <p className="mt-3 max-w-3xl text-pretty text-ink-2">
          {product.rating !== null && product.reviewCount > 0 ? `${formatReviews(product.reviewCount)}, середня оцінка ${formatRating(product.rating)}. ` : ''}
          Ціни й наявність оновлюємо щодня; у магазині ціна могла змінитись після останнього оновлення.
        </p>
        <div className="mt-8">
          <OffersList offers={product.offers} dataDay={dataDay} />
        </div>
      </section>
    </>
  )
}

export function ProductPage() {
  const { id } = useParams()
  const productId = Number(id)
  const product = useProduct(productId)
  const filters = useFilters()
  const shopOrder = filters.data?.shops.map((s) => s.slug) ?? []
  const dataDay = filters.data?.dataDay ?? null

  if (product.isPending) {
    return (
      <div aria-busy="true" aria-label="Завантажуємо товар">
        <div className="skeleton h-5 w-48 rounded-md" />
        <div className="mt-5 grid gap-x-14 gap-y-7 sm:mt-7 lg:grid-cols-2">
          <div className="skeleton aspect-[6/5] w-full rounded-3xl sm:rounded-[2rem] lg:aspect-square" />
          <div className="flex flex-col gap-5">
            <div className="skeleton h-10 w-4/5 rounded-xl" />
            <div className="skeleton h-5 w-2/5 rounded-md" />
            <div className="skeleton mt-3 h-72 w-full rounded-3xl" />
          </div>
        </div>
      </div>
    )
  }

  if (product.isError) {
    const notFound = product.error instanceof ApiRequestError && product.error.status === 404
    return (
      <Notice
        heading="h1"
        title={notFound ? 'Такого товару немає' : 'Не вдалося завантажити товар'}
        action={
          <Link to="/" className="btn btn-primary">
            До стрічки знижок
          </Link>
        }
      >
        {notFound ? 'Можливо, посилання застаріло.' : 'Перевірте з’єднання та спробуйте ще раз.'}
      </Notice>
    )
  }

  return <ProductBody product={product.data} shopOrder={shopOrder} dataDay={dataDay} />
}
