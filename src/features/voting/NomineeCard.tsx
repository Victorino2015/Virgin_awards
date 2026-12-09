import type { NomineeRow } from '@/lib/database.types'
import { Avatar, MediaView } from '@/shared/components'

interface NomineeCardProps {
  nominee: NomineeRow
  selected?: boolean
  disabled?: boolean
  disabledReason?: string
  onSelect?: () => void
  /** En la gala los vídeos se reproducen sin tener que pulsar antes */
  autoPlayVideo?: boolean
  size?: 'md' | 'lg'
}

const kindIcon = { text: '💬', image: '🖼️', video: '🎬', participant: '' } as const

export function NomineeCard({
  nominee,
  selected = false,
  disabled = false,
  disabledReason,
  onSelect,
  autoPlayVideo = false,
  size = 'md',
}: NomineeCardProps) {
  const interactive = Boolean(onSelect)
  const body = (
    <>
      <MediaView
        kind={nominee.kind}
        url={nominee.media_url}
        title={nominee.name}
        lazyVideo={!autoPlayVideo}
      />
      <div className="flex items-center gap-3">
        {nominee.kind === 'participant' ? (
          <Avatar name={nominee.name} size={size === 'lg' ? 'lg' : 'md'} />
        ) : (
          !nominee.media_url && (
            <span aria-hidden className={size === 'lg' ? 'text-4xl' : 'text-2xl'}>
              {kindIcon[nominee.kind]}
            </span>
          )
        )}
        <span
          className={`min-w-0 flex-1 font-semibold break-words ${size === 'lg' ? 'text-2xl' : ''}`}
        >
          {nominee.name}
        </span>
        {interactive && (
          <span
            aria-hidden
            className={`flex size-6 shrink-0 items-center justify-center rounded-full border-2 ${
              selected ? 'border-gold-400 bg-gold-500 text-night-900' : 'border-stone-500'
            }`}
          >
            {selected && '✓'}
          </span>
        )}
      </div>
      {disabled && disabledReason && <p className="text-xs text-stone-500">{disabledReason}</p>}
    </>
  )

  const base = `flex w-full flex-col gap-3 rounded-xl border p-3 text-left transition-all ${
    selected
      ? 'border-gold-500 bg-night-700 outline outline-1 outline-offset-2 outline-gold-700'
      : 'border-night-600 bg-night-800'
  }`

  if (!interactive) return <div className={base}>{body}</div>

  return (
    // Un div con rol de radio: dentro puede haber un botón para reproducir el vídeo
    <div
      role="radio"
      aria-checked={selected}
      aria-disabled={disabled}
      aria-label={nominee.name}
      tabIndex={disabled ? -1 : 0}
      onClick={() => {
        if (!disabled) onSelect?.()
      }}
      onKeyDown={(event) => {
        if (!disabled && (event.key === 'Enter' || event.key === ' ')) {
          event.preventDefault()
          onSelect?.()
        }
      }}
      className={`${base} ${disabled ? 'cursor-not-allowed opacity-50' : 'hover:border-gold-600 focus-visible:outline-gold-400 cursor-pointer focus-visible:outline-2'}`}
    >
      {body}
    </div>
  )
}
