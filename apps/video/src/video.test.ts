import { videoCaption, type GameRoundDto } from '@znyzhky/shared'
import { describe, expect, it } from 'vitest'
import { sceneHtml } from './scene'
import { soundtrack } from './sound'
import { FPS, T } from './timeline'

const round = (over: Partial<GameRoundDto> = {}): GameRoundDto => ({
  id: 1, name: 'Навушники <Buds> "6" & Co', brand: 'Redmi', category: { slug: 'navushnyky', name: 'Навушники' }, imageUrl: 'https://img.shop.example/1.jpg', price: 999, oldPrice: 1778, claimedPercent: 43.8,
  real: true, kind: 'drop', days: 48, low: 999, high: 1778, usual: 1778, sinceDays: 2, history: [1778, 1778, 1778, 999, 999], ...over,
})
const scene = (r: GameRoundDto) => sceneHtml(r, '2026-12-23', 'data:image/png;base64,AA', '')

describe('сцена ролика', () => {
  it('показує товар, ціни, дату і факт; адреси магазину немає', () => {
    const html = scene(round())
    expect(html).toContain('Навушники &#60;Buds&#62;')
    expect(html).toContain('ціни на 23.12.2026')
    expect(html).toContain('Справжня знижка')
    expect(html.replace(/\s/g, ' ')).toContain('Зазвичай коштувало 1 778 ₴')
    expect(html).not.toContain('shop.example')
  })

  it('матюк лише із зірочкою', () => {
    const html = scene(round({ real: false, kind: 'flat', history: [999, 999, 999] }))
    expect(html).not.toMatch(/наїбал/i)
    expect(html.match(/наї<span class="star">\*<\/span>алово/g)?.length).toBe(3)
    expect(html).not.toMatch(/NaN|undefined|Infinity/)
  })

  it('кількість кадрів ціла, події йдуть по черзі', () => {
    expect(Number.isInteger(Math.round(T.end * FPS * 1000) / 1000)).toBe(true)
    const order = [0, T.question, ...T.count, T.reveal, T.stamp, T.fact, T.outro, T.end]
    expect([...order].sort((a, b) => a - b)).toEqual(order)
  })
})

describe('звук', () => {
  it('триває стільки ж, скільки відео, чутний і не перевантажений', () => {
    const wav = soundtrack(false)
    expect(wav.length).toBe(44 + Math.round(T.end * 44100) * 2)
    const peak = (from: number, to: number) => {
      let m = 0
      for (let i = Math.round(from * 44100); i < Math.round(to * 44100); i++) m = Math.max(m, Math.abs(wav.readInt16LE(44 + i * 2)))
      return m
    }
    expect(peak(0, T.end)).toBeLessThanOrEqual(32000)
    for (const at of [0, T.question, ...T.count, T.stamp, T.outro]) expect(peak(at, at + 0.2)).toBeGreaterThan(3000)
    expect(peak(T.end - 0.05, T.end)).toBeLessThan(600)
  })
})

describe('підпис', () => {
  it('не видає відповіді й не містить матюка', () => {
    expect(videoCaption(round())).toBe(videoCaption(round({ real: false, kind: 'flat' })))
    expect(videoCaption(round())).not.toMatch(/наїбал/i)
  })
})
