import { describe, expect, it } from 'vitest'
import { gameFact, gameShareText, gameTitle, type GameRoundDto } from './game'

const round = (over: Partial<GameRoundDto>): GameRoundDto => ({
  id: 1, name: 'Тример', brand: 'Rowenta', category: { slug: 'elektrobrytvy', name: 'Тримери' }, imageUrl: 'https://img.example/1.jpg',
  price: 999, oldPrice: 2199, claimedPercent: 54.6, real: false, kind: 'flat', days: 45, low: 999, high: 999, usual: 999, sinceDays: 45, history: [999, 999], ...over,
})
const plain = (s: string) => s.replace(/\s/g, ' ')

describe('Гра: тексти', () => {
  it('пояснює вирок лише тим, що видно з цін', () => {
    expect(plain(gameFact(round({})))).toBe('Ціна та сама вже 45 днів. Закреслених 2 199 ₴ за цей час не було жодного дня.')
    expect(plain(gameFact(round({ kind: 'was_lower', low: 899 })))).toContain('дешевше було: 899 ₴')
    expect(plain(gameFact(round({ kind: 'raised', high: 1299 })))).toContain('ненадовго підняли до 1 299 ₴')
    expect(plain(gameFact(round({ kind: 'drop', real: true, usual: 1998, sinceDays: 3 })))).toBe('Зазвичай коштувало 1 998 ₴. Тепер справді на 50% дешевше. Нова ціна тримається 3 дні.')
  })

  it('текст для чату показує результат, але не відповіді', () => {
    expect(gameShareText(7, [true, true, false, true, true], 'https://site.example/#/game')).toBe('Наїбалово чи знижка? №7\n4/5 · Майже не наїбеш\n🟩🟩🟥🟩🟩\nhttps://site.example/#/game')
    expect(gameTitle(10, 10)).toBe('Тебе не наїбеш')
    expect(gameTitle(0, 10)).toBe('Маркетологи тебе обожнюють')
  })
})
