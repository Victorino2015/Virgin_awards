import { describe, expect, it } from 'vitest'
import { slugify } from './slug'

describe('slugify', () => {
  it.each([
    ['Mejor vídeo del año', 'mejor-video-del-ano'],
    ['  ¡Frase  del año!  ', 'frase-del-ano'],
    ['Compañero/a 2026', 'companero-a-2026'],
  ])('%s -> %s', (input, expected) => {
    expect(slugify(input)).toBe(expected)
  })
})
