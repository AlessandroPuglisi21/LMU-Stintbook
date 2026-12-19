import { useData } from '../store/data'

/** Il caricamento come un giro: i tre settori si riempiono man mano che i file vengono letti. */
export function LoadingScreen() {
  const { done, total } = useData((s) => s.progress)
  const pct = total ? done / total : 0
  const seg = (i: number): number => Math.max(0, Math.min(1, pct * 3 - i))
  return (
    <div className="grid h-full place-items-center">
      <div className="w-[280px]">
        <div className="mb-3 flex items-baseline justify-between text-[13px]">
          <span className="text-fg">Lettura dei risultati</span>
          <span className="num text-faint">{total ? `${done} di ${total}` : ''}</span>
        </div>
        <div className="flex h-1.5 gap-[3px]">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex-1 overflow-hidden rounded-full bg-ink-800">
              <div className="h-full bg-fg transition-[width] duration-200" style={{ width: `${seg(i) * 100}%` }} />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
