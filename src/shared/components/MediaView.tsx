import { useState } from 'react'
import type { NomineeKind } from '@/lib/database.types'
import { parseVideoUrl } from '@/shared/lib/media'

interface MediaViewProps {
  kind: NomineeKind
  url: string | null
  title: string
  /** En tarjetas pequeñas el vídeo se carga al pulsar, para no frenar la página */
  lazyVideo?: boolean
  className?: string
}

export function MediaView({ kind, url, title, lazyVideo = true, className = '' }: MediaViewProps) {
  const [playing, setPlaying] = useState(!lazyVideo)
  const [broken, setBroken] = useState(false)

  if (!url || (kind !== 'image' && kind !== 'video')) return null

  if (kind === 'image') {
    if (broken) {
      return (
        <a href={url} target="_blank" rel="noreferrer" className="text-gold-400 text-sm underline">
          Ver imagen
        </a>
      )
    }
    return (
      <img
        src={url}
        alt={title}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => {
          setBroken(true)
        }}
        className={`bg-night-900 aspect-video w-full rounded-lg object-cover ${className}`}
      />
    )
  }

  const video = parseVideoUrl(url)
  if (!video) {
    return (
      <a href={url} target="_blank" rel="noreferrer" className="text-gold-400 text-sm underline">
        Abrir vídeo
      </a>
    )
  }

  if (!playing) {
    return (
      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation()
          setPlaying(true)
        }}
        className={`group bg-night-900 relative flex aspect-video w-full items-center justify-center overflow-hidden rounded-lg ${className}`}
        aria-label={`Reproducir ${title}`}
      >
        {video.thumbnailUrl && (
          <img
            src={video.thumbnailUrl}
            alt=""
            loading="lazy"
            referrerPolicy="no-referrer"
            className="absolute inset-0 size-full object-cover opacity-70 transition-opacity group-hover:opacity-90"
          />
        )}
        <span className="bg-gold-500 text-night-900 relative flex size-14 items-center justify-center rounded-full text-2xl shadow-lg transition-transform group-hover:scale-110">
          ▶
        </span>
      </button>
    )
  }

  return (
    <div className={`aspect-video w-full overflow-hidden rounded-lg bg-black ${className}`}>
      <iframe
        src={`${video.embedUrl}${video.embedUrl.includes('?') ? '&' : '?'}autoplay=${lazyVideo ? 1 : 0}`}
        title={title}
        className="size-full"
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
        allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
      />
    </div>
  )
}
