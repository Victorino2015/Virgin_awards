import { useState } from 'react'
import { useParticipants } from '@/shared/data/queries'
import { Button, Checkbox, Modal, TextArea } from '@/shared/components'
import { smallBurst } from './confetti'
import { parseOptions, randomIndex, spinTarget } from './lib/roulette'

const colors = [
  '#d4a937',
  '#7c2d12',
  '#b08a24',
  '#3f3a52',
  '#e9c45a',
  '#991b1b',
  '#a16207',
  '#1e1b2e',
]
const SPIN_MS = 4500

function Wheel({ options, rotation }: { options: string[]; rotation: number }) {
  const count = options.length
  const segment = 360 / count
  const radius = 100

  const point = (angle: number) => {
    const radians = ((angle - 90) * Math.PI) / 180
    return [radius + radius * Math.cos(radians), radius + radius * Math.sin(radians)] as const
  }

  return (
    <div className="relative mx-auto aspect-square w-full max-w-xs">
      <div
        aria-hidden
        className="border-t-gold-300 absolute -top-1 left-1/2 z-10 size-0 -translate-x-1/2 border-x-[12px] border-t-[22px] border-x-transparent drop-shadow"
      />
      <svg
        viewBox="0 0 200 200"
        className="size-full drop-shadow-xl"
        style={{
          transform: `rotate(${rotation}deg)`,
          transition: `transform ${SPIN_MS}ms cubic-bezier(0.12, 0.8, 0.1, 1)`,
        }}
        role="img"
        aria-label="Ruleta"
      >
        {options.map((option, index) => {
          const start = index * segment
          const end = start + segment
          const [x1, y1] = point(start)
          const [x2, y2] = point(end)
          const large = segment > 180 ? 1 : 0
          const mid = start + segment / 2
          const path =
            count === 1
              ? `M ${radius} 0 A ${radius} ${radius} 0 1 1 ${radius - 0.01} 0 Z`
              : `M ${radius} ${radius} L ${x1} ${y1} A ${radius} ${radius} 0 ${large} 1 ${x2} ${y2} Z`
          const label = option.length > 14 ? `${option.slice(0, 13)}…` : option
          return (
            <g key={`${option}-${index}`}>
              <path
                d={path}
                fill={colors[index % colors.length]}
                stroke="#0b0a0f"
                strokeWidth="0.8"
              />
              <text
                x={radius}
                y={radius - 62}
                transform={`rotate(${mid} ${radius} ${radius})`}
                textAnchor="middle"
                fontSize={count > 12 ? 7 : 9}
                fill="#fff"
                fontWeight="600"
              >
                {label}
              </text>
            </g>
          )
        })}
        <circle cx={radius} cy={radius} r="12" fill="#0b0a0f" stroke="#e9c45a" strokeWidth="2" />
      </svg>
    </div>
  )
}

export function RouletteModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const participants = useParticipants()
  const [source, setSource] = useState<'members' | 'custom'>('members')
  const [custom, setCustom] = useState('')
  const [removeWinner, setRemoveWinner] = useState(false)
  const [removed, setRemoved] = useState<string[]>([])
  const [rotation, setRotation] = useState(0)
  const [spinning, setSpinning] = useState(false)
  const [winner, setWinner] = useState<string | null>(null)

  const base =
    source === 'members'
      ? (participants.data ?? []).map((p) => p.display_name)
      : parseOptions(custom)
  const options = base.filter((option) => !removed.includes(option))

  const spin = () => {
    if (options.length === 0 || spinning) return
    const index = randomIndex(options.length)
    const picked = options[index] ?? null
    setWinner(null)
    setSpinning(true)
    setRotation((current) => spinTarget(current, index, options.length))
    window.setTimeout(() => {
      setSpinning(false)
      setWinner(picked)
      smallBurst()
      if (removeWinner && picked) setRemoved((list) => [...list, picked])
    }, SPIN_MS + 100)
  }

  return (
    <Modal open={open} title="🎡 Ruleta" onClose={onClose} size="lg">
      <div className="grid gap-6 md:grid-cols-2">
        <div className="space-y-4">
          <div role="radiogroup" aria-label="Opciones de la ruleta" className="flex gap-1">
            {(
              [
                ['members', 'Miembros del grupo'],
                ['custom', 'Opciones propias'],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={source === value}
                onClick={() => {
                  setSource(value)
                  setRemoved([])
                  setWinner(null)
                }}
                className={`border border-transparent px-3 pt-1.5 pb-1 text-sm tracking-[0.12em] uppercase ${
                  source === value ? 'bg-gold-500 text-night-900 font-semibold' : 'bg-night-700'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          {source === 'custom' && (
            <TextArea
              label="Una opción por línea"
              rows={6}
              placeholder={'Pizza\nSushi\nHamburguesa'}
              value={custom}
              onChange={(event) => {
                setCustom(event.target.value)
                setWinner(null)
              }}
            />
          )}
          <Checkbox
            label="Quitar de la ruleta al que salga"
            checked={removeWinner}
            onChange={(event) => {
              setRemoveWinner(event.target.checked)
            }}
          />
          {removed.length > 0 && (
            <p className="text-sm text-stone-400">
              Ya han salido: {removed.join(', ')}{' '}
              <button
                type="button"
                className="text-gold-400 underline"
                onClick={() => {
                  setRemoved([])
                }}
              >
                reiniciar
              </button>
            </p>
          )}
        </div>

        <div className="space-y-4 text-center">
          {options.length === 0 ? (
            <p className="py-16 text-stone-400">Añade al menos una opción.</p>
          ) : (
            <Wheel options={options} rotation={rotation} />
          )}
          <p aria-live="polite" className="font-display text-gold-300 min-h-9 text-2xl">
            {winner && `¡${winner}!`}
          </p>
          <Button size="lg" onClick={spin} loading={spinning} disabled={options.length === 0}>
            Girar
          </Button>
        </div>
      </div>
    </Modal>
  )
}

/** Botón flotante para abrir la ruleta desde cualquier pantalla. */
export function RouletteButton() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        type="button"
        aria-label="Abrir la ruleta"
        title="Ruleta"
        onClick={() => {
          setOpen(true)
        }}
        className="bg-gold-500 text-night-900 hover:bg-gold-400 fixed right-4 bottom-4 z-40 flex size-14 items-center justify-center rounded-full text-2xl shadow-xl transition-transform hover:scale-105"
      >
        🎡
      </button>
      <RouletteModal
        open={open}
        onClose={() => {
          setOpen(false)
        }}
      />
    </>
  )
}
