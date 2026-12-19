import { useId } from 'react'

/** FNV-1a a 32 bit più rimescolamento: lo stesso nome dà sempre lo stesso casco. */
function hash(s: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  // Rimescolamento finale (fmix32 di MurmurHash3): nomi simili danno colori lontani.
  h ^= h >>> 16
  h = Math.imul(h, 0x85ebca6b)
  h ^= h >>> 13
  h = Math.imul(h, 0xc2b2ae35)
  h ^= h >>> 16
  return h >>> 0
}

export interface HelmetLivery {
  base: string
  accent: string
  pattern: 0 | 1 | 2 | 3
}

/** Livrea "casuale" ma stabile per ogni pilota. */
export function liveryOf(name: string): HelmetLivery {
  const h = hash(name.trim().toLowerCase())
  const hue = h % 360
  const sat = 62 + ((h >>> 9) % 24)
  const light = 50 + ((h >>> 14) % 12)
  // Seconda tinta: complementare, triadica o quasi bianca, per avere caschi ben diversi tra loro.
  const mode = (h >>> 19) % 3
  const accent =
    mode === 0
      ? `hsl(${(hue + 180) % 360} ${sat}% ${light + 8}%)`
      : mode === 1
        ? `hsl(${(hue + 120) % 360} ${sat}% ${light}%)`
        : `hsl(${hue} 30% 92%)`
  return { base: `hsl(${hue} ${sat}% ${light}%)`, accent, pattern: ((h >>> 23) % 4) as HelmetLivery['pattern'] }
}

const SHELL = 'M4 18C4 9 10 3 18 3c7 0 11 5 11 11v5c0 2.8-2.2 5-5 5H8c-2.2 0-4-1.8-4-4z'

/** Casco di profilo con i colori del pilota. */
export function Helmet({ name, size = 22, className = '' }: { name: string; size?: number; className?: string }) {
  const id = useId()
  const { base, accent, pattern } = liveryOf(name)
  return (
    <svg width={size} height={size * (28 / 32)} viewBox="0 0 32 28" className={`shrink-0 ${className}`} aria-hidden="true">
      <defs>
        <clipPath id={`${id}c`}>
          <path d={SHELL} />
        </clipPath>
      </defs>
      <path d={SHELL} fill={base} />
      <g clipPath={`url(#${id}c)`} fill={accent}>
        {pattern === 0 && <rect x="0" y="17.5" width="32" height="3" />}
        {pattern === 1 && <path d="M0 26 12 0h5L5 26z" />}
        {pattern === 2 && <rect x="0" y="0" width="32" height="8.5" />}
        {pattern === 3 && <path d="M2 9l13 5.5L2 20v-3.5l7-2L2 12.5z" />}
      </g>
      {/* visiera */}
      <path d="M16 11h12.6c.3 1 .4 2 .4 3v2H18c-1.1 0-2-.9-2-2z" fill="#0c1118" />
      <path d="M18 12.4h9.6" stroke="rgb(255 255 255 / 0.28)" strokeWidth="0.9" strokeLinecap="round" />
      {/* riflesso e bordo */}
      <path d="M8.5 9.5C10.5 6.5 13.8 4.8 17.5 4.6" stroke="rgb(255 255 255 / 0.35)" strokeWidth="1.2" fill="none" strokeLinecap="round" />
      <path d={SHELL} fill="none" stroke="rgb(0 0 0 / 0.35)" strokeWidth="0.8" />
    </svg>
  )
}
