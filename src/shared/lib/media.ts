export interface VideoEmbed {
  provider: 'youtube' | 'vimeo'
  id: string
  embedUrl: string
  thumbnailUrl: string | null
}

const youtubeId = /^[\w-]{11}$/

function parse(url: string): URL | null {
  const trimmed = url.trim()
  if (!URL.canParse(trimmed)) return null
  const parsed = new URL(trimmed)
  return parsed.protocol === 'https:' ? parsed : null
}

/**
 * Reconoce enlaces de YouTube (también no listados y Shorts) y Vimeo (también
 * privados con hash) y devuelve la URL para incrustarlos en la web.
 */
export function parseVideoUrl(url: string): VideoEmbed | null {
  const parsed = parse(url)
  if (!parsed) return null
  const host = parsed.hostname.replace(/^(www|m)\./, '')
  const parts = parsed.pathname.split('/').filter(Boolean)

  let id: string | null = null
  if (host === 'youtu.be') {
    id = parts[0] ?? null
  } else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    if (parts[0] === 'watch') id = parsed.searchParams.get('v')
    else if (['shorts', 'embed', 'live', 'v'].includes(parts[0] ?? '')) id = parts[1] ?? null
  }
  if (id && youtubeId.test(id)) {
    return {
      provider: 'youtube',
      id,
      embedUrl: `https://www.youtube-nocookie.com/embed/${id}?rel=0`,
      thumbnailUrl: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
    }
  }

  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const numeric = host === 'vimeo.com' ? parts : parts.slice(1)
    const videoId = numeric[0]
    if (videoId && /^\d+$/.test(videoId)) {
      const hash =
        numeric[1] && /^[a-f0-9]+$/i.test(numeric[1]) ? numeric[1] : parsed.searchParams.get('h')
      return {
        provider: 'vimeo',
        id: videoId,
        embedUrl: `https://player.vimeo.com/video/${videoId}${hash ? `?h=${hash}` : ''}`,
        thumbnailUrl: null,
      }
    }
  }
  return null
}

/** Prefijo de las fotos subidas al almacén privado: "storage:<carpeta>/<archivo>". */
export const STORED_PHOTO_PREFIX = 'storage:'
const storedPhoto = /^storage:[0-9a-f-]{36}\/[0-9a-f-]{36}\.(webp|jpg)$/

export function isStoredPhoto(url: string | null): url is string {
  return url !== null && storedPhoto.test(url)
}

/** Ruta dentro del almacén de una foto subida. */
export function storedPhotoPath(url: string): string {
  return url.slice(STORED_PHOTO_PREFIX.length)
}

export function isValidImageUrl(url: string): boolean {
  return isStoredPhoto(url) || parse(url) !== null
}
