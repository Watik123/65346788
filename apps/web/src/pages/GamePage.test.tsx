import type { GameResponse, GameRoundDto } from '@znyzhky/shared'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { answerRound, startGame, type GameSave } from '../lib/game'

const gameMock = vi.fn()
vi.mock('../api/client', () => ({ isStaticMode: false, ApiRequestError: class extends Error {}, api: { game: () => gameMock() } }))

import { GamePage } from './GamePage'

const round = (id: number, real: boolean): GameRoundDto => ({
  id, name: `Товар ${id}`, brand: 'Sony', category: { slug: 'navushnyky', name: 'Навушники' }, imageUrl: 'https://img.example/1.jpg', price: 1000, oldPrice: 2000, claimedPercent: 50,
  real, kind: real ? 'drop' : 'flat', days: 45, low: 1000, high: real ? 2000 : 1000, usual: real ? 2000 : 1000, sinceDays: 5, history: real ? [2000, 2000, 1000] : [1000, 1000, 1000],
})
const GAME: GameResponse = { day: '2026-12-22', prevDay: '2026-12-21', number: 2, rounds: [round(1, true), round(2, false), round(3, false)] }

const show = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <GamePage />
      </MemoryRouter>
    </QueryClientProvider>,
  )

beforeEach(() => {
  localStorage.clear()
  gameMock.mockResolvedValue(GAME)
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
})

describe('GamePage', () => {
  it('гра від першого товару до результату', async () => {
    show()
    await userEvent.click(await screen.findByRole('button', { name: 'Знижка' }))
    expect(screen.getByRole('status').textContent).toContain('Вгадано! Це справжня знижка')
    await userEvent.click(screen.getByRole('button', { name: 'Далі' }))
    await userEvent.click(screen.getByRole('button', { name: 'Знижка' }))
    expect(screen.getByRole('status').textContent).toContain('Мимо. Це наїбалово')
    expect(screen.getByText(/Ціна та сама вже 45 днів/)).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Далі' }))
    fireEvent.keyDown(window, { key: 'ArrowLeft' })
    await userEvent.click(screen.getByRole('button', { name: 'Показати результат' }))
    expect(screen.getAllByLabelText('вгадано')).toHaveLength(2)
    expect(screen.getByText(/Серія: 1 день/)).toBeTruthy()
    // Показуємо лише справжні знижки, дуті купувати не радимо
    expect(screen.getByRole('link', { name: 'Товар 1' })).toBeTruthy()
    expect(screen.queryByRole('link', { name: 'Товар 2' })).toBeNull()
  })

  it('після перезавантаження продовжує з того самого місця', async () => {
    show()
    await userEvent.click(await screen.findByRole('button', { name: 'Знижка' }))
    cleanup()
    show()
    expect(await screen.findByText('Товар 2')).toBeTruthy()
    expect(screen.queryByText('Товар 1')).toBeNull()
  })

  it('без товарів каже, що гри немає', async () => {
    gameMock.mockResolvedValue({ ...GAME, rounds: [] })
    show()
    expect(await screen.findByText('Сьогодні гри немає')).toBeTruthy()
  })
})

describe('серія днів', () => {
  const play = (s: GameSave) => [true, true, true].reduce(answerRound, s)
  const on = (day: string, prevDay: string): GameResponse => ({ ...GAME, day, prevDay })

  it('росте щодня, переживає день без даних і рветься через пропуск', () => {
    const d1 = play(startGame(on('2026-12-21', '2026-12-20'), null))
    expect(d1.streak).toBe(1)
    // 22 грудня збору цін не було: попередня гра — 21-ше
    const d2 = play(startGame(on('2026-12-23', '2026-12-21'), d1))
    expect(d2.streak).toBe(2)
    const d3 = startGame(on('2026-12-25', '2026-12-24'), d2)
    expect(d3).toMatchObject({ streak: 0, bestStreak: 2, answers: [] })
  })

  it('дограну сьогодні десятку двічі не зараховує', () => {
    const done = play(startGame(GAME, null))
    expect(startGame(GAME, done).answers).toHaveLength(3)
    expect(answerRound(done, true)).toBe(done)
  })
})
