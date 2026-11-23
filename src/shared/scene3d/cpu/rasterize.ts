/**
 * Pure-TypeScript CPU reference rasteriser for the 3D pass: parity oracle for the WebGL2 path and the fallback
 * when WebGL2 is missing. Deterministic: fixed loop order (layers in scene order, triangles in index order, pixels
 * row-major, lights in scene order), plain IEEE doubles, no Math.random, no time, no host-dependent APIs.
 *
 * Pipeline: world-space triangles -> near-plane clip -> perspective-correct scanline (top-left rule) with a depth
 * buffer -> PBR (GGX / Smith / Schlick) shading with optional shadow rays -> alpha-blend pass (sorted far to near) ->
 * thin-lens depth-of-field gather -> linear to sRGB RGBA8 (straight alpha).
 */
import { SCENE3D_LIMITS as L } from '../limits'
import { dot, invert, normalize, sub, cross, len } from '../math'
import { Scene3DError } from '../eval'
import { DEFAULT_MATERIAL, type EvaluatedScene, type Material, type RenderOptions, type Texture, type Vec3 } from '../types'
import { validateRenderOptions } from '../validate'

export interface CpuRender {
  width: number
  height: number
  /** RGBA8, straight (non-premultiplied) alpha, sRGB-encoded colour. */
  data: Uint8ClampedArray
  /** Visible notices (unsupported material features etc.). */
  notes: string[]
}

interface WorldTri {
  p: number[] // 9
  n: number[] | null // 9 world normals
  uv: number[] | null // 6
  mat: Material
  faceN: Vec3
}

