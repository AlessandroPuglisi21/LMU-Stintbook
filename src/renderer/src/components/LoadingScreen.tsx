import { useData } from '../store/data'

/** Caricamento iniziale: il giro si "completa" settore dopo settore man mano che i file vengono letti. */
export function LoadingScreen() {
  const { done, total } = useData((s) => s.progress)
  const pct = total ? done / total : 0
  const seg = (i: number): number => Math.max(0, Math.min(1, pct * 3 - i))
  const colors = ['var(--color-pb)', 'var(--color-best)', 'var(--color-slower)']
  return (
    <div className="grid h-full place-items-center">
      <div className="w-[320px]">
        <div className="mb-3 flex items-baseline justify-between">
          <span className="text-[15px] font-medium">Lettura dei risultati</span>
          <span className="num text-[13px] text-muted">{total ? `${done}/${total}` : '…'}</span>
        </div>
        <div className="flex h-2 gap-[3px]">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex-1 overflow-hidden rounded-[2px] bg-ink-800">
              <div className="h-full transition-[width] duration-200" style={{ width: `${seg(i) * 100}%`, background: colors[i] }} />
            </div>
          ))}
        </div>
        <p className="label mt-3">Analizzo i file delle sessioni di Le Mans Ultimate.</p>
      </div>
    </div>
  )
}
