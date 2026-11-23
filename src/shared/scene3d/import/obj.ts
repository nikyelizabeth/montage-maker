/** Wavefront OBJ + MTL importer (own code). Text only; texture maps are reported, never fetched. */
import { DEFAULT_MATERIAL, type Layer3D, type Material, type Mesh } from '../types'
import { IMPORT_LIMITS as L } from './limits'
import { ImportError, isSafeRelativeUri, type ImportedModel, type ImportOptions } from './types'

const f = (s: string | undefined): number => {
  const v = Number(s)
  if (s === undefined || !Number.isFinite(v)) throw new ImportError('OBJ/MTL contains a non-numeric value', 'invalid')
  return v
}

export function parseMtl(text: string, notes: string[]): Map<string, Material> {
  const out = new Map<string, Material>()
  let cur: Material | null = null
  const note = (s: string): void => {
    if (!notes.includes(s)) notes.push(s)
  }
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line || line.startsWith('#')) continue
    const [kw, ...a] = line.split(/\s+/)
    switch (kw.toLowerCase()) {
      case 'newmtl':
        cur = { ...DEFAULT_MATERIAL, baseColor: [0.8, 0.8, 0.8, 1], emissive: [0, 0, 0] }
        out.set(a.join(' '), cur)
        break
      case 'kd':
        if (cur) cur.baseColor = [f(a[0]), f(a[1]), f(a[2]), cur.baseColor[3]]
        break
      case 'ke':
        if (cur) cur.emissive = [f(a[0]), f(a[1]), f(a[2])]
        break
      case 'd':
        if (cur) {
          cur.baseColor = [cur.baseColor[0], cur.baseColor[1], cur.baseColor[2], Math.min(1, Math.max(0, f(a[0])))]
          if (cur.baseColor[3] < 1) cur.alphaMode = 'blend'
        }
        break
      case 'tr':
        if (cur) {
          cur.baseColor = [cur.baseColor[0], cur.baseColor[1], cur.baseColor[2], Math.min(1, Math.max(0, 1 - f(a[0])))]
          if (cur.baseColor[3] < 1) cur.alphaMode = 'blend'
        }
        break
      case 'ns':
        // Phong exponent -> roughness (common approximation: sqrt(2/(Ns+2))).
        if (cur) cur.roughness = Math.min(1, Math.max(0.04, Math.sqrt(2 / (f(a[0]) + 2))))
        break
      case 'pm':
        if (cur) cur.metallic = Math.min(1, Math.max(0, f(a[0])))
        break
      case 'pr':
        if (cur) cur.roughness = Math.min(1, Math.max(0, f(a[0])))
        break
      default:
        if (/^(map_|bump|norm|disp|decal|refl)/i.test(kw) && cur) {
          cur.unsupported = [...(cur.unsupported ?? []), kw]
          note(`Texture map "${kw}" not applied (OBJ textures are not imported)`)
        }
    }
  }
  return out
}

interface Group {
  mtl: string
  verts: number[] // v/vt/vn index triples, flattened
}

