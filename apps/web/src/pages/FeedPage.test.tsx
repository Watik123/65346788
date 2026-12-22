import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { FACETS, FILTERS, makeFeed, makeItem } from '../test/fixtures'

const feedMock = vi.fn()
const facetsMock = vi.fn()
vi.mock('../api/client', () => ({
  isStaticMode: false,
  ApiRequestError: class extends Error {},
  api: { deals: async () => [], feed: (q: unknown) => feedMock(q), filters: async () => FILTERS, facets: (q: unknown) => facetsMock(q) },
}))

import { FeedPage } from './FeedPage'

function renderPage(url = '/') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[url]}>
        <FeedPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

const lastQuery = () => feedMock.mock.calls.at(-1)?.[0]

beforeEach(() => {
  feedMock.mockReset()
  facetsMock.mockReset()
  facetsMock.mockResolvedValue(FACETS)
  feedMock.mockResolvedValue(makeFeed([makeItem(1), makeItem(2)], { total: 17, pages: 2 }))
})

describe('FeedPage', () => {
  it('показує кількість знижок і картки', async () => {
    renderPage()
    expect(await screen.findByText('17 знижок')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Телевізор Samsung 1' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Телевізор Samsung 2' })).toBeTruthy()
    expect(lastQuery()).toMatchObject({ sort: 'hot', page: 1, limit: 12 })
  })

  it('читає фільтри з посилання', async () => {
    renderPage('/?category=televizory&shop=alfa&minDiscount=15&sort=price&page=2')
    await screen.findByText('17 знижок')
    // Номер сторінки зі старого посилання не важить: стрічка починається згори
    expect(lastQuery()).toMatchObject({ category: 'televizory', shop: ['alfa'], minDiscount: 15, sort: 'price', page: 1 })
    expect(screen.getByRole('button', { name: 'Прибрати фільтр: Телевізори' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Прибрати фільтр: знижка від 15%' })).toBeTruthy()
  })

  it('вибір мінімальної знижки перезапитує стрічку з першої сторінки', async () => {
    renderPage('/?page=2')
    await screen.findByText('17 знижок')
    await userEvent.selectOptions(screen.getByLabelText('Мінімальна знижка'), '15')
    await waitFor(() => expect(lastQuery()).toMatchObject({ minDiscount: 15, page: 1 }))
  })

  it('зміна сортування скидає сторінку', async () => {
    renderPage('/?page=2')
    await screen.findByText('17 знижок')
    await userEvent.selectOptions(screen.getByLabelText('Сортувати'), 'price')
    await waitFor(() => expect(lastQuery()).toMatchObject({ sort: 'price', page: 1 }))
  })

  it('«Показати ще» довантажує наступні знижки й додає їх до показаних', async () => {
    feedMock.mockImplementation(async (q: { page: number }) =>
      q.page === 1 ? makeFeed([makeItem(1), makeItem(2)], { total: 3, pages: 2, page: 1 }) : makeFeed([makeItem(3)], { total: 3, pages: 2, page: 2 }),
    )
    renderPage()
    await screen.findByRole('link', { name: 'Телевізор Samsung 2' })
    expect(screen.queryByRole('link', { name: 'Телевізор Samsung 3' })).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Показати ще (лишилось 1)' }))
    expect(await screen.findByRole('link', { name: 'Телевізор Samsung 3' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Телевізор Samsung 1' })).toBeTruthy()
    expect(lastQuery()).toMatchObject({ page: 2 })
    await waitFor(() => expect(screen.queryByRole('button', { name: /Показати ще/ })).toBeNull())
  })

  it('вибір магазину додає його до фільтра', async () => {
    renderPage()
    await screen.findByText('17 знижок')
    await userEvent.click((await screen.findAllByRole('checkbox', { name: /Альфа/ }))[0] as HTMLElement)
    await waitFor(() => expect(lastQuery()).toMatchObject({ shop: ['alfa'] }))
  })

  it('ціна над стрічкою: значення застосовується після Enter', async () => {
    renderPage()
    await screen.findByText('17 знижок')
    await userEvent.type(screen.getByLabelText('Ціна до'), '15000{Enter}')
    await waitFor(() => expect(lastQuery()).toMatchObject({ maxPrice: 15000 }))
  })

  it('бренд вибирається зі списку з пошуком, Esc закриває список', async () => {
    renderPage()
    await screen.findByText('17 знижок')
    await userEvent.click(screen.getByRole('button', { name: 'Бренд' }))
    await userEvent.type(screen.getByLabelText('Знайти бренд'), 'sam')
    expect(screen.queryByRole('checkbox', { name: /LG/ })).toBeNull()
    await userEvent.click(screen.getByRole('checkbox', { name: /Samsung/ }))
    await waitFor(() => expect(lastQuery()).toMatchObject({ brand: ['samsung'] }))
    expect(screen.getByRole('button', { name: 'Прибрати фільтр: Samsung' })).toBeTruthy()
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByLabelText('Знайти бренд')).toBeNull()
  })

  it('модель шукається разом із брендом, у чіпі видно обох', async () => {
    renderPage()
    await screen.findByText('17 знижок')
    await userEvent.click(screen.getByRole('button', { name: 'Модель' }))
    await userEvent.type(screen.getByLabelText('Знайти модель'), 'lg oled 55')
    await userEvent.click(screen.getByRole('checkbox', { name: /OLED55B6/ }))
    await waitFor(() => expect(lastQuery()).toMatchObject({ model: ['lg.oled55b6'] }))
    expect(screen.getByRole('button', { name: 'Прибрати фільтр: LG OLED55B6' })).toBeTruthy()
  })

  it('числа біля категорій і магазинів змінюються разом із брендом, порожні зникають', async () => {
    facetsMock.mockImplementation(async (q: { brand?: string[] }) => (q.brand ? { ...FACETS, categories: { televizory: 1 }, shops: { zeta: 1 } } : FACETS))
    renderPage()
    expect(await screen.findByRole('button', { name: /^Телевізори\s*3$/ })).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Бренд' }))
    await userEvent.click(screen.getByRole('checkbox', { name: /Samsung/ }))
    expect(await screen.findByRole('button', { name: /^Телевізори\s*1$/ })).toBeTruthy()
    expect(screen.getByRole('button', { name: /^Електроніка\s*1$/ })).toBeTruthy()
    expect(screen.queryByRole('button', { name: /^Смартфони/ })).toBeNull()
    expect(screen.queryByRole('checkbox', { name: /Альфа/ })).toBeNull()
  })

  it('чіп фільтра прибирає його', async () => {
    renderPage('/?minDiscount=15')
    await screen.findByText('17 знижок')
    await userEvent.click(screen.getByRole('button', { name: 'Прибрати фільтр: знижка від 15%' }))
    await waitFor(() => expect(lastQuery().minDiscount).toBeUndefined())
  })

  it('порожній результат пропонує скинути фільтри', async () => {
    feedMock.mockResolvedValue(makeFeed([], { total: 0 }))
    renderPage('/?minDiscount=20')
    expect(await screen.findByText('За цими фільтрами нічого не знайшлося')).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Скинути фільтри' }))
    await waitFor(() => expect(lastQuery().minDiscount).toBeUndefined())
  })

  it('без фільтрів і без знижок пояснює, що історії цін ще замало, а не радить скинути фільтри', async () => {
    feedMock.mockResolvedValue(makeFeed([], { total: 0 }))
    renderPage('/')
    expect(await screen.findByText('Перевірених знижок поки немає')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Скинути фільтри' })).toBeNull()
  })

  it('помилка завантаження дає зрозуміле повідомлення й повтор', async () => {
    feedMock.mockRejectedValueOnce(new Error('offline'))
    renderPage()
    expect(await screen.findByText('Не вдалося завантажити стрічку')).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Спробувати ще раз' }))
    expect(await screen.findByText('17 знижок')).toBeTruthy()
  })

  it('кнопка «Фільтри» на телефоні відкриває панель, Esc закриває', async () => {
    renderPage()
    await screen.findByText('17 знижок')
    await userEvent.click(screen.getByRole('button', { name: /^Фільтри/ }))
    expect(screen.getByRole('dialog', { name: 'Фільтри' })).toBeTruthy()
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
