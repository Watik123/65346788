import { useState } from 'react'
import { CategoryIcon } from './icons'

interface Props {
  imageUrl: string | null
  alt: string
  categorySlug: string
  brand: string
  className?: string
  /** Поля навколо товару: у маленьких плитках менші */
  pad?: string
}

/** Ябко знімає товари на темному. На світлій плитці такий знімок виглядає чорним квадратом, тож плитка бере колір самого фото */
export const hasOwnBack = (imageUrl: string) => imageUrl.startsWith('https://img.jabko.ua/')

interface PhotoProps {
  src: string
  alt: string
  /** Поля навколо товару */
  pad: string
  /** Те саме для знімка на власному тлі: частина полів уже є на самому фото */
  ownPad?: string
  lazy?: boolean
  zoom?: boolean
  onError: () => void
}

/** Знімок на всю плитку (клас stage): біле тло з нею зливається, а власне тло фото заливає її цілком */
export function Photo({ src, alt, pad, ownPad = 'p-[4%]', lazy = false, zoom = false, onError }: PhotoProps) {
  // Без адреси нашого сайту в запиті: частина магазинів не віддає фото «чужим» сторінкам
  const common = { src, loading: lazy ? 'lazy' : 'eager', decoding: 'async', referrerPolicy: 'no-referrer', draggable: false } as const
  const own = hasOwnBack(src)
  const img = <img {...common} alt={alt} onError={onError} className={`size-full object-contain ${zoom ? 'transition-transform duration-500 ease-(--ease-out-soft) group-hover:scale-[1.05]' : ''} ${own ? `relative ${ownPad}` : pad}`} />
  if (!own) return img
  return (
    <div className="own-back absolute inset-0 overflow-hidden">
      {/* Те саме фото, збільшене так, що плитку вкриває його куток, тобто саме тло */}
      <img {...common} alt="" className="absolute inset-0 size-full origin-[1%_1%] scale-[30] object-cover object-left-top" />
      {img}
    </div>
  )
}

/**
 * Фото товару на світлій плитці: біле тло знімка з нею зливається. Немає фото або воно не завантажилось
 * (магазин прибрав його, мережа) — спокійна заглушка зі значком категорії замість битої картинки.
 */
export function Media({ imageUrl, alt, categorySlug, brand, className = '', pad = 'p-[8%]' }: Props) {
  const [failed, setFailed] = useState<string | null>(null)
  if (imageUrl && failed !== imageUrl) {
    return (
      <div className={`stage relative overflow-hidden ${className}`}>
        <Photo src={imageUrl} alt={alt} pad={pad} lazy zoom onError={() => setFailed(imageUrl)} />
      </div>
    )
  }
  return (
    <div className={`stage @container relative grid place-items-center overflow-hidden ${className}`} role="img" aria-label={`${brand}: фото відсутнє`}>
      <CategoryIcon slug={categorySlug} strokeWidth={1.1} className="size-[38%] opacity-50" />
      <span className="absolute inset-x-0 bottom-[7%] hidden truncate px-3 text-center text-xs font-medium @min-[7rem]:block">{brand}</span>
    </div>
  )
}
