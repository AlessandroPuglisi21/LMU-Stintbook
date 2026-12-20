/**
 * Scarica da OpenStreetMap il contorno delle piste di LMU e lo salva in
 * src/renderer/src/assets/track-maps.json. Da eseguire solo in sviluppo: l'app non va mai in rete.
 * Prima prova Overpass API; se è saturo, scarica l'area del circuito con la chiamata `map` dell'API di OSM.
 *
 * Per ogni circuito:
 *  1. relazioni route=raceway (una per variante, con nome e lunghezza): i tratti vengono uniti in ordine;
 *  2. se mancano, anello di tratti highway=raceway con lunghezza più vicina a quella attesa.
 *
 * Opzioni per pista: `rels` (relazioni OSM da usare anche se non sono route=raceway, es. un circuito cittadino),
 * `exclude` (nomi dei tratti da scartare), `snap` (metri entro cui unire gli estremi staccati, predefinito 8),
 * `maxTurn` (svolta massima in gradi agli incroci: evita anelli a zigzag tra tracciati paralleli).
 * Per le prove senza rete: OSM_FILE (XML della chiamata `map`) oppure OSM_JSON (risposta di Overpass).
 *
 * Dati © OpenStreetMap contributors, licenza ODbL: l'app mostra l'attribuzione.
 *
 * Uso: node scripts/fetch-tracks.mjs [id ...]
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const OUT = process.env.OUT_FILE ?? join(root, 'src/renderer/src/assets/track-maps.json')
// Server pubblici di Overpass, provati a turno: quello principale è spesso sovraccarico.
const ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://lz4.overpass-api.de/api/interpreter',
  'https://z.overpass-api.de/api/interpreter'
]

/** Circuiti di LMU: centro, raggio di ricerca (gradi), parole chiave e lunghezze attese (m). */
const VENUES = [
  { id: 'monza', name: 'Monza', keys: ['monza'], c: [45.6206, 9.281], r: 0.02, targets: [5781, 5745] },
  { id: 'spa', name: 'Spa-Francorchamps', keys: ['spa'], c: [50.4372, 5.9714], r: 0.03, targets: [6982] },
  { id: 'imola', name: 'Imola', keys: ['imola', 'enzo e dino'], c: [44.3439, 11.7167], r: 0.015, targets: [4901] },
  { id: 'fuji', name: 'Fuji', keys: ['fuji'], c: [35.3717, 138.9275], r: 0.015, targets: [4536, 4502] },
  { id: 'bahrain', name: 'Bahrain', keys: ['bahrain', 'sakhir'], c: [26.0325, 50.5106], r: 0.02, targets: [5387, 6299, 3543, 3705] },
  { id: 'interlagos', name: 'Interlagos', keys: ['interlagos', 'jose carlos pace'], c: [-23.7036, -46.6997], r: 0.012, targets: [4273] },
  { id: 'portimao', name: 'Portimão', keys: ['algarve', 'portimao'], c: [37.2272, -8.6267], r: 0.015, targets: [4635] },
  { id: 'sebring', name: 'Sebring', keys: ['sebring'], c: [27.4547, -81.3483], r: 0.02, targets: [5820, 3700] },
  { id: 'lemans', name: 'Le Mans', keys: ['sarthe', 'le mans', '24 heures'], c: [47.935, 0.215], r: 0.07, targets: [13624] },
  { id: 'cota', name: 'Austin', keys: ['americas', 'cota', 'austin'], c: [30.1328, -97.6411], r: 0.015, targets: [5513, 3702], snap: 90 },
  { id: 'lusail', name: 'Lusail', keys: ['lusail', 'losail', 'qatar'], c: [25.49, 51.4542], r: 0.015, targets: [5419] },
  { id: 'barcelona', name: 'Barcellona', keys: ['catalunya', 'barcelona', 'barcellona'], c: [41.57, 2.2611], r: 0.015, targets: [4657] },
  { id: 'paulricard', name: 'Paul Ricard', keys: ['paul ricard', 'castellet'], c: [43.2506, 5.7917], r: 0.02, targets: [5842], exclude: /driving center|glisse|terrain|^stand$/i, maxTurn: 75 },
  { id: 'silverstone', name: 'Silverstone', keys: ['silverstone'], c: [52.0786, -1.0169], r: 0.02, targets: [5891], exclude: /stowe circuit/i },
  { id: 'daytona', name: 'Daytona', keys: ['daytona'], c: [29.1852, -81.0705], r: 0.015, targets: [5729] },
  { id: 'indianapolis', name: 'Indianapolis', keys: ['indianapolis'], c: [39.795, -86.2347], r: 0.015, targets: [3925, 4192] },
  { id: 'lagunaseca', name: 'Laguna Seca', keys: ['laguna seca'], c: [36.5843, -121.7535], r: 0.01, targets: [3602] },
  { id: 'longbeach', name: 'Long Beach', keys: ['long beach'], c: [33.765, -118.189], r: 0.015, targets: [3167], rels: [18052024] },
  { id: 'roadatlanta', name: 'Road Atlanta', keys: ['road atlanta'], c: [34.146, -83.817], r: 0.012, targets: [4088] },
  { id: 'watkinsglen', name: 'Watkins Glen', keys: ['watkins glen'], c: [42.3369, -76.9272], r: 0.015, targets: [5430, 3943] }
]

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function overpass(query) {
  for (let attempt = 0; attempt < 3; attempt++) {
    let res
    try {
      res = await fetch(ENDPOINTS[attempt % ENDPOINTS.length], {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'lmu-lap-tracker-dev/1.0' },
        body: 'data=' + encodeURIComponent(query),
        signal: AbortSignal.timeout(150_000)
      })
      if (res.ok) return await res.json()
    } catch (err) {
      console.warn(`  Overpass: ${err.message}, nuovo tentativo...`)
      await sleep(Math.min(60_000, 5000 * 2 ** attempt))
      continue
    }
    console.warn(`  Overpass ${res.status}, nuovo tentativo...`)
    await sleep(Math.min(60_000, 5000 * 2 ** attempt))
  }
  throw new Error('Overpass non risponde')
}

