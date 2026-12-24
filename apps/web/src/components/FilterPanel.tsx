import { formatNumber, type CategoryNodeDto, type FeedFacets, type FiltersResponse } from '@znyzhky/shared'
import { useState } from 'react'
import { toggle, type FeedFilters, type FilterChange } from '../lib/feed-params'
import { Checkbox } from './Checkbox'
import { Chip } from './Chip'
import { DISCOUNT_OPTIONS, modelOptions, RATING_OPTIONS } from './FilterBar'
import { ChevronDownIcon } from './icons'
import { PickList } from './PickList'
import { PriceRange } from './PriceRange'

interface Props {
  filters: FeedFilters
  data: FiltersResponse | undefined
  onChange: (change: FilterChange) => void
  onReset: () => void
  activeCount: number
  facets?: FeedFacets | undefined
  /**
   * Усі фільтри, найкоротші зверху: для панелі на телефоні (заголовок у неї вже свій). Без full —
   * бічна панель на комп'ютері: лише категорії й магазини, решта стоїть над стрічкою (FilterBar).
   */
  full?: boolean
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="min-w-0 border-0 p-0">
      <legend className="mb-2 text-base font-semibold text-ink">{title}</legend>
      {children}
    </fieldset>
  )
}

/**
 * Категорії з кількістю знижок за рештою вибраних фільтрів (вибрано ASUS — скільки знижок ASUS у кожній).
 * Поки цих даних немає, лишаються загальні числа.
 */
function countCategories(nodes: CategoryNodeDto[], counts: FeedFacets['categories'] | undefined): CategoryNodeDto[] {
  if (!counts) return nodes
  return nodes.map((n) => {
    const children = countCategories(n.children, counts)
    return { ...n, children, dealCount: (counts[n.slug] ?? 0) + children.reduce((sum, c) => sum + c.dealCount, 0) }
  })
}

/** Рядок категорії: вибраний чорний, як і все вибране на сайті */
const rowClass = (selected: boolean) =>
  `flex min-h-9 w-full items-center justify-between gap-2 rounded-[0.6rem] px-3 text-left text-[0.95rem] transition-colors ${selected ? 'bg-ink font-medium text-canvas' : 'text-ink-2 hover:bg-surface-2 hover:text-ink'}`

const countClass = (selected: boolean) => `text-[0.8rem] ${selected ? 'opacity-70' : 'text-ink-3'}`

function CategoryRow({ node, depth, selected, onSelect }: { node: CategoryNodeDto; depth: number; selected: string | undefined; onSelect: (slug: string | undefined) => void }) {
  const isSelected = selected === node.slug
  return (
    <>
      <li>
        <button
          type="button"
          onClick={() => onSelect(isSelected ? undefined : node.slug)}
          aria-pressed={isSelected}
          className={`${rowClass(isSelected)} ${depth === 0 && !isSelected ? 'font-medium text-ink!' : ''}`}
          style={{ paddingLeft: `${0.75 + depth * 0.9}rem` }}
        >
          <span className="truncate">{node.name}</span>
          <span className={countClass(isSelected)}>{formatNumber(node.dealCount)}</span>
        </button>
      </li>
      {/* Категорії без жодної знижки не показуємо: вибір такої дав би порожню стрічку. Усі категорії є в каталозі */}
      {node.children
        .filter((c) => c.dealCount > 0 || c.slug === selected)
        .map((c) => (
          <CategoryRow key={c.slug} node={c} depth={depth + 1} selected={selected} onSelect={onSelect} />
        ))}
    </>
  )
}

