import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Media } from './Media'

const show = (imageUrl: string | null) => render(<Media imageUrl={imageUrl} alt="Годинник" categorySlug="smart-hodynnyky" brand="Garmin" />)

describe('Media', () => {
  it('фото магазину показує як є', () => {
    const { container } = show('https://img.ktc.ua/1.jpg')
    expect(container.querySelectorAll('img')).toHaveLength(1)
    expect(screen.getByRole('img', { name: 'Годинник' }).getAttribute('src')).toBe('https://img.ktc.ua/1.jpg')
  })

  it('знімок Ябка на темному тлі заливає плитку тим самим фото, а для читача екрана лишається один', () => {
    const { container } = show('https://img.jabko.ua/1.webp')
    expect([...container.querySelectorAll('img')].map((i) => i.getAttribute('src'))).toEqual(['https://img.jabko.ua/1.webp', 'https://img.jabko.ua/1.webp'])
    expect(screen.getAllByRole('img')).toHaveLength(1)
  })

  it.each(['https://img.ktc.ua/1.jpg', 'https://img.jabko.ua/1.webp'])('не завантажилось — значок категорії замість битої картинки: %s', (url) => {
    show(url)
    fireEvent.error(screen.getByRole('img', { name: 'Годинник' }))
    expect(screen.queryByRole('img', { name: 'Garmin: фото відсутнє' })).not.toBeNull()
  })
})
