import { useId } from 'react'
import { motion } from 'motion/react'
import { trackMap, type TrackLayoutMap } from '../lib/trackmaps'

interface TrackMapProps {
  venue: string
  course: string
  length: number
  /** Lato del riquadro in px: serve a tenere costante lo spessore della linea. */
  size: number
  /** Spessore della linea in px. */
  weight?: number
  color?: string
  /** Bagliore attorno al tracciato, nel colore dato. */
  glow?: string | null
  draw?: boolean
  className?: string
}

/** Contorno della pista (OpenStreetMap), disegnato con un tratto che si completa all'apparizione. */
export function TrackMap({ venue, course, length, size, weight = 2.5, color = 'var(--color-fg)', glow = null, draw = true, className = '' }: TrackMapProps) {
  const map = trackMap(venue, course, length)
  return <TrackShape map={map} size={size} weight={weight} color={color} glow={glow} draw={draw} className={className} />
}

export function TrackShape({ map, size, weight = 2.5, color = 'var(--color-fg)', glow = null, draw = true, className = '' }: Omit<TrackMapProps, 'venue' | 'course' | 'length'> & { map: TrackLayoutMap | null }) {
  const id = useId().replace(/:/g, '')
  if (!map) {
    return (
      <svg viewBox="0 0 100 60" className={className} style={{ width: size, height: size * 0.6 }} aria-hidden="true">
        <rect x="6" y="6" width="88" height="48" rx="24" fill="none" stroke="var(--color-ink-600)" strokeWidth={2} strokeDasharray="4 5" />
      </svg>
    )
  }
  const [, , w, h] = map.viewBox.split(' ').map(Number)
  const pad = 40
  const box = `${-pad} ${-pad} ${w + pad * 2} ${h + pad * 2}`
  const unit = (Math.max(w, h) + pad * 2) / size
  const sw = weight * unit
  return (
    <svg viewBox={box} className={className} style={{ width: size, height: size * ((h + pad * 2) / (Math.max(w, h) + pad * 2)) }} role="img" aria-label="Mappa del tracciato">
      {glow && (
        <defs>
          <filter id={`g${id}`} x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation={sw * 1.6} />
          </filter>
        </defs>
      )}
      <path d={map.d} fill="none" stroke="rgb(255 255 255 / 0.06)" strokeWidth={sw * 3.2} strokeLinejoin="round" strokeLinecap="round" />
      {glow && (
        <motion.path
          d={map.d}
          fill="none"
          stroke={glow}
          strokeWidth={sw * 2}
          strokeLinejoin="round"
          filter={`url(#g${id})`}
          initial={draw ? { pathLength: 0, opacity: 0 } : false}
          animate={{ pathLength: 1, opacity: 0.55 }}
          transition={{ duration: 1.4, ease: [0.4, 0, 0.2, 1] }}
        />
      )}
      <motion.path
        d={map.d}
        fill="none"
        stroke={color}
        strokeWidth={sw}
        strokeLinejoin="round"
        strokeLinecap="round"
        initial={draw ? { pathLength: 0 } : false}
        animate={{ pathLength: 1 }}
        transition={{ duration: 1.4, ease: [0.4, 0, 0.2, 1] }}
      />
    </svg>
  )
}
