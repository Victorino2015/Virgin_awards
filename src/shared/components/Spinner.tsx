interface SpinnerProps {
  size?: 'sm' | 'md' | 'lg'
  label?: string
}

const sizes = { sm: 'size-4 border-2', md: 'size-6 border-2', lg: 'size-10 border-4' }

export function Spinner({ size = 'md', label }: SpinnerProps) {
  return (
    <span role="status" className="inline-flex items-center gap-2">
      <span
        aria-hidden
        className={`${sizes[size]} animate-spin rounded-full border-current border-t-transparent`}
      />
      <span className={label ? 'text-sm text-stone-400' : 'sr-only'}>{label ?? 'Cargando'}</span>
    </span>
  )
}

export function PageLoader({ label = 'Cargando…' }: { label?: string }) {
  return (
    <div className="text-gold-400 flex justify-center py-16">
      <Spinner size="lg" label={label} />
    </div>
  )
}