/** Area del circuito: nodi, way e relazioni, in un formato unico per le due fonti. */
function emptyArea() {
  return { nodes: new Map(), ways: new Map(), relations: new Map() }
}

async function areaFromOverpass(bbox, rels = []) {
  const extra = rels.map((id) => `rel(${id});`).join('')
  const q = `[out:json][timeout:120];(rel["route"="raceway"](${bbox});way["highway"="raceway"](${bbox});${extra});(._;>;);out body qt;`
  return areaFromJson(await overpass(q))
}

/** Risposta JSON di Overpass -> area. */
function areaFromJson(data) {
  const area = emptyArea()
  for (const e of data.elements) {
    if (e.type === 'node') area.nodes.set(e.id, { lat: e.lat, lon: e.lon })
    else if (e.type === 'way') area.ways.set(e.id, { id: e.id, nodes: e.nodes, tags: e.tags ?? {} })
    else if (e.type === 'relation') area.relations.set(e.id, { tags: e.tags ?? {}, members: e.members })
  }
  return area
}

const attr = (s, name) => s.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1]
const unescapeXml = (s) => s.replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
function tagsOf(body) {
  const tags = {}
  for (const m of body.matchAll(/<tag k="([^"]*)" v="([^"]*)"/g)) tags[unescapeXml(m[1])] = unescapeXml(m[2])
  return tags
}

