import type { ReactNode } from 'react'

interface SectionProps {
  title?: ReactNode
  aside?: ReactNode
  children: ReactNode
  className?: string
  /** Segnaposto per il tour guidato (data-tour). */
  tour?: string
}

export function Section({ title, aside, children, className = '', tour }: SectionProps) {
  return (
    <section data-tour={tour} className={`min-w-0 ${className}`}>
      {(title || aside) && (
        <header className="mb-4 flex min-h-8 items-end justify-between gap-4">
          {title && <h2 className="display text-[20px] font-semibold tracking-[0.005em] text-fg">{title}</h2>}
          {aside && <div className="flex shrink-0 items-center gap-3 text-[13px] text-muted">{aside}</div>}
        </header>
      )}
      {children}
    </section>
  )
}

/** Superficie per grafici e gruppi di contenuto. */
export function Panel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`surface p-5 ${className}`}>{children}</div>
}
