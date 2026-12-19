import { useNavigate } from 'react-router'
import { X } from 'lucide-react'
import { useData } from '../store/data'

export function ToastHost() {
  const toast = useData((s) => s.toast)
  const dismiss = useData((s) => s.dismissToast)
  const navigate = useNavigate()
  if (!toast) return null
  return (
    <div className="pointer-events-none fixed bottom-6 right-6 z-50" role="status" aria-live="polite">
      <div key={toast.id} className="animate-toast pointer-events-auto flex w-[320px] items-start gap-3 rounded-xl bg-ink-800 p-4 shadow-[0_16px_40px_-16px_rgba(0,0,0,0.8)]">
        <button
          type="button"
          className="min-w-0 flex-1 text-left"
          onClick={() => {
            if (toast.to) navigate(toast.to)
            dismiss()
          }}
        >
          <div className="text-[14px] font-medium text-fg">{toast.title}</div>
          {toast.detail && <div className="mt-0.5 truncate text-[13px] text-muted">{toast.detail}</div>}
          {toast.to && <div className="link mt-2 inline-block text-[13px]">Apri la sessione</div>}
        </button>
        <button type="button" onClick={dismiss} className="text-faint hover:text-fg" aria-label="Chiudi avviso">
          <X size={16} />
        </button>
      </div>
    </div>
  )
}
