import { describe, expect, it } from 'vitest'
import { emptyDraft, validateDraft } from './draft'

describe('validateDraft', () => {
  it('pide elegir miembro', () => {
    expect(validateDraft(emptyDraft('participant'))).toMatch(/miembro/)
    expect(validateDraft({ ...emptyDraft('participant'), participantId: 'p1' })).toBeNull()
  })

  it('pide texto', () => {
    expect(validateDraft({ ...emptyDraft('text'), name: '   ' })).toMatch(/Escribe/)
    expect(validateDraft({ ...emptyDraft('text'), name: 'Frase' })).toBeNull()
  })

  it('solo acepta vídeos de YouTube o Vimeo', () => {
    const video = { ...emptyDraft('video'), name: 'Karaoke' }
    expect(validateDraft({ ...video, mediaUrl: 'https://example.com/v.mp4' })).toMatch(/YouTube/)
    expect(validateDraft({ ...video, mediaUrl: 'https://youtu.be/aqz-KE-bpKQ' })).toBeNull()
  })

  it('pide un enlace https para las imágenes', () => {
    const image = { ...emptyDraft('image'), name: 'Paella' }
    expect(validateDraft({ ...image, mediaUrl: 'foto.jpg' })).toMatch(/https/)
    expect(validateDraft({ ...image, mediaUrl: 'https://placehold.co/1.png' })).toBeNull()
  })
})
