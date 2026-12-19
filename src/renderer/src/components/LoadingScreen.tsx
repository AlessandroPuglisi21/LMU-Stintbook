import { motion } from 'motion/react'
import { useData } from '../store/data'
import logoUrl from '../assets/logo.png'

const COLORS = ['var(--color-pb)', 'var(--color-best)', 'var(--color-slower)']

/** Il caricamento come un giro: i tre settori si riempiono man mano che i file vengono letti. */
export function LoadingScreen() {
  const { done, total } = useData((s) => s.progress)
  const pct = total ? done / total : 0
  const seg = (i: number): number => Math.max(0, Math.min(1, pct * 3 - i))
  return (
    <div className="grid h-full place-items-center">
      <motion.div className="w-[300px] text-center" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.4 }}>
        <img src={logoUrl} alt="" className="mx-auto h-14 w-14" />
        <div className="display mt-4 text-[22px] font-bold">LMU Lap Tracker</div>
        <div className="mb-5 mt-1 text-[13px] text-muted">Lettura dei risultati{total ? `: ${done} di ${total}` : '…'}</div>
        <div className="flex h-1.5 gap-[3px]">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex-1 overflow-hidden rounded-full bg-ink-800">
              <div className="h-full rounded-full transition-[width] duration-200" style={{ width: `${seg(i) * 100}%`, background: COLORS[i] }} />
            </div>
          ))}
        </div>
      </motion.div>
    </div>
  )
}