/** Chiamata `map` dell'API di OSM (limite di nodi: se si supera, il riquadro viene diviso in quattro). */
async function areaFromOsmApi([s, w, n, e], area = emptyArea(), depth = 0) {
  const url = `https://api.openstreetmap.org/api/0.6/map?bbox=${w},${s},${e},${n}`
  let res
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      res = await fetch(url, { headers: { 'User-Agent': 'lmu-lap-tracker-dev/1.0' }, signal: AbortSignal.timeout(180_000) })
      break
    } catch (err) {
      console.warn(`  API OSM: ${err.message}, nuovo tentativo...`)
      await sleep(5000 * (attempt + 1))
    }
  }
  if (!res) throw new Error('API OSM non risponde')
  if (res.status === 400 && depth < 3) {
    const mLat = (s + n) / 2
    const mLon = (w + e) / 2
    for (const box of [[s, w, mLat, mLon], [s, mLon, mLat, e], [mLat, w, n, mLon], [mLat, mLon, n, e]]) {
      await sleep(1500)
      await areaFromOsmApi(box, area, depth + 1)
    }
    return area
  }
  if (!res.ok) throw new Error(`API OSM ${res.status}`)
  return parseOsmXml(await res.text(), area)
}

/** XML dell'API di OSM -> area. */
function parseOsmXml(xml, area = emptyArea()) {
  for (const m of xml.matchAll(/<node ([^>]*?)\/?>/g)) {
    area.nodes.set(Number(attr(m[1], 'id')), { lat: Number(attr(m[1], 'lat')), lon: Number(attr(m[1], 'lon')) })
  }
  for (const m of xml.matchAll(/<way ([^>]*)>([\s\S]*?)<\/way>/g)) {
    const id = Number(attr(m[1], 'id'))
    const nodes = [...m[2].matchAll(/<nd ref="(\d+)"/g)].map((x) => Number(x[1]))
    area.ways.set(id, { id, nodes, tags: tagsOf(m[2]) })
  }
  for (const m of xml.matchAll(/<relation ([^>]*)>([\s\S]*?)<\/relation>/g)) {
    const members = [...m[2].matchAll(/<member type="(\w+)" ref="(\d+)" role="([^"]*)"/g)].map((x) => ({ type: x[1], ref: Number(x[2]), role: x[3] }))
    area.relations.set(Number(attr(m[1], 'id')), { tags: tagsOf(m[2]), members })
  }
  return area
}

async function loadArea(v) {
  // Per le prove: OSM_FILE=percorso di un XML scaricato con la chiamata `map`, senza andare in rete.
  if (process.env.OSM_FILE) return parseOsmXml(readFileSync(process.env.OSM_FILE, 'utf8'))
  if (process.env.OSM_JSON) return areaFromJson(JSON.parse(readFileSync(process.env.OSM_JSON, 'utf8')))
  const [lat, lon] = v.c
  const box = [lat - v.r, lon - v.r, lat + v.r, lon + v.r]
  try {
    return await areaFromOverpass(box.join(','), v.rels ?? [])
  } catch {
    console.warn('  ripiego: API di OpenStreetMap')
    return areaFromOsmApi(box)
  }
}

/* ---------- geometria ---------- */

const R = 6371000
function dist(a, b) {
  const toRad = (d) => (d * Math.PI) / 180
  const dLat = toRad(b.lat - a.lat)
  const dLon = toRad(b.lon - a.lon)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}
const polyLength = (pts) => pts.reduce((acc, p, i) => (i ? acc + dist(pts[i - 1], p) : 0), 0)

/** Unisce i tratti in un'unica linea, girando quelli al contrario; salta i buchi col tratto più vicino. */
function chain(segments) {
  const left = segments.filter((s) => s.length > 1).map((s) => [...s])
  if (!left.length) return []
  const out = left.shift()
  while (left.length) {
    const end = out[out.length - 1]
    let best = -1
    let bestD = Infinity
    let rev = false
    left.forEach((s, i) => {
      const d0 = dist(end, s[0])
      const d1 = dist(end, s[s.length - 1])
      if (d0 < bestD) [bestD, best, rev] = [d0, i, false]
      if (d1 < bestD) [bestD, best, rev] = [d1, i, true]
    })
    const s = left.splice(best, 1)[0]
    if (rev) s.reverse()
    out.push(...s.slice(bestD < 1 ? 1 : 0))
  }
  return out
}

/**
 * Su OSM capita che due tratti consecutivi finiscano vicini senza condividere il nodo:
 * l'estremo isolato viene agganciato al nodo più vicino di un altro tratto (entro 8 m, o `snap` metri per la pista).
 */
