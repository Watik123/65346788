import { mkdtempSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { importDataStore } from '../cli/data-import'
import { recomputeDeals } from '../jobs/recompute-deals'
import { toRecord, writeJsonl } from '../scraping/datastore'
import type { ParsedProduct } from '../scraping/types'
import { createTempDb } from '../test-utils/temp-db'
import { getGame, judge, queueForDay, type PriceDay } from './game'
import { getVideoPlan } from './video'

/** Ціни підряд: [[1000, 40], [800, 5]] — сорок днів по 1000, тоді п'ять по 800 */
const days = (...parts: [number, number][]): PriceDay[] => parts.flatMap(([price, n]) => Array<number>(n).fill(price)).map((price, day) => ({ day, price }))
const max = (p: PriceDay[]) => Math.max(...p.map((x) => x.price))

describe('judge: у гру йдуть лише очевидні випадки', () => {
  it('ціна стоїть на місці, а закреслена з неба', () => {
    const p = days([999, 45])
    expect(judge(999, 2199, p, 999, false)).toMatchObject({ real: false, kind: 'flat', days: 45, sinceDays: 45 })
  })

  it('дешевше бувало, дорожче — ні', () => {
    const p = days([899, 20], [999, 25])
    expect(judge(999, 1499, p, 999, false)).toMatchObject({ real: false, kind: 'was_lower', low: 899 })
  })

  it('підняли на тиждень і «знизили»', () => {
    const p = days([5999, 30], [7999, 7], [5999, 5])
    expect(judge(5999, 12999, p, max(p), false)).toMatchObject({ real: false, kind: 'raised', high: 7999 })
  })

  it('справжня: довго коштувало дорожче, закреслена близька до правди', () => {
    const p = days([1778, 40], [999, 5])
    expect(judge(999, 1778, p, 1778, true)).toMatchObject({ real: true, kind: 'drop', usual: 1778, sinceDays: 5 })
  })

  it('сумнівне пропускає', () => {
    // Десь на ринку закреслена ціна все ж була
    expect(judge(999, 1499, days([999, 45]), 1499, false)).toBeNull()
    // Замало історії
    expect(judge(999, 1499, days([999, 20]), 999, false)).toBeNull()
    // Знижка справжня, але закреслили набагато більше, ніж товар коштував
    expect(judge(999, 2999, days([1400, 40], [999, 5]), 1400, true)).toBeNull()
    // Дешево вже більшу частину часу: «звичною» дорожчу ціну не назвеш
    expect(judge(999, 1499, days([1499, 10], [999, 35]), 1499, true)).toBeNull()
    // Ціна довго була вищою, тож «дутою» знижку не назвеш
    expect(judge(999, 1999, days([1400, 30], [999, 15]), 1400, false)).toBeNull()
  })

  it('пропущені доби графік заповнює попередньою ціною', () => {
    const p = days([1778, 40], [999, 5]).filter((x) => x.day !== 10)
    expect(judge(999, 1778, p, 1778, true)?.history).toHaveLength(45)
  })
})

describe('queueForDay', () => {
  it('того самого дня порядок однаковий, а сусідні дні не повторюються', () => {
    const items = Array.from({ length: 200 }, (_, i) => ({ id: i * 7919 + 13 }))
    const first = queueForDay(items, 20000, 12).slice(0, 5)
    expect(queueForDay([...items].reverse(), 20000, 12).slice(0, 5)).toEqual(first)
    const seen = new Set(first.map((x) => x.id))
    for (let d = 1; d < 8; d++) for (const x of queueForDay(items, 20000 + d, 12).slice(0, 5)) expect(seen.has(x.id)).toBe(false)
  })
})

describe('getGame', () => {
  it('складає десятку зі справжніх і дутих знижок; те саме щоразу', async () => {
    const db = createTempDb()
    const root = mkdtempSync(path.join(os.tmpdir(), 'game-'))
    try {
      const brands = ['Sony', 'JBL', 'Philips', 'Braun', 'Tefal', 'Xiaomi', 'Samsung', 'LG']
      const cats = ['navushnyky', 'portatyvna-akustyka', 'feny', 'elektrobrytvy', 'aerohryli', 'smart-hodynnyky', 'planshety', 'televizory']
      const item = (i: number, price: number): ParsedProduct => ({
        externalId: String(i), url: `https://ktc.example/${i}`, name: `Товар ${brands[i % 8]} Model${i}X (AB-1234${i})`, brand: brands[i % 8] as string, modelCode: null, ean: null, categorySlug: cats[i % 8] as string,
        imageUrl: `https://img.example/${i}.jpg`, price, oldPrice: 2000, inStock: true, rating: null, reviewCount: 0, raw: null,
      })
      for (let d = 0; d < 45; d++) {
        const day = new Date(Date.UTC(2026, 10, 7 + d)).toISOString().slice(0, 10)
        // 0–7 подешевшали п'ять днів тому, 8–15 завжди коштували 1200
        writeJsonl(path.join(root, `prices/${day}/ktc.jsonl`), Array.from({ length: 16 }, (_, i) => toRecord(item(i, i < 8 && d < 40 ? 2000 : 1200), 'ktc', day)))
      }
      await importDataStore(db.prisma, root)
      await recomputeDeals(db.prisma, { today: new Date('2026-12-21T00:00:00Z') })
      const game = await getGame(db.prisma)
      expect(game).toMatchObject({ day: '2026-12-21', prevDay: '2026-12-20', number: 1 })
      expect(game.rounds).toHaveLength(10)
      const real = game.rounds.filter((r) => r.real)
      expect(real.length).toBeGreaterThanOrEqual(4)
      expect(real.length).toBeLessThanOrEqual(6)
      for (const r of game.rounds) {
        expect(r.real).toBe(r.history[0] === 2000)
        expect(r).toMatchObject({ price: 1200, oldPrice: 2000, claimedPercent: 40 })
        expect(r.name).not.toContain('AB-')
        expect(JSON.stringify(r)).not.toMatch(/ktc/i)
      }
      expect(await getGame(db.prisma)).toEqual(game)

      // Ролики: ті самі правила, але товари не з сьогоднішньої гри, щоб не видати її відповіді
      const plan = await getVideoPlan(db.prisma)
      expect(plan.day).toBe('2026-12-21')
      expect([plan.fake.length, plan.real.length].every((n) => n > 0 && n <= 12)).toBe(true)
      expect([...plan.fake, ...plan.real].filter((r) => game.rounds.some((g) => g.id === r.id))).toEqual([])
      expect(plan.fake[0]?.pages).toEqual([expect.stringMatching(/^https:\/\/ktc\.example\//)])
      expect(plan.fake.every((r) => !r.real) && plan.real.every((r) => r.real)).toBe(true)
    } finally {
      await db.cleanup()
      rmSync(root, { recursive: true, force: true })
    }
  }, 90_000)
})
