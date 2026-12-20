import { helmetSvg } from './Helmet'
import logoUrl from '../assets/logo.png'

/** Una riga della classifica, già pronta da disegnare. */
export interface ShareRow {
  pos: number
  name: string
  car: string
  isMe: boolean
  isAi: boolean
  laps: number
  /** Distacco già scritto ("+1.357", "+2 giri") o vuoto. */
  gap: string
  best: string
  bestIsFastest: boolean
  /** Solo in gara: posizioni guadagnate (>0), perse (<0), uguali (0), RIT, SQ o null se non si sa. */
  moved: number | 'RIT' | 'SQ' | null
}

export interface ShareStandings {
  /** "Gara", "Qualifica", "Prove". */
  typeLabel: string
  title: string
  date: string
  /** Riga sotto il titolo: auto, classe, piloti. */
  subtitle: string
  classColor: string
  isRace: boolean
  rows: ShareRow[]
  /** Contorno della pista (path SVG con il suo viewBox) o null. */
  map: { d: string; viewBox: string } | null
  fastest: string | null
}

const W = 1080
const PAD = 56
const ROW = 66
const SCALE = 2

const INK = '#0d1219'
const FG = '#eef1f5'
const MUTED = '#9aa5b6'
const FAINT = '#6b788c'
const BEST = '#3fd68e'
const DANGER = '#f0616d'
const SLOWER = '#f2c94c'
const PODIUM = ['#f2c94c', '#d5dbe3', '#d9915c']

const SANS = "'Inter Variable', 'Segoe UI', sans-serif"
const DISPLAY = "'Saira Variable', 'Inter Variable', sans-serif"

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Immagine non caricata'))
    img.src = src
  })
}

