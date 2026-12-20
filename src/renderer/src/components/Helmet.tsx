import { useId } from 'react'

/** FNV-1a a 32 bit più rimescolamento: lo stesso nome dà sempre lo stesso casco. */
function hash(s: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  // Rimescolamento finale (fmix32 di MurmurHash3): nomi simili danno caschi lontani.
  h ^= h >>> 16
  h = Math.imul(h, 0x85ebca6b)
  h ^= h >>> 13
  h = Math.imul(h, 0xc2b2ae35)
  h ^= h >>> 16
  return h >>> 0
}

const WHITE = '#f1f2ee'
const BLACK = '#15181d'

/** Colori da livrea da corsa, ognuno con gli abbinamenti che gli stanno bene. */
const PALETTE: Array<{ base: string; accents: string[] }> = [
  { base: '#d4202c', accents: [WHITE, '#ffc61a', BLACK] }, // rosso corsa
  { base: '#ff7a00', accents: ['#1c2d52', WHITE, BLACK] }, // papaya
  { base: '#0e5a3a', accents: ['#f2c230', WHITE] }, // verde inglese
  { base: '#86bde8', accents: ['#ff7a00', WHITE, '#1c2d52'] }, // azzurro
  { base: '#1f47a8', accents: ['#ffc61a', '#e8384f', WHITE] }, // blu
  { base: '#f4c21f', accents: [BLACK, '#1f47a8', '#d4202c'] }, // giallo
  { base: WHITE, accents: ['#d4202c', '#1f47a8', BLACK, '#0e5a3a'] }, // bianco
  { base: BLACK, accents: ['#f4c21f', '#d4202c', WHITE, '#25c2b0'] }, // nero
  { base: '#c4185e', accents: [WHITE, BLACK] }, // magenta
  { base: '#00897b', accents: [WHITE, '#ffc61a'] }, // verde acqua
  { base: '#9aa4b0', accents: ['#d4202c', BLACK, '#00a3e0'] }, // argento
  { base: '#5a2d8c', accents: ['#f4c21f', WHITE] }, // viola
  { base: '#00a3e0', accents: [WHITE, BLACK, '#ff7a00'] } // celeste
]

const PATTERNS = 7

export interface HelmetLivery {
  base: string
  accent: string
  /** Terzo colore per i filetti. */
  trim: string
  pattern: number
}

/** Livrea "casuale" ma stabile per ogni pilota. */
export function liveryOf(name: string): HelmetLivery {
  const h = hash(name.trim().toLowerCase())
  const p = PALETTE[h % PALETTE.length]
  const accent = p.accents[(h >>> 8) % p.accents.length]
  const others = p.accents.filter((c) => c !== accent)
  const trim = others.length ? others[(h >>> 12) % others.length] : p.base === WHITE ? BLACK : WHITE
  return { base: p.base, accent, trim, pattern: (h >>> 16) % PATTERNS }
}

/* Casco integrale di profilo, rivolto a destra, in un riquadro 40×32. */
const SHELL = 'M7.5 25.2C4.6 22.4 3.9 18.6 4.4 15C5.4 8.2 11.6 3 19.6 3C28.2 3 34.6 8.4 35.6 15.6L36.2 21C36.4 23.8 34.8 26 32.2 26.4L21 27.2C17 27.4 13.6 27.1 10.8 26.6Z'
const VISOR = 'M20.3 11.6C24.6 10.8 30.4 10.9 35.2 12.3L35.8 17.9C31.2 18.6 25.4 18.9 21.4 18.6C20 18.5 19.2 17.6 19.2 16.2V13.2C19.2 12.4 19.6 11.8 20.3 11.6Z'

