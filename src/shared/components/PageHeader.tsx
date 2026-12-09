interface PageHeaderProps {
  title: string
  subtitle?: string
}

export function PageHeader({ title, subtitle }: PageHeaderProps) {
  return (
    <header className="mb-8">
      <h1 className="font-display text-gold-400 text-3xl sm:text-4xl">{title}</h1>
      {subtitle && <p className="mt-2 text-stone-400">{subtitle}</p>}
    </header>
  )
}
