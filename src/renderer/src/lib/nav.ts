import { useCallback } from 'react'
import { useLocation, useSearchParams } from 'react-router'

/**
 * Parametri dell'indirizzo modificati sul posto (replace), conservando lo stato di navigazione:
 * così il pulsante per tornare indietro resta quello della pagina di provenienza.
 */
export function useReplaceParams(): [URLSearchParams, (change: (next: URLSearchParams) => void) => void] {
  const [params, setParams] = useSearchParams()
  const { state } = useLocation()
  const update = useCallback(
    (change: (next: URLSearchParams) => void) =>
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          change(next)
          return next
        },
        { replace: true, state }
      ),
    [setParams, state]
  )
  return [params, update]
}
