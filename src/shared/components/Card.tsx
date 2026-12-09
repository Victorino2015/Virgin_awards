import type { HTMLAttributes } from 'react'

export function Card({ className = '', ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`border-gold-800 bg-night-800 rounded-lg border p-4 sm:p-5 ${className}`}
      {...props}
    />
  )
}

/** Doble marco dorado, para lo que debe destacar (el voto, los ganadores…). */
export function FramedCard({ className = '', children, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={`border-gold-500 border p-1 ${className}`} {...props}>
      <div className="border-gold-700 bg-night-800 h-full border p-4 sm:p-5">{children}</div>
    </div>
  )
}

export function CardTitle({ className = '', ...props }: HTMLAttributes<HTMLHeadingElement>) {
  return <h2 className={`font-display text-gold-300 text-xl ${className}`} {...props} />
}
