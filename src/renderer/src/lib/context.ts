/** Il contesto di visualizzazione: classe → auto → pista, applicato a tutte le pagine. */
import type { MySession } from './stats'

export interface ViewContext {
  carClass: string | null
  car: string | null
  track: string | null
}

export type ContextKey = keyof ViewContext

/** true se la sessione rientra nel contesto; `skip` esclude alcune chiavi (es. la pagina della pista ignora `track`). */
export function inContext(ms: MySession, ctx: ViewContext, skip: ContextKey[] = []): boolean {
  if (ctx.carClass && !skip.includes('carClass') && ms.carClass !== ctx.carClass) return false
  if (ctx.car && !skip.includes('car') && ms.car !== ctx.car) return false
  if (ctx.track && !skip.includes('track') && ms.track !== ctx.track) return false
  return true
}

export function filterContext(mine: MySession[], ctx: ViewContext, skip: ContextKey[] = []): MySession[] {
  if (!ctx.carClass && !ctx.car && !ctx.track) return mine
  return mine.filter((m) => inContext(m, ctx, skip))
}

export const hasContext = (ctx: ViewContext): boolean => Boolean(ctx.carClass || ctx.car || ctx.track)
