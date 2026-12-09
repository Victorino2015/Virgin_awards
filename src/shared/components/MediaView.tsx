import { useState } from 'react'
import type { NomineeKind } from '@/lib/database.types'
import { usePhotoUrl } from '@/shared/data/photos'
import { isStoredPhoto, parseVideoUrl } from '@/shared/lib/media'

interface MediaViewProps {
  kind: NomineeKind
  url: string | null
  title: string
  /** En tarjetas pequeñas el vídeo se carga al pulsar, para no frenar la página */
  lazyVideo?: boolean
  className?: string
}

function ImageView({ src, title, className }: { src: string; title: string; className: string }) {
  const [broken, setBroken] = useState(false)
  if (broken) {
    return (
      <a href={src} target="_blank" rel="noreferrer" className="text-gold-400 text-sm underline">
        Ver imagen
      </a>
    )
  }
  return (
    <img
      src={src}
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

/** Foto del almacén privado: se pide un enlace firmado antes de mostrarla. */
function StoredPhoto({ url, title, className }: { url: string; title: string; className: string }) {
  const photo = usePhotoUrl(url)
  if (photo.pending) {
    return (
      <div
        aria-label={`Cargando ${title}`}
        className={`bg-night-900 aspect-video w-full animate-pulse rounded-lg ${className}`}
      />
    )
  }
  if (photo.failed || !photo.src) {
    return <p className="text-sm text-stone-500">No se pudo cargar la foto.</p>
  }
  return <ImageView src={photo.src} title={title} className={className} />
}

export function MediaView({ kind, url, title, lazyVideo = true, className = '' }: MediaViewProps) {
  const [playing, setPlaying] = useState(!lazyVideo)

  if (!url || (kind !== 'image' && kind !== 'video')) return null

  if (kind === 'image') {
    return isStoredPhoto(url) ? (
      <StoredPhoto url={url} title={title} className={className} />
    ) : (
      <ImageView src={url} title={title} className={className} />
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
