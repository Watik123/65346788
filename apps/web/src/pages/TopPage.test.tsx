import type { FeedItemDto } from '@znyzhky/shared'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { makeItem } from '../test/fixtures'

const dealsMock = vi.fn()
vi.mock('../api/client', () => ({ isStaticMode: false, ApiRequestError: class extends Error {}, api: { deals: () => dealsMock() } }))

import { TopShelf } from '../components/TopShelf'
import { TopPage } from './TopPage'

const good = (id: number, name: string, brand: string, price: number, over: Partial<FeedItemDto> = {}) =>
  makeItem(id, { name, brand, imageUrl: 'https://img.example/1.jpg', category: { slug: 'navushnyky', name: 'Навушники' }, bestPrice: price, basePrice: price * 1.5, discountPercent: 33.3, discountAmount: price / 2, sparkline: [...Array<number>(27).fill(price * 1.5), price], ...over })
const DEALS = [good(1, 'Навушники Redmi Buds 6', 'Redmi', 900), good(2, 'Гарнітура HyperX Cloud III', 'HyperX', 3700), good(3, 'Навушники Sony WH-CH720N', 'Sony', 2800), good(4, 'Навушники Sony WH-1000XM6', 'Sony', 14000)]

const show = (el: React.ReactElement, url = '/top') =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[url]}>{el}</MemoryRouter>
    </QueryClientProvider>,
  )

describe('TopPage', () => {
  it('показує добірку до 5 000 ₴ і звужує її за бюджетом', async () => {
    dealsMock.mockResolvedValue(DEALS)
    show(<TopPage />)
    expect(await screen.findAllByRole('article')).toHaveLength(3)
    expect(screen.queryByText('Навушники Sony WH-1000XM6')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: /1\s000/ }))
    expect(screen.getAllByRole('article')).toHaveLength(1)
    expect(screen.getByRole('link', { name: 'Навушники Redmi Buds 6' })).toBeTruthy()
  })

  it('порожня добірка каже про це прямо', async () => {
    dealsMock.mockResolvedValue([])
    show(<TopPage />, '/top?max=2000')
    expect(await screen.findByText(/нічого вартого уваги/)).toBeTruthy()
  })
})

describe('TopShelf', () => {
  it('веде на товари й на весь топ', async () => {
    dealsMock.mockResolvedValue(DEALS)
    show(<TopShelf />, '/')
    expect(await screen.findByRole('link', { name: 'Увесь топ' })).toBeTruthy()
    expect(screen.getAllByRole('listitem')).toHaveLength(3)
  })
})