const SRGB_TO_LINEAR = (() => {
  const t = new Float64Array(256)
  for (let i = 0; i < 256; i++) {
    const c = i / 255
    t[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
  }
  return t
})()
const toSrgb = (c: number): number => {
  const x = c < 0 ? 0 : c > 1 ? 1 : c
  return x <= 0.0031308 ? x * 12.92 : 1.055 * Math.pow(x, 1 / 2.4) - 0.055
}

function sampleTex(t: Texture, u: number, v: number): [number, number, number, number] {
  const fu = u - Math.floor(u)
  const fv = v - Math.floor(v)
  const x = Math.min(t.width - 1, Math.floor(fu * t.width))
  const y = Math.min(t.height - 1, Math.floor(fv * t.height))
  const i = (y * t.width + x) * 4
  return [SRGB_TO_LINEAR[t.data[i]], SRGB_TO_LINEAR[t.data[i + 1]], SRGB_TO_LINEAR[t.data[i + 2]], t.data[i + 3] / 255]
}

/** Linear (non-colour) data sample, 0..1 per channel (normal / occlusion maps). */
function sampleTexLinear(t: Texture, u: number, v: number): [number, number, number] {
  const fu = u - Math.floor(u)
  const fv = v - Math.floor(v)
  const x = Math.min(t.width - 1, Math.floor(fu * t.width))
  const y = Math.min(t.height - 1, Math.floor(fv * t.height))
  const i = (y * t.width + x) * 4
  return [t.data[i] / 255, t.data[i + 1] / 255, t.data[i + 2] / 255]
}

/**
 * Normal from a tangent-space map. Tangent = dP/du, bitangent = -dP/dv (v runs down the image, +Y in the map is up),
 * both made orthogonal to the surface normal. A triangle with degenerate UVs keeps the surface normal.
 */
function perturbNormal(tri: WorldTri, N: Vec3, uv: [number, number], tex: Texture, scale: number): Vec3 {
  if (!tri.uv) return N
  const p = tri.p
  const e1: Vec3 = [p[3] - p[0], p[4] - p[1], p[5] - p[2]]
  const e2: Vec3 = [p[6] - p[0], p[7] - p[1], p[8] - p[2]]
  const du1 = tri.uv[2] - tri.uv[0], dv1 = tri.uv[3] - tri.uv[1]
  const du2 = tri.uv[4] - tri.uv[0], dv2 = tri.uv[5] - tri.uv[1]
  const r = du1 * dv2 - du2 * dv1
  if (Math.abs(r) < 1e-12) return N
  const T0: Vec3 = [(e1[0] * dv2 - e2[0] * dv1) / r, (e1[1] * dv2 - e2[1] * dv1) / r, (e1[2] * dv2 - e2[2] * dv1) / r]
  const dPdv: Vec3 = [(e2[0] * du1 - e1[0] * du2) / r, (e2[1] * du1 - e1[1] * du2) / r, (e2[2] * du1 - e1[2] * du2) / r]
  const d = dot(N, T0)
  const T = normalize([T0[0] - N[0] * d, T0[1] - N[1] * d, T0[2] - N[2] * d])
  if (len(T) < 1e-9) return N
  let B = cross(N, T)
  if (dot(B, dPdv) > 0) B = [-B[0], -B[1], -B[2]] // keep B along -dP/dv
  const s = sampleTexLinear(tex, uv[0], uv[1])
  const nx = (s[0] * 2 - 1) * scale, ny = (s[1] * 2 - 1) * scale, nz = s[2] * 2 - 1
  return normalize([T[0] * nx + B[0] * ny + N[0] * nz, T[1] * nx + B[1] * ny + N[1] * nz, T[2] * nx + B[2] * ny + N[2] * nz])
}

/** Moller-Trumbore, any hit in (eps, maxT). */
function occluded(tris: WorldTri[], o: Vec3, d: Vec3, maxT: number): boolean {
  for (let k = 0; k < tris.length; k++) {
    const p = tris[k].p
    const e1x = p[3] - p[0], e1y = p[4] - p[1], e1z = p[5] - p[2]
    const e2x = p[6] - p[0], e2y = p[7] - p[1], e2z = p[8] - p[2]
    const px = d[1] * e2z - d[2] * e2y, py = d[2] * e2x - d[0] * e2z, pz = d[0] * e2y - d[1] * e2x
    const det = e1x * px + e1y * py + e1z * pz
    if (Math.abs(det) < 1e-12) continue
    const inv = 1 / det
    const tx = o[0] - p[0], ty = o[1] - p[1], tz = o[2] - p[2]
    const u = (tx * px + ty * py + tz * pz) * inv
    if (u < 0 || u > 1) continue
    const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x
    const v = (d[0] * qx + d[1] * qy + d[2] * qz) * inv
    if (v < 0 || u + v > 1) continue
    const t = (e2x * qx + e2y * qy + e2z * qz) * inv
    if (t > 1e-6 && t < maxT) return true
  }
  return false
}

const ATTR = 11 // vx vy vz wx wy wz nx ny nz u v

function clipNear(poly: number[][], nearZ: number): number[][] {
  // keep vz <= nearZ  (nearZ = -near, camera looks down -Z)
  const out: number[][] = []
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]
    const b = poly[(i + 1) % poly.length]
    const ain = a[2] <= nearZ
    const bin = b[2] <= nearZ
    if (ain) out.push(a)
    if (ain !== bin) {
      const t = (nearZ - a[2]) / (b[2] - a[2])
      const c = new Array<number>(ATTR)
      for (let k = 0; k < ATTR; k++) c[k] = a[k] + (b[k] - a[k]) * t
      out.push(c)
    }
  }
  return out
}