export function parseObj(text: string, mtlText?: string, opts: ImportOptions = {}): ImportedModel {
  if (text.length > L.maxTextBytes) throw new ImportError('OBJ file is larger than the import limit', 'too-large')
  const notes: string[] = []
  const lines = text.split(/\r?\n/)
  if (lines.length > L.maxObjLines) throw new ImportError('OBJ has more lines than the import limit', 'too-large')
  const P: number[] = []
  const T: number[] = []
  const N: number[] = []
  const groups: Group[] = []
  let g: Group = { mtl: '', verts: [] }
  groups.push(g)
  let mtlLib: string | null = null
  let tri = 0
  const res = (tok: string, n: number): number => {
    const v = Number(tok)
    if (!Number.isInteger(v) || v === 0) throw new ImportError('OBJ face index is invalid', 'invalid')
    const r = v > 0 ? v - 1 : n + v
    if (r < 0 || r >= n) throw new ImportError('OBJ face index is out of range', 'invalid')
    return r
  }
  for (const raw of lines) {
    const line = raw.trim()
    if (!line || line[0] === '#') continue
    const a = line.split(/\s+/)
    switch (a[0]) {
      case 'v':
        P.push(f(a[1]), f(a[2]), f(a[3]))
        if (P.length / 3 > L.maxVertices) throw new ImportError('OBJ has more vertices than the import limit', 'too-large')
        break
      case 'vt':
        T.push(f(a[1]), a[2] === undefined ? 0 : f(a[2]))
        break
      case 'vn':
        N.push(f(a[1]), f(a[2]), f(a[3]))
        break
      case 'usemtl':
        if (g.verts.length) {
          g = { mtl: '', verts: [] }
          groups.push(g)
        }
        g.mtl = a.slice(1).join(' ')
        break
      case 'mtllib':
        mtlLib = a.slice(1).join(' ')
        break
      case 'f': {
        if (a.length < 4) throw new ImportError('OBJ face needs at least 3 vertices', 'invalid')
        const corners = a.slice(1).map((tok) => {
          const [vi, ti, ni] = tok.split('/')
          return [res(vi, P.length / 3), ti ? res(ti, T.length / 2) : -1, ni ? res(ni, N.length / 3) : -1]
        })
        for (let k = 1; k + 1 < corners.length; k++) {
          g.verts.push(...corners[0], ...corners[k], ...corners[k + 1])
          if (++tri > L.maxTriangles) throw new ImportError('OBJ has more triangles than the import limit', 'too-large')
        }
        break
      }
      case 'l':
      case 'p':
        notes.includes('OBJ lines and points are ignored') || notes.push('OBJ lines and points are ignored')
        break
      default:
    }
  }
  let mats = new Map<string, Material>()
  if (mtlText !== undefined) mats = parseMtl(mtlText, notes)
  else if (mtlLib) {
    // Only a plain relative name may be requested from the caller's project media.
    if (!isSafeRelativeUri(mtlLib)) notes.push(`Material library "${mtlLib.slice(0, 60)}" refused (unsafe path)`)
    else {
      const b = opts.resolveResource?.(mtlLib) ?? null
      if (b && b.length <= L.maxTextBytes) mats = parseMtl(new TextDecoder().decode(b), notes)
      else notes.push(`Material library "${mtlLib}" not provided; default material used`)
    }
  }

  const prefix = opts.idPrefix ?? ''
  const meshes: Record<string, Mesh> = {}
  const layers: Layer3D[] = []
  groups.forEach((grp, gi) => {
    if (!grp.verts.length) return
    const remap = new Map<string, number>()
    const positions: number[] = []
    const uvs: number[] = []
    const normals: number[] = []
    const indices: number[] = []
    let hasUv = true
    let hasN = true
    for (let i = 0; i < grp.verts.length; i += 3) {
      const [vi, ti, ni] = [grp.verts[i], grp.verts[i + 1], grp.verts[i + 2]]
      if (ti < 0) hasUv = false
      if (ni < 0) hasN = false
      const key = `${vi}/${ti}/${ni}`
      let idx = remap.get(key)
      if (idx === undefined) {
        idx = positions.length / 3
        remap.set(key, idx)
        positions.push(P[vi * 3], P[vi * 3 + 1], P[vi * 3 + 2])
        uvs.push(ti >= 0 ? T[ti * 2] : 0, ti >= 0 ? 1 - T[ti * 2 + 1] : 0) // OBJ v is up; the scene uses v down
        normals.push(ni >= 0 ? N[ni * 3] : 0, ni >= 0 ? N[ni * 3 + 1] : 0, ni >= 0 ? N[ni * 3 + 2] : 1)
      }
      indices.push(idx)
    }
    const mesh: Mesh = { positions, indices }
    if (hasUv) mesh.uvs = uvs
    if (hasN) mesh.normals = normals
    const id = `${prefix}obj${gi}`
    if (Object.keys(meshes).length >= L.maxMeshes) throw new ImportError('Too many material groups', 'too-large')
    meshes[id] = mesh
    const layer: Layer3D = {
      id,
      name: grp.mtl || undefined,
      transform: { position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] },
      meshId: id
    }
    const m = mats.get(grp.mtl)
    if (m) layer.material = m
    layers.push(layer)
  })
  if (!layers.length) throw new ImportError('OBJ contains no faces', 'invalid')
  return { layers, meshes, notes }
}