function snapEnds(ways, nodes, maxD = 8) {
  const use = new Map()
  for (const w of ways) for (const n of w.nodes) use.set(n, (use.get(n) ?? 0) + 1)
  const out = ways.map((w) => ({ ...w, nodes: [...w.nodes] }))
  for (const w of out) {
    for (const idx of [0, w.nodes.length - 1]) {
      const id = w.nodes[idx]
      const p = nodes.get(id)
      if (!p || use.get(id) > 1) continue
      let best = null
      let bestD = maxD
      for (const o of out) {
        if (o === w) continue
        for (const n of o.nodes) {
          const q = nodes.get(n)
          if (!q) continue
          const d = dist(p, q)
          if (d < bestD) [best, bestD] = [n, d]
        }
      }
      if (best !== null) {
        w.nodes[idx] = best
        use.set(best, (use.get(best) ?? 0) + 1)
      }
    }
  }
  return out
}

/** Anello di tratti raceway con lunghezza più vicina al target (ricerca di cicli semplici, limitata). */
/** Direzione (radianti) dal punto a al punto b, in un piano locale. */
function heading(a, b) {
  return Math.atan2(b.lat - a.lat, (b.lon - a.lon) * Math.cos((a.lat * Math.PI) / 180))
}

/** Primo punto a più di `m` metri dall'estremo, per una direzione stabile anche con nodi fitti. */
function pointAway(pts, m) {
  for (let i = 1; i < pts.length; i++) if (dist(pts[0], pts[i]) >= m) return pts[i]
  return pts[pts.length - 1]
}

function cycleNear(rawWays, nodes, target, snap = 8, maxTurn = 180) {
  const ways = snapEnds(rawWays, nodes, snap)
  const use = new Map()
  for (const w of ways) for (const n of w.nodes) use.set(n, (use.get(n) ?? 0) + 1)
  const isVertex = (w, i) => i === 0 || i === w.nodes.length - 1 || use.get(w.nodes[i]) > 1
  const edges = []
  for (const w of ways) {
    let start = 0
    for (let i = 1; i < w.nodes.length; i++) {
      if (isVertex(w, i)) {
        const ids = w.nodes.slice(start, i + 1)
        const pts = ids.map((id) => nodes.get(id)).filter(Boolean)
        if (pts.length > 1 && ids[0] !== ids[ids.length - 1]) edges.push({ a: ids[0], b: ids[ids.length - 1], pts, len: polyLength(pts) })
        else if (pts.length > 1) edges.push({ a: ids[0], b: ids[0], pts, len: polyLength(pts), loop: true })
        start = i
      }
    }
  }
  const adj = new Map()
  edges.forEach((e, i) => {
    for (const v of [e.a, e.b]) {
      if (!adj.has(v)) adj.set(v, [])
      adj.get(v).push(i)
    }
  })
  let best = null
  const consider = (path, len) => {
    if (!best || Math.abs(len - target) < Math.abs(best.len - target)) best = { path: [...path], len }
  }
  edges.forEach((e, i) => e.loop && consider([i], e.len))
  let budget = 400000
  const vertices = [...adj.keys()]
  for (const startV of vertices) {
    const used = new Set()
    const visited = new Set([startV])
    const stack = []
    const dfs = (v, len) => {
      if (--budget < 0 || len > target * 1.2) return
      for (const ei of adj.get(v) ?? []) {
        if (used.has(ei)) continue
        const e = edges[ei]
        if (e.loop) continue
        const next = e.a === v ? e.b : e.a
        if (maxTurn < 180 && stack.length) {
          // Svolta all'incrocio: direzione d'arrivo del tratto precedente contro quella di partenza del nuovo.
          const prev = stack[stack.length - 1]
          const pe = edges[prev.ei]
          const inPts = pe.a === prev.from ? [...pe.pts].reverse() : pe.pts
          const outPts = e.a === v ? e.pts : [...e.pts].reverse()
          const hin = heading(pointAway(inPts, 25), inPts[0])
          const hout = heading(outPts[0], pointAway(outPts, 25))
          let turn = Math.abs(hout - hin)
          if (turn > Math.PI) turn = 2 * Math.PI - turn
          if ((turn * 180) / Math.PI > maxTurn) continue
        }
        const nl = len + e.len
        if (next === startV && stack.length >= 1) {
          stack.push({ ei, from: v })
          consider(stack, nl)
          stack.pop()
          continue
        }
        if (visited.has(next)) continue
        used.add(ei)
        visited.add(next)
        stack.push({ ei, from: v })
        dfs(next, nl)
        stack.pop()
        visited.delete(next)
        used.delete(ei)
      }
    }
    dfs(startV, 0)
    if (budget < 0) break
  }
  if (!best) return null
  const pts = []
  for (const step of best.path) {
    if (typeof step === 'number') return { pts: edges[step].pts, len: best.len }
    const e = edges[step.ei]
    const seg = e.a === step.from ? e.pts : [...e.pts].reverse()
    pts.push(...(pts.length ? seg.slice(1) : seg))
  }
  return { pts, len: best.len }
}

