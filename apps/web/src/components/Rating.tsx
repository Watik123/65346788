import { formatRating, formatReviews } from '@znyzhky/shared'
import { StarIcon } from './icons'

/** Оцінка з кількістю відгуків. У картці (quiet) товар без відгуків не каже про це видимим текстом */
export function Rating({ rating, reviewCount, quiet = false }: { rating: number | null; reviewCount: number; quiet?: boolean }) {
  if (rating === null || reviewCount <= 0) return <span className={quiet ? 'sr-only' : 'text-ink-3'}>Немає відгуків</span>
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap">
      <StarIcon size={13} className="text-ink" aria-label="Оцінка" />
      <span className="font-semibold text-ink">{formatRating(rating)}</span>
      <span className={quiet ? 'sr-only' : 'text-ink-3'}>{formatReviews(reviewCount)}</span>
    </span>
  )
}
