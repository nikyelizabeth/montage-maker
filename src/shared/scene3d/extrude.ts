/**
 * Shape / text-outline extrusion to a `Mesh` (pure, deterministic). A shape is a set of closed contours in the XY plane
 * (metres). Even-odd nesting decides outer rings and holes, so glyph outlines ("O", "B") work. No bevel (declared).
 * Front cap at z = +depth/2, back cap at z = -depth/2, flat-shaded sides, all faces wound counter-clockwise from outside.
 */
import { Scene3DError } from './eval'
import type { Mesh } from './types'

const sceneErr = (m: string): Scene3DError => new Scene3DError([m])

export const EXTRUDE_LIMITS = { maxContours: 512, maxPoints: 4096, maxDepth: 1000, curveSegments: 12 } as const

export type Pt = [number, number]
export type PathCmd =
  | { c: 'M' | 'L'; p: Pt }
  | { c: 'Q'; p1: Pt; p: Pt }
  | { c: 'C'; p1: Pt; p2: Pt; p: Pt }
  | { c: 'Z' }

/** Flatten a path (moveTo/lineTo/quad/cubic/close) into closed contours with a fixed segment count per curve. */
export function flattenPath(cmds: PathCmd[], segments: number = EXTRUDE_LIMITS.curveSegments): Pt[][] {
  const out: Pt[][] = []
  let cur: Pt[] = []
  let last: Pt = [0, 0]
  const flush = (): void => {
    if (cur.length >= 3) out.push(cur)
    cur = []
  }
  for (const k of cmds) {
    if (k.c === 'M') {
      flush()
      cur = [k.p]
      last = k.p
    } else if (k.c === 'L') {
      cur.push(k.p)
      last = k.p
    } else if (k.c === 'Q') {
      for (let i = 1; i <= segments; i++) {
        const t = i / segments
        const u = 1 - t
        cur.push([u * u * last[0] + 2 * u * t * k.p1[0] + t * t * k.p[0], u * u * last[1] + 2 * u * t * k.p1[1] + t * t * k.p[1]])
      }
      last = k.p
    } else if (k.c === 'C') {
      for (let i = 1; i <= segments; i++) {
        const t = i / segments
        const u = 1 - t
        cur.push([
          u * u * u * last[0] + 3 * u * u * t * k.p1[0] + 3 * u * t * t * k.p2[0] + t * t * t * k.p[0],
          u * u * u * last[1] + 3 * u * u * t * k.p1[1] + 3 * u * t * t * k.p2[1] + t * t * t * k.p[1]
        ])
      }
      last = k.p
    } else flush()
  }
  flush()
  return out
}

export const rectContour = (w: number, h: number): Pt[] => [
  [-w / 2, -h / 2],
  [w / 2, -h / 2],
  [w / 2, h / 2],
  [-w / 2, h / 2]
]

export function ellipseContour(rx: number, ry: number, segments = 48): Pt[] {
  const o: Pt[] = []
  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * Math.PI * 2
    o.push([Math.cos(a) * rx, Math.sin(a) * ry])
  }
  return o
}

const area = (c: Pt[]): number => {
  let s = 0
  for (let i = 0; i < c.length; i++) {
    const a = c[i]
    const b = c[(i + 1) % c.length]
    s += a[0] * b[1] - b[0] * a[1]
  }
  return s / 2
}

function inside(p: Pt, poly: Pt[]): boolean {
  let r = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i]
    const b = poly[j]
    if (a[1] > p[1] !== b[1] > p[1] && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) r = !r
  }
  return r
}

const cross2 = (o: Pt, a: Pt, b: Pt): number => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])

function segsCross(a: Pt, b: Pt, c: Pt, d: Pt): boolean {
  const d1 = cross2(a, b, c)
  const d2 = cross2(a, b, d)
  const d3 = cross2(c, d, a)
  const d4 = cross2(c, d, b)
  return d1 * d2 < 0 && d3 * d4 < 0
}