/* ---------- semplificazione e SVG ---------- */

function project(pts) {
  const lat0 = pts.reduce((a, p) => a + p.lat, 0) / pts.length
  const k = Math.cos((lat0 * Math.PI) / 180)
  return pts.map((p) => ({ x: p.lon * k, y: -p.lat }))
}

/** Douglas-Peucker; un anello chiuso (primo punto = ultimo) va diviso, altrimenti la corda è nulla. */
function simplify(pts, tol) {
  if (pts.length < 3) return pts
  const first = pts[0]
  const last = pts[pts.length - 1]
  if (Math.hypot(first.x - last.x, first.y - last.y) < 1e-6) {
    let far = 1
    pts.forEach((p, i) => {
      if (Math.hypot(p.x - first.x, p.y - first.y) > Math.hypot(pts[far].x - first.x, pts[far].y - first.y)) far = i
    })
    const a = simplifyOpen(pts.slice(0, far + 1), tol)
    const b = simplifyOpen(pts.slice(far), tol)
    return [...a, ...b.slice(1, -1)]
  }
  return simplifyOpen(pts, tol)
}

function simplifyOpen(pts, tol) {
  if (pts.length < 3) return pts
  const keep = new Uint8Array(pts.length)
  keep[0] = keep[pts.length - 1] = 1
  const stack = [[0, pts.length - 1]]
  while (stack.length) {
    const [s, e] = stack.pop()
    let maxD = 0
    let idx = -1
    const a = pts[s]
    const b = pts[e]
    const dx = b.x - a.x
    const dy = b.y - a.y
    const L = Math.hypot(dx, dy) || 1
    for (let i = s + 1; i < e; i++) {
      const d = Math.abs(dy * pts[i].x - dx * pts[i].y + b.x * a.y - b.y * a.x) / L
      if (d > maxD) [maxD, idx] = [d, i]
    }
    if (maxD > tol && idx > 0) {
      keep[idx] = 1
      stack.push([s, idx], [idx, e])
    }
  }
  return pts.filter((_, i) => keep[i])
}

/** Path SVG in un riquadro con lato lungo 1000, più viewBox. */
function toSvg(geo) {
  const p = project(geo)
  const xs = p.map((q) => q.x)
  const ys = p.map((q) => q.y)
  const minX = Math.min(...xs)
  const minY = Math.min(...ys)
  const span = Math.max(Math.max(...xs) - minX, Math.max(...ys) - minY)
  const scaled = p.map((q) => ({ x: ((q.x - minX) / span) * 1000, y: ((q.y - minY) / span) * 1000 }))
  const s = simplify(scaled, 1.2)
  const w = Math.max(...s.map((q) => q.x))
  const h = Math.max(...s.map((q) => q.y))
  const d = s.map((q, i) => `${i ? 'L' : 'M'}${q.x.toFixed(1)} ${q.y.toFixed(1)}`).join('') + 'Z'
  return { d, viewBox: `0 0 ${Math.ceil(w)} ${Math.ceil(h)}`, points: s.length }
}

