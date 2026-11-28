// #381 (Round 148): Toronto's 158 neighbourhoods (City of Toronto open data, Open Government
// Licence – Toronto), for the passport: which ones you've eaten in, worked out on the phone.
export type Ring = [number, number][] // [lng, lat]
export type Hood = { name: string; code: string; polys: Ring[][] } // polygons → rings (first = outer)

export const HOODS_TOTAL = 158
export const HOODS_CREDIT = 'Neighbourhoods: City of Toronto. Contains information licensed under the Open Government Licence – Toronto.'

/** Drop points closer than `min` degrees to the last kept one (keeps the shape, cuts the size). */
export function thin(ring: Ring, min = 0.0004): Ring {
  const out: Ring = []
  for (const [x, y] of ring) {
    const last = out[out.length - 1]
    if (!last || Math.hypot(x - last[0], y - last[1]) >= min) out.push([Math.round(x * 1e4) / 1e4, Math.round(y * 1e4) / 1e4])
  }
  if (out.length > 2) {
    const [fx, fy] = out[0]
    const [lx, ly] = out[out.length - 1]
    if (fx !== lx || fy !== ly) out.push([fx, fy])
  }
  return out.length >= 4 ? out : ring.map(([x, y]) => [Math.round(x * 1e4) / 1e4, Math.round(y * 1e4) / 1e4])
}

/** The City's GeoJSON (Polygon or MultiPolygon features) → small hoods. Names like "Annex (95)" lose the number. */
export function hoodsFromGeoJson(fc: any): Hood[] {
  return (fc?.features ?? [])
    .map((f: any) => {
      const props = f?.properties ?? {}
      const raw = String(props.AREA_NAME ?? props.area_name ?? props.NAME ?? '').trim()
      const code = String(props.AREA_SHORT_CODE ?? props.area_short_code ?? props.AREA_LONG_CODE ?? '').trim()
      const g = f?.geometry
      const polys: number[][][][] = g?.type === 'Polygon' ? [g.coordinates] : g?.type === 'MultiPolygon' ? g.coordinates : []
      return {
        name: raw.replace(/\s*\(\d+\)\s*$/, ''),
        code,
        polys: polys.map((poly) => poly.map((ring) => thin(ring as Ring))),
      }
    })
    .filter((h: Hood) => h.name && h.polys.length)
    .sort((a: Hood, b: Hood) => a.name.localeCompare(b.name))
}

/** Ray casting. */
export function inRing([x, y]: [number, number], ring: Ring) {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]
    const [xj, yj] = ring[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

export function inHood(point: [number, number], hood: Hood) {
  return hood.polys.some(([outer, ...holes]) => inRing(point, outer) && !holes.some((h) => inRing(point, h)))
}

/** Which neighbourhood each point is in (by id), or nothing. */
export function hoodsFor(points: { id: string; lat: number; lng: number }[], hoods: Hood[]) {
  const out: Record<string, string> = {}
  for (const p of points) {
    const hit = hoods.find((h) => inHood([p.lng, p.lat], h))
    if (hit) out[p.id] = hit.name
  }
  return out
}

/** SVG paths for every hood in a w×h box (longitude squeezed by latitude so the city keeps its shape). */
export function hoodPaths(hoods: Hood[], w = 360) {
  const pts = hoods.flatMap((h) => h.polys.flatMap((p) => p[0]))
  if (!pts.length) return { paths: [] as { name: string; d: string }[], w, h: 0 }
  const k = Math.cos((43.7 * Math.PI) / 180)
  const xs = pts.map(([x]) => x * k)
  const ys = pts.map(([, y]) => -y)
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  const scale = w / (x1 - x0)
  const h = Math.round((y1 - y0) * scale)
  const paths = hoods.map((hood) => ({
    name: hood.name,
    d: hood.polys
      .map((poly) =>
        poly.map((ring) => ring.map(([x, y], i) => `${i ? 'L' : 'M'}${((x * k - x0) * scale).toFixed(1)} ${((-y - y0) * scale).toFixed(1)}`).join('') + 'Z').join(''),
      )
      .join(''),
  }))
  return { paths, w, h }
}