function patternMarkup(l: HelmetLivery): string {
  const { accent, trim } = l
  switch (l.pattern) {
    case 0: // fascia laterale con filetto
      return `<rect x="0" y="19" width="40" height="3.6" fill="${accent}"/><rect x="0" y="22.6" width="40" height="0.9" fill="${trim}"/>`
    case 1: // doppia riga dal retro alla visiera
      return `<path d="M0 17.5C10 16 18 12.5 40 9.5V11.2C18 14.2 10 17.7 0 19.2Z" fill="${accent}"/><path d="M0 21C10 19.5 18 16 40 13V14.4C18 17.4 10 20.9 0 22.4Z" fill="${accent}"/>`
    case 2: // calotta
      return `<path d="M0 0H40V8.6C30 11.4 14 11.4 0 8.2Z" fill="${accent}"/><path d="M0 8.2C14 11.4 30 11.4 40 8.6V9.6C30 12.4 14 12.4 0 9.2Z" fill="${trim}"/>`
    case 3: // onda dal collo verso la visiera
      return `<path d="M0 25C11 23.5 19 15.5 40 11.2V16C22 18.2 14 25.5 6 30Z" fill="${accent}"/><path d="M0 23.6C11 22.1 19 14.1 40 9.8V11.2C19 15.5 11 23.5 0 25Z" fill="${trim}"/>`
    case 4: // freccia in avanti
      return `<path d="M5 11.5L19 17L5 22.5V19.2L12.4 17L5 14.8Z" fill="${accent}"/><path d="M11 11.5L25 17L11 22.5V20.4L19.6 17L11 13.6Z" fill="${trim}"/>`
    case 5: // metà anteriore di un altro colore
      return `<path d="M23 0L15 32H40V0Z" fill="${accent}"/><path d="M22.2 0L14.2 32H15.4L23.4 0Z" fill="${trim}"/>`
    default: { // fascia a scacchi
      let out = ''
      for (let i = 0; i < 14; i++) {
        out += `<rect x="${i * 3}" y="19.6" width="3" height="1.8" fill="${i % 2 ? accent : trim}"/>`
        out += `<rect x="${i * 3}" y="21.4" width="3" height="1.8" fill="${i % 2 ? trim : accent}"/>`
      }
      return out
    }
  }
}

/**
 * Il casco come SVG completo: lo usano sia l'interfaccia sia l'immagine della classifica (che lo disegna su un canvas).
 * Nel testo entrano solo colori fissi e numeri, mai il nome del pilota.
 */
export function helmetSvg(name: string, width: number, idPrefix: string): string {
  const l = liveryOf(name)
  const id = idPrefix.replace(/[^a-zA-Z0-9_-]/g, '')
  const height = Math.round(width * 0.8 * 100) / 100
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 40 32">` +
    `<defs>` +
    `<clipPath id="${id}c"><path d="${SHELL}"/></clipPath>` +
    `<linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0.3"/><stop offset="0.45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.38"/></linearGradient>` +
    `<linearGradient id="${id}v" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2b3a4e"/><stop offset="0.55" stop-color="#0b1017"/><stop offset="1" stop-color="#1a2533"/></linearGradient>` +
    `</defs>` +
    `<path d="${SHELL}" fill="${l.base}"/>` +
    `<g clip-path="url(#${id}c)">${patternMarkup(l)}<rect width="40" height="32" fill="url(#${id}s)"/></g>` +
    // bordo al collo
    `<path d="M9 25.6C15 26.9 24 27.2 32.6 26.3L32.4 27.7C24 28.6 15 28.3 8.6 27Z" fill="#0e1116"/>` +
    // prese d'aria della mentoniera
    `<path d="M31.4 21.2h2.6M31.8 22.9h2.3" stroke="rgb(0 0 0 / 0.45)" stroke-width="0.8" stroke-linecap="round"/>` +
    // visiera fumé con riflesso
    `<path d="${VISOR}" fill="url(#${id}v)" stroke="rgb(255 255 255 / 0.22)" stroke-width="0.6"/>` +
    `<path d="M21.6 12.9C25.4 12.3 29.8 12.4 33.6 13.3" stroke="rgb(255 255 255 / 0.5)" stroke-width="0.9" fill="none" stroke-linecap="round"/>` +
    // lucido sulla calotta e contorno
    `<path d="M10.6 8.8C13.2 6.1 16.4 4.9 20.2 4.8" stroke="rgb(255 255 255 / 0.55)" stroke-width="1.1" fill="none" stroke-linecap="round"/>` +
    `<path d="${SHELL}" fill="none" stroke="rgb(0 0 0 / 0.5)" stroke-width="0.7"/>` +
    `</svg>`
  )
}

/** Casco di profilo con i colori del pilota. */
export function Helmet({ name, size = 26, className = '' }: { name: string; size?: number; className?: string }) {
  const id = useId()
  return (
    <span
      className={`inline-flex shrink-0 ${className}`}
      aria-hidden="true"
      // Markup generato qui sopra da colori fissi e numeri: nessun testo esterno.
      dangerouslySetInnerHTML={{ __html: helmetSvg(name, size, `h${id}`) }}
    />
  )
}
