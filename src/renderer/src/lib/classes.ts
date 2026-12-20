/** Classi delle vetture: nome leggibile e colore (palette ispirata a LMU / WEC). */

export interface ClassInfo {
  id: string
  label: string
  color: string
  order: number
}

const KNOWN: Record<string, Omit<ClassInfo, 'id'>> = {
  Hyper: { label: 'Hypercar', color: '#E8404A', order: 0 },
  Hypercar: { label: 'Hypercar', color: '#E8404A', order: 0 },
  LMP2: { label: 'LMP2', color: '#4C7DFF', order: 1 },
  LMP2_ELMS: { label: 'LMP2 ELMS', color: '#7FA2FF', order: 2 },
  LMP3: { label: 'LMP3', color: '#B57BFF', order: 3 },
  GTE: { label: 'GTE', color: '#2FBF71', order: 4 },
  GT3: { label: 'LMGT3', color: '#FF8A1F', order: 5 },
  LMGT3: { label: 'LMGT3', color: '#FF8A1F', order: 5 },
  Innovative: { label: 'Garage 56', color: '#C9D3E0', order: 6 }
}

/** Tutte le classi di LMU, una volta sola e in ordine (per la legenda dei colori). */
export const ALL_CLASSES: ClassInfo[] = ['Hyper', 'LMP2', 'LMP2_ELMS', 'LMP3', 'GTE', 'GT3', 'Innovative'].map((id) => ({ id, ...KNOWN[id] }))

export function classInfo(raw: string): ClassInfo {
  const k = KNOWN[raw]
  if (k) return { id: raw, ...k }
  return { id: raw, label: raw.replace(/_/g, ' ') || 'N/D', color: '#8592A6', order: 99 }
}

export function classLabel(raw: string): string {
  return classInfo(raw).label
}