/** Розділ, згорнутий до заголовка: довгі списки брендів і моделей не мають відсувати решту фільтрів */
function Fold({ title, count, children }: { title: string; count: number; children: React.ReactNode }) {
  const [open, setOpen] = useState(count > 0)
  return (
    <details className="group border-b border-line first:border-t" open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary className="flex min-h-13 cursor-pointer list-none items-center justify-between text-base font-semibold text-ink [&::-webkit-details-marker]:hidden">
        <span className="flex items-center gap-2">
          {title}
          {count > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-md bg-ink px-1.5 text-xs font-bold text-canvas">{count}</span>}
        </span>
        <ChevronDownIcon size={18} className="text-ink-3 transition-transform group-open:rotate-180" />
      </summary>
      <div className="pb-4">{children}</div>
    </details>
  )
}

export function FilterPanel({ filters, data, onChange, onReset, activeCount, facets, full = false }: Props) {
  const categories = data && countCategories(data.categories, facets?.categories)
  const shops = data?.shops.map((s) => (facets ? { ...s, dealCount: facets.shops[s.slug] ?? 0 } : s))

  return (
    <div className="flex flex-col gap-7">
      <div className={`flex min-h-11 items-center ${full ? '-mb-7 justify-end' : '-mb-3 justify-between'} ${full && activeCount === 0 ? 'hidden' : ''}`}>
        {!full && <h2 className="display text-[1.35rem]">Фільтри</h2>}
        {activeCount > 0 && (
          <button type="button" onClick={onReset} className="link text-sm">
            Скинути ({activeCount})
          </button>
        )}
      </div>

      {full && (
        <>
          <Section title="Ціна">
            <PriceRange min={filters.minPrice} max={filters.maxPrice} range={facets?.priceRange} onChange={onChange} />
          </Section>

          <div>
            <Fold title="Бренд" count={filters.brands.length}>
              <PickList options={facets?.brands ?? []} selected={filters.brands} onToggle={(key) => onChange(toggle('brands', key))} searchLabel="Знайти бренд" />
            </Fold>
            <Fold title="Модель" count={filters.models.length}>
              <PickList options={modelOptions(facets?.models, filters.brands)} selected={filters.models} onToggle={(key) => onChange(toggle('models', key))} searchLabel="Знайти модель" />
            </Fold>
          </div>

          <Section title="Мінімальна знижка">
            <div className="flex flex-wrap gap-2">
              {DISCOUNT_OPTIONS.map((v) => (
                <Chip
                  key={v}
                  selected={(filters.minDiscount ?? 0) === v}
                  onClick={() => onChange({ minDiscount: v || undefined })}
                  disabled={v > 0 && data !== undefined && v > data.maxDiscountPercent}
                >
                  {v === 0 ? 'Будь-яка' : `від ${v}%`}
                </Chip>
              ))}
            </div>
          </Section>

          <Section title="Мінімальна оцінка">
            <div className="flex flex-wrap gap-2">
              {RATING_OPTIONS.map((v) => (
                <Chip key={v} selected={(filters.minRating ?? 0) === v} onClick={() => onChange({ minRating: v || undefined })}>
                  {v === 0 ? 'Будь-яка' : `від ${String(v).replace('.', ',')}`}
                </Chip>
              ))}
            </div>
          </Section>
        </>
      )}

      <Section title="Категорія">
        <ul className="flex flex-col gap-0.5">
          <li>
            <button
              type="button"
              onClick={() => onChange({ category: undefined })}
              aria-pressed={!filters.category}
              className={rowClass(!filters.category)}
            >
              Усі категорії
              {categories && <span className={countClass(!filters.category)}>{formatNumber(categories.reduce((sum, c) => sum + c.dealCount, 0))}</span>}
            </button>
          </li>
          {categories
            ?.filter((c) => c.dealCount > 0 || c.slug === filters.category || c.children.some((ch) => ch.slug === filters.category))
            .map((c) => (
              <CategoryRow key={c.slug} node={c} depth={0} selected={filters.category} onSelect={(category) => onChange({ category })} />
            ))}
        </ul>
      </Section>

      <Section title="Магазин">
        <p className="-mt-1 mb-2 text-[0.8rem] leading-snug text-ink-3">Товар, що є в наявності в обраному магазині</p>
        <ul className="flex flex-col gap-0.5">
          {shops
            ?.filter((s) => s.dealCount > 0 || filters.shops.includes(s.slug))
            .map((s) => {
            const checked = filters.shops.includes(s.slug)
            return (
              <li key={s.slug}>
                <label className={`flex min-h-9 cursor-pointer items-center gap-3 rounded-[0.6rem] px-3 text-[0.95rem] transition-colors hover:bg-surface-2 hover:text-ink ${checked ? 'font-medium text-ink' : 'text-ink-2'}`}>
                  <Checkbox checked={checked} onChange={() => onChange(toggle('shops', s.slug))} />
                  <span className="flex-1 truncate">{s.name}</span>
                  <span className={countClass(false)}>{formatNumber(s.dealCount)}</span>
                </label>
              </li>
            )
          })}
        </ul>
      </Section>

    </div>
  )
}
