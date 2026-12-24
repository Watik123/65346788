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

/**
 * Фото товару на світлій плитці: біле тло знімка з нею зливається. Немає фото або воно не завантажилось
 * (магазин прибрав його, мережа) — спокійна заглушка зі значком категорії замість битої картинки.
 */
export function Media({ imageUrl, alt, categorySlug, brand, className = '', pad = 'p-[8%]' }: Props) {
  const [failed, setFailed] = useState<string | null>(null)
  if (imageUrl && failed !== imageUrl) {
    return (
      <div className={`stage overflow-hidden ${className}`}>
        {/* Без адреси нашого сайту в запиті: частина магазинів не віддає фото «чужим» сторінкам */}
        <img
          src={imageUrl}
          alt={alt}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          className={`size-full object-contain transition-transform duration-500 ease-(--ease-out-soft) group-hover:scale-[1.05] ${pad}`}
          onError={() => setFailed(imageUrl)}
        />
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
