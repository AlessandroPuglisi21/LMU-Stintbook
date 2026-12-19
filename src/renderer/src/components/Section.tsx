import type { ReactNode } from 'react'

interface SectionProps {
  title?: ReactNode
  aside?: ReactNode
  children: ReactNode
  className?: string
}

/** Blocco di pagina: titolo e contenuto, separati dal resto con lo spazio, non con un riquadro. */
export function Section({ title, aside, children, className = '' }: SectionProps) {
  return (
    <section className={`min-w-0 ${className}`}>
      {(title || aside) && (
        <header className="mb-3 flex min-h-8 items-end justify-between gap-4">
          {title && <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-fg">{title}</h2>}
          {aside && <div className="flex shrink-0 items-center gap-3 text-[13px] text-muted">{aside}</div>}
        </header>
      )}
      {children}
    </section>
  )
}

/** Fondo appena più chiaro, per grafici e aree raggruppate. */
export function Panel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-xl bg-ink-900 p-5 ${className}`}>{children}</div>
}
