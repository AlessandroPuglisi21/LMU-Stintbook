import { useCallback, useLayoutEffect, useState, type RefObject } from 'react'
import { useSearchParams } from 'react-router'
import { ChevronLeft, ChevronRight } from 'lucide-react'

/**
 * Quante righe della tabella stanno nella finestra senza scorrere:
 * spazio sotto l'inizio della tabella, meno l'intestazione e la barra delle pagine.
 * Con `fullScreen` (tabelle più in basso nella pagina) conta tutta l'altezza della finestra.
 * Si ricalcola quando la finestra cambia dimensione.
 */
export function useRowsPerPage(tableRef: RefObject<HTMLElement | null>, fallbackRow = 40, min = 6, fullScreen = false): number {
  const [rows, setRows] = useState(15)
  useLayoutEffect(() => {
    const calc = (): void => {
      const el = tableRef.current
      const main = el?.closest('main')
      if (!el || !main) return
      const top = fullScreen ? 64 : el.getBoundingClientRect().top - main.getBoundingClientRect().top + main.scrollTop
      const head = el.querySelector('thead')?.getBoundingClientRect().height ?? 30
      const row = el.querySelector('tbody tr')?.getBoundingClientRect().height || fallbackRow
      const free = main.clientHeight - top - head - 76
      setRows(Math.max(min, Math.floor(free / row)))
    }
    calc()
    window.addEventListener('resize', calc)
    return () => window.removeEventListener('resize', calc)
  }, [tableRef, fallbackRow, min, fullScreen])
  return rows
}

/** Pagina corrente nell'indirizzo (?pagina=), così tornando indietro si ritrova la stessa. */
export function usePage(param = 'pagina'): [number, (p: number) => void] {
  const [params, setParams] = useSearchParams()
  const page = Math.max(1, Number(params.get(param)) || 1)
  const setPage = useCallback(
    (p: number) =>
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          if (p <= 1) next.delete(param)
          else next.set(param, String(p))
          return next
        },
        { replace: true }
      ),
    [param, setParams]
  )
  return [page, setPage]
}

/** Numeri da mostrare: sempre prima e ultima, la corrente con le vicine, puntini nei buchi. */
function pageList(page: number, pages: number): Array<number | '…'> {
  const keep = new Set([1, pages, page - 1, page, page + 1].filter((p) => p >= 1 && p <= pages))
  const out: Array<number | '…'> = []
  let prev = 0
  for (const p of [...keep].sort((a, b) => a - b)) {
    if (p - prev > 1) out.push('…')
    out.push(p)
    prev = p
  }
  return out
}

interface PagerProps {
  page: number
  pageSize: number
  total: number
  onPage: (p: number) => void
  noun?: [string, string]
}

export function Pager({ page, pageSize, total, onPage, noun = ['riga', 'righe'] }: PagerProps) {
  const pages = Math.max(1, Math.ceil(total / pageSize))
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1
  const to = Math.min(total, page * pageSize)
  const btn = 'grid h-8 min-w-8 place-items-center rounded-lg px-2 text-[13px] transition-colors'
  return (
    <nav aria-label="Pagine" className="mt-4 flex items-center justify-between gap-4">
      <span className="num text-[13px] text-faint">
        {from}–{to} di {total} {total === 1 ? noun[0] : noun[1]}
      </span>
      {pages > 1 && (
        <div className="flex items-center gap-1">
          <button type="button" className={`${btn} text-muted hover:bg-ink-850 hover:text-fg disabled:opacity-30 disabled:hover:bg-transparent`} disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Pagina precedente">
            <ChevronLeft size={16} />
          </button>
          {pageList(page, pages).map((p, i) =>
            p === '…' ? (
              <span key={`gap${i}`} className="px-1 text-faint">…</span>
            ) : (
              <button
                key={p}
                type="button"
                aria-current={p === page ? 'page' : undefined}
                onClick={() => onPage(p)}
                className={`${btn} num ${p === page ? 'bg-ink-700 font-semibold text-fg' : 'text-muted hover:bg-ink-850 hover:text-fg'}`}
              >
                {p}
              </button>
            )
          )}
          <button type="button" className={`${btn} text-muted hover:bg-ink-850 hover:text-fg disabled:opacity-30 disabled:hover:bg-transparent`} disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label="Pagina successiva">
            <ChevronRight size={16} />
          </button>
        </div>
      )}
    </nav>
  )
}

/** Righe della pagina corrente, con la pagina riportata nei limiti se i filtri riducono l'elenco. */
export function slicePage<T>(rows: T[], page: number, pageSize: number): { items: T[]; page: number } {
  const pages = Math.max(1, Math.ceil(rows.length / pageSize))
  const p = Math.min(page, pages)
  return { items: rows.slice((p - 1) * pageSize, p * pageSize), page: p }
}
