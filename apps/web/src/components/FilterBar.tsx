import type { FeedFacets, FiltersResponse, ModelFacetDto } from '@znyzhky/shared'
import { toggle, type FeedFilters, type FilterChange } from '../lib/feed-params'
import { PickList, PickPopover, type PickOption } from './PickList'
import { Select } from './Select'

export const DISCOUNT_OPTIONS = [0, 10, 15, 20]
export const RATING_OPTIONS = [0, 4, 4.5, 4.8]

/** Бренд біля моделі зайвий, коли вибрано рівно один бренд */
export const modelOptions = (models: ModelFacetDto[] | undefined, brands: string[]): PickOption[] =>
  (models ?? []).map((m) => ({ key: m.key, label: m.label, count: m.count, hint: brands.length === 1 ? undefined : m.brand }))

interface Props {
  filters: FeedFilters
  data: FiltersResponse | undefined
  facets: FeedFacets | undefined
  onChange: (change: FilterChange) => void
}

/** Бренд, модель, знижка й оцінка над стрічкою: на комп'ютері завжди на видноті, без гортання бічної панелі */
export function FilterBar({ filters, data, facets, onChange }: Props) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <PickPopover label="Бренд" count={filters.brands.length}>
        <PickList options={facets?.brands ?? []} selected={filters.brands} onToggle={(key) => onChange(toggle('brands', key))} searchLabel="Знайти бренд" />
      </PickPopover>
      <PickPopover label="Модель" count={filters.models.length}>
        <PickList options={modelOptions(facets?.models, filters.brands)} selected={filters.models} onToggle={(key) => onChange(toggle('models', key))} searchLabel="Знайти модель" />
      </PickPopover>
      <Select aria-label="Мінімальна знижка" value={filters.minDiscount ?? 0} onChange={(e) => onChange({ minDiscount: Number(e.target.value) || undefined })} active={Boolean(filters.minDiscount)}>
        {withCurrent(DISCOUNT_OPTIONS, filters.minDiscount).map((v) => (
          <option key={v} value={v} disabled={v > 0 && data !== undefined && v > data.maxDiscountPercent}>
            {v === 0 ? 'Будь-яка знижка' : `Знижка від ${v}%`}
          </option>
        ))}
      </Select>
      <Select aria-label="Мінімальна оцінка" value={filters.minRating ?? 0} onChange={(e) => onChange({ minRating: Number(e.target.value) || undefined })} active={Boolean(filters.minRating)}>
        {withCurrent(RATING_OPTIONS, filters.minRating).map((v) => (
          <option key={v} value={v}>
            {v === 0 ? 'Будь-яка оцінка' : `Оцінка від ${String(v).replace('.', ',')}`}
          </option>
        ))}
      </Select>
    </div>
  )
}

/** Значення з посилання (наприклад, 12%) може не бути серед готових: тоді додаємо його в список */
const withCurrent = (options: number[], value: number | undefined) => (value && !options.includes(value) ? [...options, value].sort((a, b) => a - b) : options)