/** Gather world-space triangles of every visible layer; notes collects unsupported-material notices. */
function gatherWorldTris(ev: EvaluatedScene, notes: string[]): WorldTri[] {
  const tris: WorldTri[] = []
  for (const el of ev.layers) {
    const meshId = el.layer.meshId
    if (!el.visible || !meshId) continue
    const mesh = ev.meshes[meshId]
    const mat = el.layer.material ?? DEFAULT_MATERIAL
    for (const u of mat.unsupported ?? []) if (!notes.includes(`unsupported: ${u}`)) notes.push(`unsupported: ${u}`)
    const w = el.world
    const inv = invert(w)
    const nm = (n: Vec3): Vec3 => (inv ? normalize([inv[0] * n[0] + inv[1] * n[1] + inv[2] * n[2], inv[4] * n[0] + inv[5] * n[1] + inv[6] * n[2], inv[8] * n[0] + inv[9] * n[1] + inv[10] * n[2]]) : normalize(n))
    const det = dot(cross([w[0], w[1], w[2]], [w[4], w[5], w[6]]), [w[8], w[9], w[10]])
    const mirrored = det < 0
    const nv = mesh.positions.length / 3
    const nt = mesh.indices ? mesh.indices.length / 3 : nv / 3
    const wp: Vec3[] = new Array(nv)
    for (let i = 0; i < nv; i++) {
      const x = mesh.positions[i * 3], y = mesh.positions[i * 3 + 1], z = mesh.positions[i * 3 + 2]
      wp[i] = [w[0] * x + w[4] * y + w[8] * z + w[12], w[1] * x + w[5] * y + w[9] * z + w[13], w[2] * x + w[6] * y + w[10] * z + w[14]]
    }
    const wn: Vec3[] | null = mesh.normals ? new Array(nv) : null
    if (wn && mesh.normals) for (let i = 0; i < nv; i++) wn[i] = nm([mesh.normals[i * 3], mesh.normals[i * 3 + 1], mesh.normals[i * 3 + 2]])
    for (let t = 0; t < nt; t++) {
      let i0 = mesh.indices ? mesh.indices[t * 3] : t * 3
      let i1 = mesh.indices ? mesh.indices[t * 3 + 1] : t * 3 + 1
      const i2 = mesh.indices ? mesh.indices[t * 3 + 2] : t * 3 + 2
      if (mirrored) [i0, i1] = [i1, i0]
      const a = wp[i0], b = wp[i1], c = wp[i2]
      const fn = normalize(cross(sub(b, a), sub(c, a)))
      tris.push({
        p: [...a, ...b, ...c],
        n: wn ? [...wn[i0], ...wn[i1], ...wn[i2]] : null,
        uv: mesh.uvs ? [mesh.uvs[i0 * 2], mesh.uvs[i0 * 2 + 1], mesh.uvs[i1 * 2], mesh.uvs[i1 * 2 + 1], mesh.uvs[i2 * 2], mesh.uvs[i2 * 2 + 1]] : null,
        mat,
        faceN: fn
      })
    }
  }
  return tris
}

