import { describe, expect, it } from 'vitest'
import { photoLinks } from './photo-links'

describe('photoLinks', () => {
  it('спершу фото для соцмереж, потім те, що вантажиться першим; адреси повні й без повторів', () => {
    const html = `<head>
      <link rel="preload" as="image" href="https://img.example/logo.svg">
      <link rel="preload" as="image" href="https://img.example/1_1046.webp">
      <link rel="preload" as="font" href="/font.woff2">
      <meta property="og:image" content="/uploads/1.jpg">
      <link rel="preload" as="image" href="/uploads/1.jpg"></head>`
    expect(photoLinks(html, 'https://shop.example/ua/products/1')).toEqual(['https://shop.example/uploads/1.jpg', 'https://img.example/1_1046.webp'])
  })

  it('порожні й зламані адреси пропускає', () => {
    expect(photoLinks('<meta property="og:image" content=""><meta property="og:image" content="https://"><meta property="og:image" content="data:image/png;base64,AA">', 'https://shop.example/1')).toEqual([])
  })
})
