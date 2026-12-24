import { mkdtempSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { toRecord, writeJsonl } from '../scraping/datastore'
import type { ParsedProduct } from '../scraping/types'
import { createTempDb } from '../test-utils/temp-db'
import { importDataStore, pickImage } from './data-import'

const tv = (imageUrl: string | null): ParsedProduct => ({
  externalId: '1',
  url: 'https://www.foxtrot.com.ua/uk/shop/tv.html',
  name: 'Телевізор LG 43UA75006LA',
  brand: 'LG',
  modelCode: '43UA75006LA',
  ean: null,
  categorySlug: 'televizory',
  imageUrl,
  price: 15000,
  oldPrice: null,
  inStock: true,
  rating: null,
  reviewCount: 0,
  raw: null,
})

describe('фото товару', () => {
  it('береться за найсвіжішою адресою: магазин перейменував файл, стара адреса вже не працює', async () => {
    const db = createTempDb()
    const root = mkdtempSync(path.join(os.tmpdir(), 'import-image-'))
    try {
      const days: [string, string | null][] = [
        ['2026-12-01', 'https://files.example/old.jpg'],
        ['2026-12-02', 'https://files.example/new.jpg'],
        // Фото того дня немає або це не фото: лишається останнє відоме
        ['2026-12-03', null],
        ['2026-12-04', 'file_0_177.pdf'],
      ]
      for (const [day, image] of days) writeJsonl(path.join(root, `prices/${day}/foxtrot.jsonl`), [toRecord(tv(image), 'foxtrot', day)])
      await importDataStore(db.prisma, root)
      expect(await db.prisma.product.findMany({ select: { imageUrl: true } })).toEqual([{ imageUrl: 'https://files.example/new.jpg' }])
    } finally {
      await db.cleanup()
      rmSync(root, { recursive: true, force: true })
    }
  }, 90_000)

  it('з кількох магазинів — той, де товар бачили останнім; серед рівних — адреса, що довше не змінювалась', () => {
    const gone = { shop: 'ktc', imageUrl: 'gone', imageSince: '2026-10-01', lastSeen: '2026-11-28' }
    const renamed = { shop: 'moyo', imageUrl: 'renamed', imageSince: '2026-12-10', lastSeen: '2026-12-21' }
    const stable = { shop: 'foxtrot', imageUrl: 'stable', imageSince: '2026-11-06', lastSeen: '2026-12-21' }
    const none = { shop: 'ttt', imageUrl: null, imageSince: '2026-10-01', lastSeen: '2026-12-21' }
    expect(pickImage([gone, none, renamed, stable])).toBe('stable')
    expect(pickImage([gone, none])).toBe('gone')
    expect(pickImage([none])).toBeNull()
  })

  it('фото Ябка на темному тлі — лише коли іншого свіжого немає', () => {
    const dark = { shop: 'jabko', imageUrl: 'dark', imageSince: '2026-10-01', lastSeen: '2026-12-21' }
    const light = { shop: 'ktc', imageUrl: 'light', imageSince: '2026-12-20', lastSeen: '2026-12-21' }
    const gone = { shop: 'ktc', imageUrl: 'gone', imageSince: '2026-10-01', lastSeen: '2026-11-28' }
    expect(pickImage([dark, light])).toBe('light')
    expect(pickImage([gone, dark])).toBe('dark')
  })
})