/** Triangulate one outer ring (CCW) with holes (CW) by hole bridging + ear clipping. Returns indices into `pts`. */
function triangulate(outer: Pt[], holes: Pt[][]): { pts: Pt[]; tris: number[] } {
  const pts: Pt[] = [...outer]
  let ring: number[] = outer.map((_, i) => i)
  const allEdges = (): [Pt, Pt][] => {
    const e: [Pt, Pt][] = []
    for (let i = 0; i < ring.length; i++) e.push([pts[ring[i]], pts[ring[(i + 1) % ring.length]]])
    return e
  }
  const ordered = holes.map((h) => ({ h, mx: Math.max(...h.map((p) => p[0])) })).sort((a, b) => b.mx - a.mx)
  for (const { h } of ordered) {
    const base = pts.length
    h.forEach((p) => pts.push(p))
    let mi = 0
    for (let i = 1; i < h.length; i++) if (h[i][0] > h[mi][0]) mi = i
    const M = h[mi]
    // Candidate bridge targets on the current ring, nearest first; take the first whose segment crosses no edge.
    const cands = ring.map((ri, pos) => ({ ri, pos, d: (pts[ri][0] - M[0]) ** 2 + (pts[ri][1] - M[1]) ** 2 })).sort((a, b) => a.d - b.d)
    const hEdges: [Pt, Pt][] = h.map((p, i) => [p, h[(i + 1) % h.length]])
    let pick = -1
    for (const c of cands) {
      const V = pts[c.ri]
      const bad = [...allEdges(), ...hEdges, ...ordered.filter((o) => o.h !== h).flatMap((o) => o.h.map((p, i) => [p, o.h[(i + 1) % o.h.length]] as [Pt, Pt]))].some(([a, b]) => segsCross(M, V, a, b))
      if (!bad) {
        pick = c.pos
        break
      }
    }
    if (pick < 0) throw sceneErr('A hole cannot be connected to its outline (self-intersecting shape?)')
    const hi: number[] = []
    for (let k = 0; k <= h.length; k++) hi.push(base + ((mi + k) % h.length))
    // outer..V, then hole starting at M around back to M, then V again, then the rest.
    ring = [...ring.slice(0, pick + 1), ...hi, ring[pick], ...ring.slice(pick + 1)]
  }
  const tris: number[] = []
  const idx = [...ring]
  let guard = idx.length * idx.length + 8
  while (idx.length > 3 && guard-- > 0) {
    let clipped = false
    for (let i = 0; i < idx.length; i++) {
      const ia = idx[(i + idx.length - 1) % idx.length]
      const ib = idx[i]
      const ic = idx[(i + 1) % idx.length]
      const a = pts[ia]
      const b = pts[ib]
      const c = pts[ic]
      if (cross2(a, b, c) <= 1e-14) continue
      let ok = true
      for (const j of idx) {
        if (j === ia || j === ib || j === ic) continue
        const p = pts[j]
        if ((p[0] === a[0] && p[1] === a[1]) || (p[0] === b[0] && p[1] === b[1]) || (p[0] === c[0] && p[1] === c[1])) continue
        if (cross2(a, b, p) >= 0 && cross2(b, c, p) >= 0 && cross2(c, a, p) >= 0) {
          ok = false
          break
        }
      }
      if (!ok) continue
      tris.push(ia, ib, ic)
      idx.splice(i, 1)
      clipped = true
      break
    }
    if (!clipped) throw sceneErr('Shape cannot be triangulated (self-intersecting or degenerate outline)')
  }
  if (idx.length === 3 && cross2(pts[idx[0]], pts[idx[1]], pts[idx[2]]) > 1e-14) tris.push(idx[0], idx[1], idx[2])
  return { pts, tris }
}

/** Extrude closed contours (any winding; nesting decides outer/hole) to a mesh `depth` metres thick, centred on z = 0. */
export function extrudeContours(contours: Pt[][], depth: number): Mesh {
  if (!Number.isFinite(depth) || depth <= 0 || depth > EXTRUDE_LIMITS.maxDepth) throw sceneErr('Extrusion depth must be between 0 and ' + EXTRUDE_LIMITS.maxDepth)
  if (contours.length === 0 || contours.length > EXTRUDE_LIMITS.maxContours) throw sceneErr('Extrusion needs 1..' + EXTRUDE_LIMITS.maxContours + ' contours')
  let total = 0
  for (const c of contours) {
    total += c.length
    if (c.length < 3) throw sceneErr('A contour needs at least 3 points')
    for (const p of c) if (!Number.isFinite(p[0]) || !Number.isFinite(p[1])) throw sceneErr('Contour contains NaN/Infinity')
  }
  if (total > EXTRUDE_LIMITS.maxPoints) throw sceneErr('Shape has more than ' + EXTRUDE_LIMITS.maxPoints + ' outline points')
  // Nesting depth by even-odd parity of containment.
  const nest = contours.map((c, i) => contours.reduce((n, o, j) => (j !== i && inside(c[0], o) ? n + 1 : n), 0))
  const rings = contours.map((c, i) => {
    const isHole = nest[i] % 2 === 1
    const ccw = area(c) > 0
    return { pts: isHole === ccw ? [...c].reverse() : c, isHole, i }
  })
  const positions: number[] = []
  const normals: number[] = []
  const indices: number[] = []
  const hz = depth / 2
  const pushV = (x: number, y: number, z: number, nx: number, ny: number, nz: number): number => {
    positions.push(x, y, z)
    normals.push(nx, ny, nz)
    return positions.length / 3 - 1
  }
  const outers = rings.filter((r) => !r.isHole)
  for (const o of outers) {
    const myHoles = rings.filter((r) => r.isHole && nest[r.i] === nest[o.i] + 1 && inside(r.pts[0], o.pts)).map((r) => r.pts)
    const { pts, tris } = triangulate(o.pts, myHoles)
    const front = pts.map((p) => pushV(p[0], p[1], hz, 0, 0, 1))
    const back = pts.map((p) => pushV(p[0], p[1], -hz, 0, 0, -1))
    for (let t = 0; t < tris.length; t += 3) {
      indices.push(front[tris[t]], front[tris[t + 1]], front[tris[t + 2]])
      indices.push(back[tris[t]], back[tris[t + 2]], back[tris[t + 1]])
    }
    for (const ring of [o.pts, ...myHoles]) {
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i]
        const b = ring[(i + 1) % ring.length]
        const dx = b[0] - a[0]
        const dy = b[1] - a[1]
        const l = Math.hypot(dx, dy)
        if (l === 0) continue
        const nx = dy / l
        const ny = -dx / l
        const af = pushV(a[0], a[1], hz, nx, ny, 0)
        const ab = pushV(a[0], a[1], -hz, nx, ny, 0)
        const bf = pushV(b[0], b[1], hz, nx, ny, 0)
        const bb = pushV(b[0], b[1], -hz, nx, ny, 0)
        indices.push(af, ab, bb, af, bb, bf)
      }
    }
  }
  return { positions, normals, indices }
}
