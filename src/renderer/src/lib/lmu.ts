/**
 * Catalogo dei circuiti di Le Mans Ultimate e dei DLC che li contengono (verificato sullo Steam store, dicembre 2026).
 * Gli `id` coincidono con quelli delle mappe (assets/track-maps.json).
 */
import type { OwnedDlc } from '@shared/api'

export interface Dlc {
  appId: number
  /** Nome sullo Steam store senza il prefisso "Le Mans Ultimate - ". */
  name: string
  /** Pass che lo comprendono. */
  passes: number[]
}

export const DLCS: Dlc[] = [
  { appId: 2973290, name: '2024 Pack 1', passes: [2997280] },
  { appId: 3151390, name: '2024 Pack 2', passes: [2997280] },
  { appId: 3260810, name: '2024 Pack 3', passes: [2997280] },
  { appId: 3511300, name: '2024 Pack 5', passes: [2997280] },
  { appId: 3954000, name: 'ELMS Pack 1', passes: [3948300] },
  { appId: 3954010, name: 'ELMS Pack 2', passes: [3948300] },
  { appId: 3954020, name: 'ELMS Pack 3', passes: [3948300] },
  { appId: 4694190, name: 'US Track Pack 1', passes: [4906890] },
  { appId: 4694200, name: 'US Track Pack 2', passes: [4906890] },
  { appId: 4694210, name: 'US Track Pack 3', passes: [4906890] }
]

export interface LmuTrack {
  id: string
  /** Nome breve. */
  name: string
  /** Nome ufficiale del circuito. */
  official: string
  country: string
  /** App id del DLC; null = gioco base. */
  dlc: number | null
}

export const LMU_TRACKS: LmuTrack[] = [
  { id: 'lemans', name: 'Le Mans', official: 'Circuit de la Sarthe', country: 'Francia', dlc: null },
  { id: 'monza', name: 'Monza', official: 'Autodromo Nazionale Monza', country: 'Italia', dlc: null },
  { id: 'spa', name: 'Spa-Francorchamps', official: 'Circuit de Spa-Francorchamps', country: 'Belgio', dlc: null },
  { id: 'fuji', name: 'Fuji', official: 'Fuji Speedway', country: 'Giappone', dlc: null },
  { id: 'bahrain', name: 'Bahrain', official: 'Bahrain International Circuit', country: 'Bahrein', dlc: null },
  { id: 'portimao', name: 'Portimão', official: 'Algarve International Circuit', country: 'Portogallo', dlc: null },
  { id: 'sebring', name: 'Sebring', official: 'Sebring International Raceway', country: 'Stati Uniti', dlc: null },
  { id: 'imola', name: 'Imola', official: 'Autodromo Internazionale Enzo e Dino Ferrari', country: 'Italia', dlc: 2973290 },
  { id: 'cota', name: 'Austin', official: 'Circuit of the Americas', country: 'Stati Uniti', dlc: 3151390 },
  { id: 'interlagos', name: 'Interlagos', official: 'Autódromo José Carlos Pace', country: 'Brasile', dlc: 3260810 },
  { id: 'lusail', name: 'Lusail', official: 'Lusail International Circuit', country: 'Qatar', dlc: 3511300 },
  { id: 'silverstone', name: 'Silverstone', official: 'Silverstone Circuit', country: 'Regno Unito', dlc: 3954000 },
  { id: 'paulricard', name: 'Paul Ricard', official: 'Circuit Paul Ricard', country: 'Francia', dlc: 3954010 },
  { id: 'barcelona', name: 'Barcellona', official: 'Circuit de Barcelona-Catalunya', country: 'Spagna', dlc: 3954020 },
  { id: 'daytona', name: 'Daytona', official: 'Daytona International Speedway', country: 'Stati Uniti', dlc: 4694190 },
  { id: 'lagunaseca', name: 'Laguna Seca', official: 'WeatherTech Raceway Laguna Seca', country: 'Stati Uniti', dlc: 4694190 },
  { id: 'roadatlanta', name: 'Road Atlanta', official: 'Michelin Raceway Road Atlanta', country: 'Stati Uniti', dlc: 4694200 },
  { id: 'longbeach', name: 'Long Beach', official: 'Circuito cittadino di Long Beach', country: 'Stati Uniti', dlc: 4694200 },
  { id: 'watkinsglen', name: 'Watkins Glen', official: 'Watkins Glen International', country: 'Stati Uniti', dlc: 4694210 },
  { id: 'indianapolis', name: 'Indianapolis', official: 'Indianapolis Motor Speedway', country: 'Stati Uniti', dlc: 4694210 }
]

const byId = new Map(LMU_TRACKS.map((t) => [t.id, t]))
const dlcById = new Map(DLCS.map((d) => [d.appId, d]))

export function lmuTrack(id: string | null): LmuTrack | null {
  return id ? (byId.get(id) ?? null) : null
}

export function dlcName(appId: number | null): string {
  if (appId === null) return 'Gioco base'
  return dlcById.get(appId)?.name ?? 'DLC'
}

/** Stato di una pista: compresa nel gioco, posseduta, non posseduta o sconosciuta (Steam non letto). */
export type Ownership = 'base' | 'owned' | 'locked' | 'unknown'

export function ownership(track: LmuTrack, info: OwnedDlc | null, driven: boolean): Ownership {
  if (track.dlc === null) return 'base'
  // Se ci hai guidato, la pista è tua (non si guida un DLC che non si possiede).
  if (driven) return 'owned'
  if (!info || !info.detected) return 'unknown'
  const dlc = dlcById.get(track.dlc)
  const owned = info.owned.includes(track.dlc) || (dlc?.passes.some((p) => info.owned.includes(p)) ?? false)
  return owned ? 'owned' : 'locked'
}