const svgUrl = (svg: string): string => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`

/** Testo accorciato con "…" se non sta nella larghezza data. */
function fit(ctx: CanvasRenderingContext2D, text: string, max: number): string {
  if (ctx.measureText(text).width <= max) return text
  let t = text
  while (t.length > 1 && ctx.measureText(`${t}…`).width > max) t = t.slice(0, -1)
  return `${t.trimEnd()}…`
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}

/** Colonne a destra (bordo destro di ogni colonna). */
function columns(isRace: boolean): Array<{ key: 'laps' | 'gap' | 'best' | 'moved'; label: string; right: number }> {
  return isRace
    ? [
        { key: 'laps', label: 'Giri', right: 600 },
        { key: 'gap', label: 'Distacco', right: 750 },
        { key: 'best', label: 'Giro migliore', right: 905 },
        { key: 'moved', label: 'Posizioni', right: W - PAD }
      ]
    : [
        { key: 'best', label: 'Giro migliore', right: 760 },
        { key: 'gap', label: 'Distacco', right: 905 },
        { key: 'laps', label: 'Giri', right: W - PAD }
      ]
}

/** Disegna la classifica come immagine PNG da condividere. */
export async function renderStandingsImage(data: ShareStandings): Promise<Blob> {
  await Promise.all([
    document.fonts.load(`700 52px ${DISPLAY}`),
    document.fonts.load(`600 20px ${SANS}`),
    document.fonts.load(`400 15px ${SANS}`)
  ])
  const [logo, helmets] = await Promise.all([
    loadImage(logoUrl).catch(() => null),
    Promise.all(data.rows.map((r, i) => loadImage(svgUrl(helmetSvg(r.name, 44 * SCALE, `s${i}`))).catch(() => null)))
  ])

  const headerH = 250
  const tableTop = headerH + 40
  const footerH = 96
  const H = tableTop + data.rows.length * ROW + footerH

  const canvas = document.createElement('canvas')
  canvas.width = W * SCALE
  canvas.height = H * SCALE
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas non disponibile')
  ctx.scale(SCALE, SCALE)
  ctx.textBaseline = 'alphabetic'

  // Fondo con il bagliore nel colore della classe.
  ctx.fillStyle = INK
  ctx.fillRect(0, 0, W, H)
  const glow = ctx.createRadialGradient(120, 40, 0, 120, 40, 760)
  glow.addColorStop(0, `${data.classColor}40`)
  glow.addColorStop(1, `${data.classColor}00`)
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, W, H)
  // Striscia nel colore della classe sul bordo sinistro.
  ctx.fillStyle = data.classColor
  ctx.fillRect(0, 0, 6, H)

  // Tracciato in alto a destra, con bagliore.
  if (data.map) {
    const [, , vw, vh] = data.map.viewBox.split(' ').map(Number)
    const boxW = 250
    const boxH = 170
    const k = Math.min(boxW / vw, boxH / vh)
    const ox = W - PAD - vw * k
    const oy = 58 + (boxH - vh * k) / 2
    const path = new Path2D(data.map.d)
    ctx.save()
    ctx.translate(ox, oy)
    ctx.scale(k, k)
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    ctx.strokeStyle = 'rgba(255,255,255,0.07)'
    ctx.lineWidth = 12 / k
    ctx.stroke(path)
    ctx.shadowColor = data.classColor
    ctx.shadowBlur = 18
    ctx.strokeStyle = FG
    ctx.lineWidth = 3.2 / k
    ctx.stroke(path)
    ctx.restore()
  }

  // Intestazione.
  const textMax = W - PAD * 2 - (data.map ? 290 : 0)
  ctx.fillStyle = data.classColor
  ctx.font = `600 22px ${DISPLAY}`
  ctx.fillText(data.typeLabel, PAD, 92)
  const typeW = ctx.measureText(data.typeLabel).width
  ctx.fillStyle = MUTED
  ctx.font = `400 17px ${SANS}`
  ctx.fillText(data.date, PAD + typeW + 14, 92)

  // Titolo: si rimpicciolisce fino a 34 px per starci intero, poi i puntini.
  ctx.fillStyle = FG
  let titleSize = 50
  ctx.font = `700 ${titleSize}px ${DISPLAY}`
  while (titleSize > 34 && ctx.measureText(data.title).width > textMax) {
    titleSize -= 2
    ctx.font = `700 ${titleSize}px ${DISPLAY}`
  }
  ctx.fillText(fit(ctx, data.title, textMax), PAD, 152)

  ctx.fillStyle = MUTED
  ctx.font = `400 18px ${SANS}`
  ctx.fillText(fit(ctx, data.subtitle, textMax), PAD, 190)

  // Intestazione delle colonne.
  const cols = columns(data.isRace)
  ctx.font = `500 14px ${SANS}`
  ctx.fillStyle = FAINT
  ctx.textAlign = 'left'
  ctx.fillText('Pos.', PAD, tableTop - 14)
  ctx.fillText('Pilota', PAD + 124, tableTop - 14)
  ctx.textAlign = 'right'
  for (const c of cols) ctx.fillText(c.label, c.right, tableTop - 14)

  // Righe.
  data.rows.forEach((r, i) => {
    const y = tableTop + i * ROW
    const mid = y + ROW / 2
    if (r.isMe) {
      ctx.fillStyle = 'rgba(207,227,255,0.08)'
      roundRect(ctx, PAD - 16, y + 3, W - PAD * 2 + 32, ROW - 6, 12)
      ctx.fill()
      ctx.fillStyle = data.classColor
      roundRect(ctx, PAD - 16, y + 3, 5, ROW - 6, 3)
      ctx.fill()
    } else if (i > 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.06)'
      ctx.fillRect(PAD - 16, y, W - PAD * 2 + 32, 1)
    }

    // Posizione: sul podio colorata.
    ctx.textAlign = 'left'
    ctx.font = `700 30px ${DISPLAY}`
    ctx.fillStyle = r.pos <= 3 && r.moved !== 'RIT' && r.moved !== 'SQ' ? PODIUM[r.pos - 1] : MUTED
    ctx.fillText(String(r.pos), PAD, mid + 10)

    const helmet = helmets[i]
    if (helmet) ctx.drawImage(helmet, PAD + 64, mid - 17.6, 44, 35.2)

    const nameX = PAD + 124
    const nameMax = cols[0].right - 90 - nameX
    ctx.font = `${r.isMe ? 700 : 600} 20px ${SANS}`
    ctx.fillStyle = FG
    const name = fit(ctx, r.name, nameMax - (r.isAi ? 34 : 0))
    ctx.fillText(name, nameX, mid - 2)
    if (r.isAi) {
      const nw = ctx.measureText(name).width
      ctx.font = `500 13px ${SANS}`
      ctx.fillStyle = FAINT
      ctx.fillText('IA', nameX + nw + 9, mid - 3)
    }
    ctx.font = `400 14px ${SANS}`
    ctx.fillStyle = FAINT
    ctx.fillText(fit(ctx, r.car, nameMax), nameX, mid + 19)

    ctx.textAlign = 'right'
    for (const c of cols) {
      if (c.key === 'laps') {
        ctx.font = `500 18px ${SANS}`
        ctx.fillStyle = MUTED
        ctx.fillText(String(r.laps), c.right, mid + 7)
      } else if (c.key === 'gap') {
        ctx.font = `500 18px ${SANS}`
        ctx.fillStyle = r.gap ? MUTED : FAINT
        ctx.fillText(r.gap || '—', c.right, mid + 7)
      } else if (c.key === 'best') {
        ctx.font = `600 19px ${SANS}`
        ctx.fillStyle = r.bestIsFastest ? BEST : FG
        ctx.fillText(r.best, c.right, mid + 7)
      } else {
        drawMoved(ctx, r.moved, c.right, mid)
      }
    }
  })

  // Piede: giro più veloce e marchio.
  const fy = H - footerH / 2 + 6
  ctx.fillStyle = 'rgba(255,255,255,0.06)'
  ctx.fillRect(PAD - 16, H - footerH, W - PAD * 2 + 32, 1)
  ctx.textAlign = 'left'
  if (data.fastest) {
    ctx.fillStyle = BEST
    ctx.beginPath()
    ctx.arc(PAD + 5, fy - 6, 5, 0, Math.PI * 2)
    ctx.fill()
    ctx.font = `400 16px ${SANS}`
    ctx.fillStyle = MUTED
    ctx.fillText(`Giro più veloce: ${data.fastest}`, PAD + 20, fy)
  }
  ctx.textAlign = 'right'
  ctx.font = `700 19px ${DISPLAY}`
  ctx.fillStyle = FG
  ctx.fillText('LMU Stintbook', W - PAD, fy)
  if (logo) {
    const tw = ctx.measureText('LMU Stintbook').width
    ctx.drawImage(logo, W - PAD - tw - 46, fy - 27, 36, 36)
  }

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Immagine non creata'))), 'image/png'))
}

function drawMoved(ctx: CanvasRenderingContext2D, moved: ShareRow['moved'], right: number, mid: number): void {
  ctx.textAlign = 'right'
  if (moved === null) return
  if (moved === 'RIT' || moved === 'SQ') {
    ctx.font = `700 17px ${SANS}`
    ctx.fillStyle = moved === 'RIT' ? SLOWER : DANGER
    ctx.fillText(moved, right, mid + 6)
    return
  }
  if (moved === 0) {
    ctx.fillStyle = FAINT
    ctx.fillRect(right - 16, mid - 1, 14, 2.5)
    return
  }
  const up = moved > 0
  const color = up ? BEST : DANGER
  ctx.font = `600 18px ${SANS}`
  ctx.fillStyle = color
  const text = String(Math.abs(moved))
  ctx.fillText(text, right, mid + 7)
  const tw = ctx.measureText(text).width
  // Freccia: asta e punta.
  const ax = right - tw - 13
  ctx.strokeStyle = color
  ctx.lineWidth = 2.4
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.beginPath()
  if (up) {
    ctx.moveTo(ax, mid + 7)
    ctx.lineTo(ax, mid - 7)
    ctx.moveTo(ax - 5, mid - 2)
    ctx.lineTo(ax, mid - 7)
    ctx.lineTo(ax + 5, mid - 2)
  } else {
    ctx.moveTo(ax, mid - 7)
    ctx.lineTo(ax, mid + 7)
    ctx.moveTo(ax - 5, mid + 2)
    ctx.lineTo(ax, mid + 7)
    ctx.lineTo(ax + 5, mid + 2)
  }
  ctx.stroke()
}
