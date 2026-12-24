import type { VideosResponse } from '@znyzhky/shared'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const videosMock = vi.fn()
vi.mock('../api/client', () => ({ isStaticMode: true, ApiRequestError: class extends Error {}, api: { videos: () => videosMock() } }))

import { VideoPage } from './VideoPage'

const DATA: VideosResponse = {
  day: '2026-12-23',
  videos: [
    { file: 'data/video/2026-12-23-1.mp4', poster: 'data/video/2026-12-23-1.jpg', productId: 1, name: 'Смартфон', real: false, caption: 'Підпис один', bytes: 1024 * 1024 },
    { file: 'data/video/2026-12-23-2.mp4', poster: 'data/video/2026-12-23-2.jpg', productId: 2, name: 'Навушники', real: true, caption: 'Підпис два', bytes: 1.5 * 1024 * 1024 },
  ],
}
const show = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <VideoPage />
    </QueryClientProvider>,
  )

beforeEach(() => videosMock.mockResolvedValue(DATA))

describe('VideoPage', () => {
  it('дає завантажити кожен ролик і скопіювати його підпис', async () => {
    const user = userEvent.setup()
    show()
    const links = await screen.findAllByRole('link', { name: /Завантажити/ })
    expect(links.map((a) => [a.getAttribute('href'), a.getAttribute('download')])).toEqual(DATA.videos.map((v) => [v.file, v.file.split('/').pop()]))
    expect(links[1]?.textContent).toContain('1,5 МБ')
    await user.click(screen.getAllByRole('button', { name: 'Скопіювати підпис' })[1] as HTMLElement)
    expect(await screen.findByText('Підпис скопійовано')).toBeTruthy()
    expect(await navigator.clipboard.readText()).toBe('Підпис два')
  })

  it('каже, якщо роликів сьогодні немає', async () => {
    videosMock.mockResolvedValue({ day: null, videos: [] })
    show()
    expect(await screen.findByText('Сьогодні роликів немає')).toBeTruthy()
  })
})