export function renderCpu(ev: EvaluatedScene, opts: RenderOptions): CpuRender {
  const ro = validateRenderOptions(opts)
  if (!ro.ok) throw new Scene3DError(ro.errors)
  const W = opts.width
  const H = opts.height
  const notes: string[] = []
  const view = ev.view

  // ---- gather world-space triangles
  const tris = gatherWorldTris(ev, notes)

  const anyShadow = ev.lights.some((l) => l.light.castShadow && l.light.kind !== 'ambient')
  if (anyShadow && tris.length > L.maxShadowTriangles) {
    throw new Scene3DError([`shadows need at most ${L.maxShadowTriangles} triangles (scene has ${tris.length}); turn shadows off or simplify the scene`])
  }

  // ---- buffers (premultiplied linear colour)
  const bg = opts.background ?? [0, 0, 0, 0]
  const col = new Float64Array(W * H * 4)
  const depth = new Float64Array(W * H).fill(Infinity)
  for (let i = 0; i < W * H; i++) {
    col[i * 4] = bg[0] * bg[3]
    col[i * 4 + 1] = bg[1] * bg[3]
    col[i * 4 + 2] = bg[2] * bg[3]
    col[i * 4 + 3] = bg[3]
  }

  const f = 1 / Math.tan(ev.fovYRad / 2)
  const aspect = W / H
  const shadowTris = anyShadow ? tris : []

  const shade = (tri: WorldTri, P: Vec3, Nin: Vec3, uv: [number, number] | null, front: boolean): [number, number, number, number] => {
    const m = tri.mat
    let N = Nin
    if (!front) N = [-N[0], -N[1], -N[2]]
    const Ng = N // geometric normal: shadow-ray offset stays on the real surface
    if (m.normalTexture && uv) N = perturbNormal(tri, N, uv, m.normalTexture, m.normalScale ?? 1)
    let base: [number, number, number, number] = [m.baseColor[0], m.baseColor[1], m.baseColor[2], m.baseColor[3]]
    if (m.baseColorTexture && uv) {
      const s = sampleTex(m.baseColorTexture, uv[0], uv[1])
      base = [base[0] * s[0], base[1] * s[1], base[2] * s[2], base[3] * s[3]]
    }
    const V = normalize(sub(ev.cameraPosition, P))
    const metallic = Math.min(1, Math.max(0, m.metallic))
    const rough = Math.min(1, Math.max(0.045, m.roughness))
    const a = rough * rough
    const a2 = a * a
    const k = ((rough + 1) * (rough + 1)) / 8
    const F0: Vec3 = [0.04 * (1 - metallic) + base[0] * metallic, 0.04 * (1 - metallic) + base[1] * metallic, 0.04 * (1 - metallic) + base[2] * metallic]
    const NdotV = Math.max(dot(N, V), 1e-4)
    let r = m.emissive[0], g = m.emissive[1], b = m.emissive[2]
    if (m.emissiveTexture && uv) {
      const e = sampleTex(m.emissiveTexture, uv[0], uv[1])
      r *= e[0]
      g *= e[1]
      b *= e[2]
    }
    const aoTex = m.occlusionTexture && uv ? sampleTexLinear(m.occlusionTexture, uv[0], uv[1])[0] : 1
    for (const el of ev.lights) {
      const li = el.light
      const lc = li.color
      if (li.kind === 'ambient') {
        const s = el.intensity * Math.min(1, Math.max(0, m.occlusion)) * aoTex * (1 - metallic)
        r += base[0] * lc[0] * s
        g += base[1] * lc[1] * s
        b += base[2] * lc[2] * s
        continue
      }
      let Lv: Vec3
      let rad = el.intensity
      let maxT = Infinity
      if (li.kind === 'parallel') {
        Lv = [-el.direction[0], -el.direction[1], -el.direction[2]]
      } else {
        const lv = sub(el.position, P)
        const d = len(lv)
        if (d < 1e-9) continue
        Lv = [lv[0] / d, lv[1] / d, lv[2] / d]
        maxT = d
        rad *= 1 / Math.max(d * d, 1e-4)
        if (li.range > 0) {
          const q = Math.min(1, d / li.range)
          const wnd = Math.max(0, 1 - q * q * q * q)
          rad *= wnd * wnd
        }
        if (li.kind === 'spot') {
          const half = (li.spotAngleDeg * Math.PI) / 360
          const cosOuter = Math.cos(half)
          const cosInner = Math.cos(half * (1 - Math.min(1, Math.max(0, li.spotBlend))))
          const cd = dot(el.direction, [-Lv[0], -Lv[1], -Lv[2]])
          const t = Math.min(1, Math.max(0, (cd - cosOuter) / Math.max(cosInner - cosOuter, 1e-4)))
          rad *= t * t * (3 - 2 * t)
        }
      }
      const NdotL = dot(N, Lv)
      if (NdotL <= 0 || rad <= 0) continue
      if (li.castShadow && shadowTris.length) {
        const o: Vec3 = [P[0] + Ng[0] * 1e-3, P[1] + Ng[1] * 1e-3, P[2] + Ng[2] * 1e-3]
        if (occluded(shadowTris, o, Lv, maxT - 2e-3)) continue
      }
      const Hh = normalize([Lv[0] + V[0], Lv[1] + V[1], Lv[2] + V[2]])
      const NdotH = Math.max(dot(N, Hh), 0)
      const VdotH = Math.max(dot(V, Hh), 0)
      const dd = NdotH * NdotH * (a2 - 1) + 1
      const D = a2 / (Math.PI * dd * dd)
      const G = (NdotL / (NdotL * (1 - k) + k)) * (NdotV / (NdotV * (1 - k) + k))
      const fr = Math.pow(1 - VdotH, 5)
      const sp = (D * G) / (4 * NdotV * NdotL)
      const e0 = F0[0] + (1 - F0[0]) * fr, e1 = F0[1] + (1 - F0[1]) * fr, e2 = F0[2] + (1 - F0[2]) * fr
      const kd = 1 - metallic
      r += ((1 - e0) * kd * base[0] / Math.PI + e0 * sp) * lc[0] * rad * NdotL
      g += ((1 - e1) * kd * base[1] / Math.PI + e1 * sp) * lc[1] * rad * NdotL
      b += ((1 - e2) * kd * base[2] / Math.PI + e2 * sp) * lc[2] * rad * NdotL
    }
    return [r, g, b, base[3]]
  }

  // ---- rasterise one triangle; cb receives (pixelIndex, depth, attrs[11], front)
  const nearZ = -ev.near
  const raster = (tri: WorldTri, cb: (pi: number, z: number, at: Float64Array, front: boolean) => void): void => {
    const verts: number[][] = []
    for (let i = 0; i < 3; i++) {
      const x = tri.p[i * 3], y = tri.p[i * 3 + 1], z = tri.p[i * 3 + 2]
      const n = tri.n ? [tri.n[i * 3], tri.n[i * 3 + 1], tri.n[i * 3 + 2]] : [tri.faceN[0], tri.faceN[1], tri.faceN[2]]
      verts.push([
        view[0] * x + view[4] * y + view[8] * z + view[12],
        view[1] * x + view[5] * y + view[9] * z + view[13],
        view[2] * x + view[6] * y + view[10] * z + view[14],
        x, y, z, n[0], n[1], n[2],
        tri.uv ? tri.uv[i * 2] : 0,
        tri.uv ? tri.uv[i * 2 + 1] : 0
      ])
    }
    const poly = clipNear(verts, nearZ)
    for (let fi = 1; fi + 1 < poly.length; fi++) {
      const t3 = [poly[0], poly[fi], poly[fi + 1]]
      const sx: number[] = [], sy: number[] = [], iw: number[] = []
      for (const v of t3) {
        const w = -v[2]
        sx.push(((v[0] * f) / aspect / w * 0.5 + 0.5) * W)
        sy.push((0.5 - (v[1] * f) / w * 0.5) * H)
        iw.push(1 / w)
      }
      const areaOrig = (sx[1] - sx[0]) * (sy[2] - sy[0]) - (sy[1] - sy[0]) * (sx[2] - sx[0])
      if (areaOrig === 0 || !Number.isFinite(areaOrig)) continue
      const front = areaOrig < 0
      if (!front && !tri.mat.doubleSided) continue
      // orient to positive area
      let order = [0, 1, 2]
      if (areaOrig < 0) order = [0, 2, 1]
      const [a, b, c] = order
      const area = Math.abs(areaOrig)
      const minX = Math.max(0, Math.floor(Math.min(sx[a], sx[b], sx[c])))
      const maxX = Math.min(W - 1, Math.ceil(Math.max(sx[a], sx[b], sx[c])))
      const minY = Math.max(0, Math.floor(Math.min(sy[a], sy[b], sy[c])))
      const maxY = Math.min(H - 1, Math.ceil(Math.max(sy[a], sy[b], sy[c])))
      const edge = (ax: number, ay: number, bx: number, by: number, px: number, py: number): number => (bx - ax) * (py - ay) - (by - ay) * (px - ax)
      const inc = (ax: number, ay: number, bx: number, by: number, e: number): boolean => {
        if (e > 0) return true
        if (e < 0) return false
        const dy = by - ay
        return dy > 0 || (dy === 0 && bx - ax < 0)
      }
      const at = new Float64Array(ATTR)
      for (let py = minY; py <= maxY; py++) {
        for (let px = minX; px <= maxX; px++) {
          const cx = px + 0.5, cy = py + 0.5
          const e2 = edge(sx[a], sy[a], sx[b], sy[b], cx, cy)
          const e0 = edge(sx[b], sy[b], sx[c], sy[c], cx, cy)
          const e1 = edge(sx[c], sy[c], sx[a], sy[a], cx, cy)
          if (!inc(sx[a], sy[a], sx[b], sy[b], e2) || !inc(sx[b], sy[b], sx[c], sy[c], e0) || !inc(sx[c], sy[c], sx[a], sy[a], e1)) continue
          const b0 = (e0 / area) * iw[a], b1 = (e1 / area) * iw[b], b2 = (e2 / area) * iw[c]
          const sum = b0 + b1 + b2
          if (!(sum > 0)) continue
          const z = 1 / sum
          for (let k = 0; k < ATTR; k++) at[k] = (b0 * t3[a][k] + b1 * t3[b][k] + b2 * t3[c][k]) * z
          cb(py * W + px, z, at, front)
        }
      }
    }
  }

  const shadeAt = (tri: WorldTri, at: Float64Array, front: boolean): [number, number, number, number] => {
    const N = tri.n ? normalize([at[6], at[7], at[8]]) : tri.faceN
    return shade(tri, [at[3], at[4], at[5]], N, tri.uv ? [at[9], at[10]] : null, front)
  }

  // ---- pass 1: opaque + mask (depth write)
  for (const tri of tris) {
    if (tri.mat.alphaMode === 'blend') continue
    const isMask = tri.mat.alphaMode === 'mask'
    raster(tri, (pi, z, at, front) => {
      if (!(z < depth[pi]) || z > ev.far) return
      const s = shadeAt(tri, at, front)
      if (isMask && s[3] < tri.mat.alphaCutoff) return
      depth[pi] = z
      col[pi * 4] = s[0]
      col[pi * 4 + 1] = s[1]
      col[pi * 4 + 2] = s[2]
      col[pi * 4 + 3] = 1
    })
  }

  // ---- pass 2: blend, farthest first (centroid view depth; ties keep scene order)
  const blend = tris
    .map((t, i) => ({ t, i, d: centroidDepth(t, view) }))
    .filter((x) => x.t.mat.alphaMode === 'blend')
    .sort((x, y) => y.d - x.d || x.i - y.i)
  for (const { t: tri } of blend) {
    raster(tri, (pi, z, at, front) => {
      if (z >= depth[pi] || z > ev.far) return
      const s = shadeAt(tri, at, front)
      const al = Math.min(1, Math.max(0, s[3]))
      const o = pi * 4
      col[o] = s[0] * al + col[o] * (1 - al)
      col[o + 1] = s[1] * al + col[o + 1] * (1 - al)
      col[o + 2] = s[2] * al + col[o + 2] * (1 - al)
      col[o + 3] = al + col[o + 3] * (1 - al)
    })
  }

  // ---- depth of field (thin lens, gather; documented approximation: no scatter, so in-focus edges over blur are sharp)
  let src = col
  if (ev.dof) {
    const fMm = ev.focalLengthMm
    const sMm = ev.dof.focusDistance * 1000
    const pxPerMm = H / ev.sensorHeightMm
    const out = new Float64Array(col.length)
    const radius = new Float64Array(W * H)
    for (let i = 0; i < W * H; i++) {
      const d = depth[i]
      const dMm = Number.isFinite(d) ? d * 1000 : 1e12
      const coc = ((fMm * fMm) / (ev.dof.fStop * Math.max(sMm - fMm, 1e-6))) * (Math.abs(dMm - sMm) / dMm)
      radius[i] = Math.min(L.maxCocRadiusPx, (coc * pxPerMm) / 2)
    }
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = y * W + x
        const r = radius[i]
        if (r < 0.5) {
          for (let k = 0; k < 4; k++) out[i * 4 + k] = col[i * 4 + k]
          continue
        }
        const ri = Math.ceil(r)
        let n = 0, a0 = 0, a1 = 0, a2 = 0, a3 = 0
        for (let dy = -ri; dy <= ri; dy++) {
          const yy = y + dy
          if (yy < 0 || yy >= H) continue
          for (let dx = -ri; dx <= ri; dx++) {
            const xx = x + dx
            if (xx < 0 || xx >= W || dx * dx + dy * dy > r * r) continue
            const j = (yy * W + xx) * 4
            a0 += col[j]; a1 += col[j + 1]; a2 += col[j + 2]; a3 += col[j + 3]
            n++
          }
        }
        out[i * 4] = a0 / n; out[i * 4 + 1] = a1 / n; out[i * 4 + 2] = a2 / n; out[i * 4 + 3] = a3 / n
      }
    }
    src = out
  }

  // ---- resolve to RGBA8 straight alpha, sRGB
  const data = new Uint8ClampedArray(W * H * 4)
  for (let i = 0; i < W * H; i++) {
    const a = src[i * 4 + 3]
    if (a <= 0) continue
    data[i * 4] = Math.round(toSrgb(src[i * 4] / a) * 255)
    data[i * 4 + 1] = Math.round(toSrgb(src[i * 4 + 1] / a) * 255)
    data[i * 4 + 2] = Math.round(toSrgb(src[i * 4 + 2] / a) * 255)
    data[i * 4 + 3] = Math.round(Math.min(1, a) * 255)
  }
  return { width: W, height: H, data, notes }
}

function centroidDepth(t: WorldTri, view: Float64Array): number {
  let s = 0
  for (let i = 0; i < 3; i++) {
    const x = t.p[i * 3], y = t.p[i * 3 + 1], z = t.p[i * 3 + 2]
    s += -(view[2] * x + view[6] * y + view[10] * z + view[14])
  }
  return s / 3
}
