import type { ButtonHTMLAttributes } from 'react'
import { Spinner } from './Spinner'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'
type Size = 'sm' | 'md' | 'lg'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  loading?: boolean
}

const variants: Record<Variant, string> = {
  primary:
    'border border-gold-500 bg-gold-500 text-night-900 hover:bg-gold-400 focus-visible:outline-gold-300 font-semibold',
  secondary:
    'border border-gold-600 text-gold-300 hover:bg-gold-500/10 focus-visible:outline-gold-400',
  ghost: 'text-stone-300 hover:bg-night-700 hover:text-gold-300 focus-visible:outline-gold-400',
  danger:
    'border border-red-700 bg-red-800 text-white hover:bg-red-700 focus-visible:outline-red-400 font-semibold',
}

const sizes: Record<Size, string> = {
  sm: 'px-3 pt-2 pb-1.5 text-xs',
  md: 'px-5 pt-2.5 pb-2 text-sm',
  lg: 'px-7 pt-3.5 pb-3 text-base',
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled,
  className = '',
  children,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled ?? loading}
      className={`inline-flex items-center justify-center gap-2 rounded-lg tracking-[0.14em] uppercase transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {loading && <Spinner size="sm" />}
      {children}
    </button>
  )
}
