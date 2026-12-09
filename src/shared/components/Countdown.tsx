import { useEffect, useState } from 'react'

function parts(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000))
  return {
    days: Math.floor(total / 86_400),
    hours: Math.floor((total % 86_400) / 3600),
    minutes: Math.floor((total % 3600) / 60),
    seconds: total % 60,
  }
}

export function Countdown({ to, label }: { to: string; label: string }) {
  const target = new Date(to).getTime()
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(Date.now())
    }, 1000)
    return () => {
      window.clearInterval(timer)
    }
  }, [])

  if (Number.isNaN(target) || target <= now) return null
  const { days, hours, minutes, seconds } = parts(target - now)
  const units = [
    [days, 'días'],
    [hours, 'h'],
    [minutes, 'min'],
    [seconds, 's'],
  ] as const

  return (
    <div className="flex flex-wrap items-center gap-3" aria-label={label}>
      <span className="text-sm text-stone-400">{label}</span>
      <div className="flex gap-1.5 font-mono">
        {units.map(([value, unit]) => (
          <span key={unit} className="bg-night-900 rounded-md px-2 py-1 text-center">
            <span className="text-gold-300 text-lg tabular-nums">
              {String(value).padStart(2, '0')}
            </span>
            <span className="ml-0.5 text-xs text-stone-500">{unit}</span>
          </span>
        ))}
      </div>
    </div>
  )
}
