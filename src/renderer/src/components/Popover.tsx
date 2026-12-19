import { useEffect, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'

/** Pannello che si apre sotto un pulsante; si chiude con un clic fuori o con Esc. */
export function Popover({ trigger, children, width = 320, align = 'left' }: { trigger: (open: boolean, toggle: () => void) => ReactNode; children: (close: () => void) => ReactNode; width?: number; align?: 'left' | 'right' }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent): void => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])
  return (
    <div ref={ref} className="relative">
      {trigger(open, () => setOpen((o) => !o))}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.16, ease: [0.2, 0.8, 0.2, 1] }}
            className={`absolute top-[calc(100%+8px)] z-50 origin-top overflow-hidden rounded-2xl bg-ink-850 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.9),0_0_0_1px_rgba(255,255,255,0.07)] ${align === 'right' ? 'right-0' : 'left-0'}`}
            style={{ width }}
          >
            {children(() => setOpen(false))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

/** Campo di ricerca dentro i pannelli e la ricerca rapida. */
export function SearchInput({ value, onChange, placeholder, autoFocus = true, onKeyDown }: { value: string; onChange: (v: string) => void; placeholder: string; autoFocus?: boolean; onKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void }) {
  return (
    <input
      autoFocus={autoFocus}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={onKeyDown}
      placeholder={placeholder}
      className="h-11 w-full border-b border-white/[0.06] bg-transparent px-4 text-[14px] text-fg outline-none placeholder:text-faint"
    />
  )
}

/** Confronto di testo senza accenti né maiuscole, con tutte le parole della ricerca. */
export function matches(text: string, query: string): boolean {
  const norm = (s: string): string => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  const t = norm(text)
  return norm(query)
    .split(/\s+/)
    .filter(Boolean)
    .every((w) => t.includes(w))
}
