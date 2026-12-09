import { describe, expect, it } from 'vitest'
import { isStoredPhoto, isValidImageUrl, parseVideoUrl, storedPhotoPath } from './media'

describe('parseVideoUrl', () => {
  it.each([
    'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
    'https://youtu.be/aqz-KE-bpKQ?si=abc',
    'https://m.youtube.com/watch?v=aqz-KE-bpKQ&t=10',
    'https://www.youtube.com/shorts/aqz-KE-bpKQ',
    'https://www.youtube.com/embed/aqz-KE-bpKQ',
  ])('reconoce el enlace de YouTube %s', (url) => {
    expect(parseVideoUrl(url)).toMatchObject({
      provider: 'youtube',
      id: 'aqz-KE-bpKQ',
      embedUrl: 'https://www.youtube-nocookie.com/embed/aqz-KE-bpKQ?rel=0',
    })
  })

  it('reconoce Vimeo público y no listado', () => {
    expect(parseVideoUrl('https://vimeo.com/76979871')?.embedUrl).toBe(
      'https://player.vimeo.com/video/76979871',
    )
    expect(parseVideoUrl('https://vimeo.com/76979871/a1b2c3')?.embedUrl).toBe(
      'https://player.vimeo.com/video/76979871?h=a1b2c3',
    )
    expect(parseVideoUrl('https://player.vimeo.com/video/76979871?h=ff00')?.embedUrl).toBe(
      'https://player.vimeo.com/video/76979871?h=ff00',
    )
  })

  it.each(['', 'no es url', 'http://youtu.be/aqz-KE-bpKQ', 'https://example.com/video.mp4'])(
    'rechaza %s',
    (url) => {
      expect(parseVideoUrl(url)).toBeNull()
    },
  )
})

describe('isValidImageUrl', () => {
  it('solo acepta enlaces https', () => {
    expect(isValidImageUrl('https://placehold.co/600x400.png')).toBe(true)
    expect(isValidImageUrl('http://placehold.co/600x400.png')).toBe(false)
    expect(isValidImageUrl('foto.png')).toBe(false)
  })
})

describe('fotos subidas', () => {
  const owner = '11111111-1111-4111-8111-111111111111'
  const file = '22222222-2222-4222-8222-222222222222'

  it('reconoce las fotos del almacén y su ruta', () => {
    const url = `storage:${owner}/${file}.webp`
    expect(isStoredPhoto(url)).toBe(true)
    expect(isValidImageUrl(url)).toBe(true)
    expect(storedPhotoPath(url)).toBe(`${owner}/${file}.webp`)
  })

  it('rechaza rutas inventadas', () => {
    expect(isStoredPhoto('storage:../secretos.png')).toBe(false)
    expect(isStoredPhoto(`storage:${owner}/${file}.png`)).toBe(false)
    expect(isValidImageUrl('storage:cualquier-cosa')).toBe(false)
  })
})