/* ---------- per circuito ---------- */

async function fetchVenue(v) {
  const area = await loadArea(v)
  const layouts = []
  const geometry = (way) => way.nodes.map((id) => area.nodes.get(id)).filter(Boolean)

  for (const [id, rel] of area.relations) {
    if (rel.tags.route !== 'raceway' && !(v.rels ?? []).includes(id)) continue
    const segs = rel.members
      .filter((m) => m.type === 'way' && !/pit/i.test(m.role ?? '') && area.ways.has(m.ref))
      .map((m) => geometry(area.ways.get(m.ref)))
    const pts = chain(segs)
    if (pts.length < 10) continue
    const len = polyLength(pts) + dist(pts[pts.length - 1], pts[0])
    const gap = dist(pts[pts.length - 1], pts[0])
    if (len < 1500 || gap > 400) continue
    layouts.push({ source: 'relation', name: rel.tags.name ?? '', length: Math.round(len), pts })
  }

  // Ripiego: anelli di tratti raceway per i target non coperti da una relazione vicina (±4%).
  const missing = v.targets.filter((t) => !layouts.some((l) => Math.abs(l.length - t) / t < 0.04))
  if (missing.length) {
    const ways = [...area.ways.values()].filter(
      (w) =>
        w.tags.highway === 'raceway' &&
        w.tags.area !== 'yes' &&
        !/karting|drag|motocross|dirt/i.test(w.tags.sport ?? '') &&
        !/unpaved|dirt|gravel|grass/i.test(w.tags.surface ?? '') &&
        !(v.exclude && v.exclude.test(w.tags.name ?? '')) &&
        // "Pit Straight" è il rettilineo di gara (Silverstone): resta.
        !/\bpit(?!\s*straight)|pitlane|paddock|^stands?$|boxengasse/i.test(`${w.tags.name ?? ''} ${w.tags.raceway ?? ''} ${w.tags.service ?? ''}`)
    )
    for (const t of missing) {
      const c = cycleNear(ways, area.nodes, t, v.snap, v.maxTurn)
      if (c && Math.abs(c.len - t) / t < 0.12) layouts.push({ source: 'cycle', name: `anello ~${t} m`, length: Math.round(c.len), pts: c.pts })
    }
  }

  // Una sola variante per lunghezza simile (le relazioni duplicate capitano).
  const unique = []
  for (const l of layouts.sort((a, b) => (a.source === 'relation' ? -1 : 1) - (b.source === 'relation' ? -1 : 1))) {
    if (!unique.some((u) => Math.abs(u.length - l.length) < 25)) unique.push(l)
  }
  return unique.map((l) => ({ name: l.name, source: l.source, length: l.length, ...toSvg(l.pts) }))
}

const only = process.argv.slice(2)
const existing = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : { venues: [] }
const result = { attribution: '© OpenStreetMap contributors (ODbL)', generated: new Date().toISOString().slice(0, 10), venues: [] }

for (const v of VENUES) {
  if (only.length && !only.includes(v.id)) {
    const old = existing.venues.find((x) => x.id === v.id)
    if (old) result.venues.push(old)
    continue
  }
  process.stdout.write(`${v.id}: `)
  try {
    const layouts = await fetchVenue(v)
    console.log(layouts.map((l) => `${l.source} "${l.name}" ${l.length} m (${l.points} punti)`).join(' | ') || 'nessuna mappa')
    result.venues.push({ id: v.id, name: v.name, keys: v.keys, layouts })
  } catch (err) {
    console.log(`errore: ${err.message}`)
    const old = existing.venues.find((x) => x.id === v.id)
    if (old) result.venues.push(old)
  }
  writeFileSync(OUT, JSON.stringify(result))
  await sleep(4000)
}

writeFileSync(OUT, JSON.stringify(result))
console.log(`\nScritto ${OUT}`)
