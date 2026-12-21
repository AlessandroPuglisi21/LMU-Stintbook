import { useEffect, useRef, type ReactNode } from 'react'
import { animate, motion, useInView, useReducedMotion } from 'motion/react'

const intFmt = (v: number): string => Math.round(v).toLocaleString('it-IT')

/** Numero che conta fino al valore la prima volta che entra in vista. */
export function CountUp({ value, format = intFmt, duration = 1.1, className = '' }: { value: number; format?: (v: number) => string; duration?: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const fmt = useRef(format)
  fmt.current = format
  const inView = useInView(ref, { once: true })
  const reduce = useReducedMotion()
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (reduce || !inView) {
      el.textContent = fmt.current(reduce ? value : 0)
      return
    }
    const controls = animate(0, value, { duration, ease: [0.16, 1, 0.3, 1], onUpdate: (v) => (el.textContent = fmt.current(v)) })
    return () => controls.stop()
  }, [value, inView, reduce, duration])
  return <span ref={ref} className={`num ${className}`}>{format(reduce ? value : 0)}</span>
}

/** Bagliore morbido nel colore della classe, dietro le intestazioni. */
export function Glow({ color, className = '' }: { color: string | null; className?: string }) {
  if (!color) return null
  return (
    <motion.div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 -z-10 ${className}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.8 }}
      style={{ background: `radial-gradient(60% 90% at 85% 0%, ${color}26, transparent 70%), radial-gradient(40% 70% at 10% 0%, ${color}12, transparent 70%)` }}
    />
  )
}

/** Comparsa in sequenza per elenchi e griglie: leggera, una volta sola. */
export function Stagger({ children, className = '', delay = 0.035, tour }: { children: ReactNode; className?: string; delay?: number; tour?: string }) {
  return (
    <motion.div data-tour={tour} className={className} initial="hidden" animate="show" variants={{ hidden: {}, show: { transition: { staggerChildren: delay } } }}>
      {children}
    </motion.div>
  )
}

export function StaggerItem({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <motion.div
      className={className}
      variants={{ hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0, transition: { duration: 0.35, ease: [0.2, 0.8, 0.2, 1] } } }}
    >
      {children}
    </motion.div>
  )
}
