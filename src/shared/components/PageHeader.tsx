interface PageHeaderProps {
  title: string
  subtitle?: string
}

export function PageHeader({ title, subtitle }: PageHeaderProps) {
  return (
    <header className="mb-8">
      <h1 className="font-display text-gold-400 text-3xl sm:text-4xl">{title}</h1>
      <div aria-hidden className="mt-3 flex items-center gap-2">
        <span className="bg-gold-500 h-px w-16" />
        <span className="text-gold-500 text-[8px]">◆</span>
        <span className="bg-gold-800 h-px flex-1" />
      </div>
      {subtitle && <p className="mt-3 text-stone-400">{subtitle}</p>}
    </header>
  )
}
