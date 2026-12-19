import { useNavigate } from 'react-router'
import { Flag, X } from 'lucide-react'
import { useData } from '../store/data'

export function ToastHost() {
  const toast = useData((s) => s.toast)
  const dismiss = useData((s) => s.dismissToast)
  const navigate = useNavigate()
  if (!toast) return null
  return (
    <div className="pointer-events-none fixed bottom-6 right-6 z-50" role="status" aria-live="polite">
      <div
        key={toast.id}
        className="animate-toast pointer-events-auto flex w-[340px] items-start gap-3 rounded-xl border border-accent/40 bg-ink-850 p-4 shadow-[0_12px_40px_-12px_rgba(0,0,0,0.7)]"
      >
        <div className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-accent-soft">
          <Flag size={16} className="text-accent" />
        </div>
        <button
          type="button"
          className="min-w-0 flex-1 text-left"
          onClick={() => {
            if (toast.to) navigate(toast.to)
            dismiss()
          }}
        >
          <div className="text-[14px] font-medium text-fg">{toast.title}</div>
          {toast.detail && <div className="mt-0.5 truncate text-[12px] text-muted">{toast.detail}</div>}
          {toast.to && <div className="mt-1.5 text-[12px] text-accent">Apri la sessione</div>}
        </button>
        <button type="button" onClick={dismiss} className="text-muted hover:text-fg" aria-label="Chiudi avviso">
          <X size={16} />
        </button>
      </div>
    </div>
  )
}
