/**
 * glTF 2.0 / GLB importer (own code, no dependency). Pure: reads only the bytes it is given plus what the
 * caller's `resolveResource` returns for checked relative paths. No network, no disk, nothing is executed.
 */
import { DEFAULT_MATERIAL, type Layer3D, type Material, type Mesh, type Texture, type Transform3D, type Vec3 } from '../types'
import { IMPORT_LIMITS as L } from './limits'
import { ImportError, isSafeRelativeUri, type ImportedModel, type ImportOptions } from './types'

type J = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any

const TYPE_SIZE: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 }
const COMP_BYTES: Record<number, number> = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 }
const COMPRESSION_EXT = ['KHR_draco_mesh_compression', 'EXT_meshopt_compression']
const HANDLED_EXT = new Set(['KHR_materials_emissive_strength', 'KHR_mesh_quantization', 'KHR_materials_unlit'])

const num = (v: unknown, d: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : d)
const vecOf = (v: unknown, n: number, d: number[]): number[] =>
  Array.isArray(v) && v.length === n && v.every((x) => typeof x === 'number' && Number.isFinite(x)) ? (v as number[]) : d

/** Rotation matrix (row r, column c given by `m(r, c)`) to Euler XYZ degrees (R = Rx*Ry*Rz, see math.ts). */
function eulerFromMatrix(m: (r: number, c: number) => number): Vec3 {
  const s = Math.max(-1, Math.min(1, m(0, 2)))
  const y = Math.asin(s)
  let x: number
  let z: number
  if (Math.abs(s) < 0.99999) {
    x = Math.atan2(-m(1, 2), m(2, 2))
    z = Math.atan2(-m(0, 1), m(0, 0))
  } else {
    x = Math.atan2(m(2, 1), m(1, 1))
    z = 0
  }
  const d = 180 / Math.PI
  return [x * d, y * d, z * d]
}

function nodeTransform(n: J): Transform3D {
  if (Array.isArray(n.matrix)) {
    const m = vecOf(n.matrix, 16, [])
    if (m.length !== 16) throw new ImportError('glTF node.matrix must have 16 finite numbers', 'invalid')
    const sx = Math.hypot(m[0], m[1], m[2]) || 1
    const sy = Math.hypot(m[4], m[5], m[6]) || 1
    const sz = Math.hypot(m[8], m[9], m[10]) || 1
    const sc = [sx, sy, sz]
    const rot = eulerFromMatrix((r, c) => m[c * 4 + r] / sc[c])
    return { position: [m[12], m[13], m[14]], rotation: rot, scale: [sx, sy, sz] }
  }
  const t = vecOf(n.translation, 3, [0, 0, 0])
  const s = vecOf(n.scale, 3, [1, 1, 1])
  const q = vecOf(n.rotation, 4, [0, 0, 0, 1])
  const ql = Math.hypot(q[0], q[1], q[2], q[3]) || 1
  const [x, y, z, w] = q.map((v) => v / ql)
  const R = [
    [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
    [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
    [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]
  ]
  return { position: [t[0], t[1], t[2]], rotation: eulerFromMatrix((r, c) => R[r][c]), scale: [s[0], s[1], s[2]] }
}

function decodeDataUri(uri: string): { bytes: Uint8Array; mime: string } {
  const m = /^data:([^;,]*)(;base64)?,/.exec(uri)
  if (!m || !m[2]) throw new ImportError('Only base64 data: URIs are supported inside glTF files', 'unsafe-uri')
  const b64 = uri.slice(m[0].length)
  if (b64.length > (L.maxFileBytes * 4) / 3 + 8) throw new ImportError('Embedded data is larger than the import limit', 'too-large')
  let bin: string
  try {
    bin = atob(b64)
  } catch {
    throw new ImportError('Embedded data: URI is not valid base64', 'invalid')
  }
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return { bytes, mime: m[1] || 'application/octet-stream' }
}

/** Split a GLB container into its JSON text and optional BIN chunk. */
export function splitGlb(bytes: Uint8Array): { json: string; bin: Uint8Array | null } {
  if (bytes.length < 20) throw new ImportError('GLB file is too short', 'invalid')
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  if (dv.getUint32(0, true) !== 0x46546c67) throw new ImportError('Not a GLB file (bad magic)', 'invalid')
  if (dv.getUint32(4, true) !== 2) throw new ImportError('Only GLB version 2 is supported', 'unsupported')
  const total = dv.getUint32(8, true)
  if (total > bytes.length) throw new ImportError('GLB length field exceeds the file size', 'invalid')
  let off = 12
  let json: string | null = null
  let bin: Uint8Array | null = null
  while (off + 8 <= total) {
    const clen = dv.getUint32(off, true)
    const ctype = dv.getUint32(off + 4, true)
    const start = off + 8
    if (start + clen > total) throw new ImportError('GLB chunk runs past the end of the file', 'invalid')
    if (ctype === 0x4e4f534a && json === null) {
      if (clen > L.maxJsonBytes) throw new ImportError('glTF JSON is larger than the import limit', 'too-large')
      json = new TextDecoder().decode(bytes.subarray(start, start + clen))
    } else if (ctype === 0x004e4942 && bin === null) bin = bytes.subarray(start, start + clen)
    off = start + ((clen + 3) & ~3)
  }
  if (json === null) throw new ImportError('GLB has no JSON chunk', 'invalid')
  return { json, bin }
}

class Reader {
  private buffers = new Map<number, Uint8Array>()
  private g: J
  private glbBin: Uint8Array | null
  private opts: ImportOptions
  constructor(g: J, glbBin: Uint8Array | null, opts: ImportOptions) {
    this.g = g
    this.glbBin = glbBin
    this.opts = opts
  }

  loadUri(uri: string): { bytes: Uint8Array; mime: string } {
    if (uri.startsWith('data:')) return decodeDataUri(uri)
    if (!isSafeRelativeUri(uri))
      throw new ImportError(`Refused resource "${uri.slice(0, 80)}": only relative paths inside the project media are allowed (no network, absolute or ".." paths)`, 'unsafe-uri')
    const b = this.opts.resolveResource?.(uri) ?? null
    if (!b) throw new ImportError(`External resource "${uri}" was not provided with the import`, 'invalid')
    if (b.length > L.maxFileBytes) throw new ImportError('External resource is larger than the import limit', 'too-large')
    return { bytes: b, mime: /\.png$/i.test(uri) ? 'image/png' : /\.jpe?g$/i.test(uri) ? 'image/jpeg' : 'application/octet-stream' }
  }

  buffer(i: number): Uint8Array {
    const hit = this.buffers.get(i)
    if (hit) return hit
    const def = this.g.buffers?.[i]
    if (!def || typeof def !== 'object') throw new ImportError(`glTF buffer ${i} is missing`, 'invalid')
    let bytes: Uint8Array
    if (def.uri === undefined) {
      if (i !== 0 || !this.glbBin) throw new ImportError(`glTF buffer ${i} has no data`, 'invalid')
      bytes = this.glbBin
    } else bytes = this.loadUri(String(def.uri)).bytes
    if (bytes.length < num(def.byteLength, 0) && !(this.glbBin && i === 0 && bytes.length + 3 >= num(def.byteLength, 0)))
      throw new ImportError(`glTF buffer ${i} is shorter than its byteLength`, 'invalid')
    this.buffers.set(i, bytes)
    return bytes
  }

  view(i: number): Uint8Array {
    const bv = this.g.bufferViews?.[i]
    if (!bv) throw new ImportError(`glTF bufferView ${i} is missing`, 'invalid')
    const buf = this.buffer(num(bv.buffer, -1))
    const off = num(bv.byteOffset, 0)
    const len = num(bv.byteLength, -1)
    if (len < 0 || off < 0 || off + len > buf.length) throw new ImportError(`glTF bufferView ${i} is out of range`, 'invalid')
    return buf.subarray(off, off + len)
  }

  /** Read an accessor to a flat number array (normalised ints become 0..1 / -1..1). */
  accessor(i: number): { data: number[]; comps: number; count: number } {
    const a = this.g.accessors?.[i]
    if (!a) throw new ImportError(`glTF accessor ${i} is missing`, 'invalid')
    if (a.sparse) throw new ImportError('Sparse accessors are not supported', 'unsupported')
    const comps = TYPE_SIZE[a.type as string]
    const cb = COMP_BYTES[a.componentType as number]
    const count = num(a.count, -1)
    if (!comps || !cb || count < 0) throw new ImportError(`glTF accessor ${i} is malformed`, 'invalid')
    if (count * comps > L.maxVertices * 4) throw new ImportError('Accessor is larger than the import limit', 'too-large')
    if (a.bufferView === undefined) return { data: new Array(count * comps).fill(0), comps, count }
    const bvDef = this.g.bufferViews?.[a.bufferView]
    const view = this.view(a.bufferView)
    const stride = num(bvDef?.byteStride, 0) || comps * cb
    const base = num(a.byteOffset, 0)
    if (base < 0 || stride < comps * cb || (count > 0 && base + (count - 1) * stride + comps * cb > view.length))
      throw new ImportError(`glTF accessor ${i} reads past its bufferView`, 'invalid')
    const dv = new DataView(view.buffer, view.byteOffset, view.byteLength)
    const norm = a.normalized === true
    const ct = a.componentType as number
    const data = new Array<number>(count * comps)
    for (let e = 0; e < count; e++)
      for (let c = 0; c < comps; c++) {
        const p = base + e * stride + c * cb
        let v: number
        switch (ct) {
          case 5120: v = dv.getInt8(p); if (norm) v = Math.max(v / 127, -1); break
          case 5121: v = dv.getUint8(p); if (norm) v /= 255; break
          case 5122: v = dv.getInt16(p, true); if (norm) v = Math.max(v / 32767, -1); break
          case 5123: v = dv.getUint16(p, true); if (norm) v /= 65535; break
          case 5125: v = dv.getUint32(p, true); break
          default: v = dv.getFloat32(p, true)
        }
        if (!Number.isFinite(v)) throw new ImportError(`glTF accessor ${i} contains NaN/Infinity`, 'invalid')
        data[e * comps + c] = v
      }
    return { data, comps, count }
  }
}

/** Text input or a binary GLB/JSON file → the JSON text plus the GLB binary chunk (if any), with size limits applied. */
function readContainer(input: Uint8Array | string): { jsonText: string; glbBin: Uint8Array | null } {
  if (typeof input === 'string') {
    if (input.length > L.maxJsonBytes) throw new ImportError('glTF JSON is larger than the import limit', 'too-large')
    return { jsonText: input, glbBin: null }
  }
  if (input.length > L.maxFileBytes) throw new ImportError('Model file is larger than the import limit', 'too-large')
  if (input.length >= 4 && input[0] === 0x67 && input[1] === 0x6c && input[2] === 0x54 && input[3] === 0x46) {
    const s = splitGlb(input)
    return { jsonText: s.json, glbBin: s.bin }
  }
  if (input.length > L.maxJsonBytes) throw new ImportError('glTF JSON is larger than the import limit', 'too-large')
  return { jsonText: new TextDecoder().decode(input), glbBin: null }
}

export function parseGltf(input: Uint8Array | string, opts: ImportOptions = {}): ImportedModel {
  const { jsonText, glbBin } = readContainer(input)
  let g: J
  try {
    g = JSON.parse(jsonText)
  } catch {
    throw new ImportError('glTF JSON is not valid', 'invalid')
  }
  if (!g || typeof g !== 'object' || !g.asset || String(g.asset.version).split('.')[0] !== '2')
    throw new ImportError('Only glTF 2.x files are supported', 'unsupported')

  const notes: string[] = []
  const note = (s: string): void => {
    if (!notes.includes(s)) notes.push(s)
  }
  for (const e of (Array.isArray(g.extensionsRequired) ? g.extensionsRequired : []) as string[]) {
    if (COMPRESSION_EXT.includes(e) || /draco|meshopt/i.test(e)) throw new ImportError('compressed model not supported', 'compressed')
    if (!HANDLED_EXT.has(e)) note(`Required extension ${e} is not implemented`)
  }
  if ((g.buffers?.length ?? 0) > L.maxBuffers) throw new ImportError('Too many glTF buffers', 'too-large')
  if ((g.accessors?.length ?? 0) > L.maxAccessors) throw new ImportError('Too many glTF accessors', 'too-large')
  if ((g.materials?.length ?? 0) > L.maxMaterials) throw new ImportError('Too many glTF materials', 'too-large')
  if ((g.images?.length ?? 0) > L.maxImages) throw new ImportError('Too many glTF images', 'too-large')
  if ((g.nodes?.length ?? 0) > L.maxNodes * 4) throw new ImportError('Too many glTF nodes', 'too-large')

  const rd = new Reader(g, glbBin, opts)
  const prefix = opts.idPrefix ?? ''

  // ---- textures (decoded only when the caller supplies a decoder) ----
  const texCache = new Map<number, Texture | null>()
  const texture = (ref: J | undefined, what: string): Texture | undefined => {
    if (!ref || typeof ref.index !== 'number') return undefined
    if (texCache.has(ref.index)) return texCache.get(ref.index) ?? undefined
    let tex: Texture | null = null
    const src = g.textures?.[ref.index]?.source
    const img = typeof src === 'number' ? g.images?.[src] : undefined
    if (img) {
      let bytes: Uint8Array | null = null
      let mime = String(img.mimeType ?? '')
      if (img.bufferView !== undefined) bytes = rd.view(img.bufferView)
      else if (typeof img.uri === 'string') {
        const r = rd.loadUri(img.uri)
        bytes = r.bytes
        mime = mime || r.mime
      }
      if (bytes && bytes.length > L.maxImageBytes) throw new ImportError('Texture image is larger than the import limit', 'too-large')
      if (bytes && opts.decodeImage) tex = opts.decodeImage(bytes, mime)
    }
    if (!tex) note(`${what} texture not applied (no image decoder or unreadable image)`)
    texCache.set(ref.index, tex)
    return tex ?? undefined
  }

  const materials: Material[] = ((g.materials ?? []) as J[]).map((m) => {
    const pbr = m.pbrMetallicRoughness ?? {}
    const mat: Material = {
      ...DEFAULT_MATERIAL,
      baseColor: vecOf(pbr.baseColorFactor, 4, [1, 1, 1, 1]) as Material['baseColor'],
      metallic: Math.min(1, Math.max(0, num(pbr.metallicFactor, 1))),
      roughness: Math.min(1, Math.max(0, num(pbr.roughnessFactor, 1))),
      emissive: vecOf(m.emissiveFactor, 3, [0, 0, 0]) as Vec3,
      alphaMode: m.alphaMode === 'MASK' ? 'mask' : m.alphaMode === 'BLEND' ? 'blend' : 'opaque',
      alphaCutoff: num(m.alphaCutoff, 0.5),
      doubleSided: m.doubleSided === true
    }
    const ems = m.extensions?.KHR_materials_emissive_strength?.emissiveStrength
    if (typeof ems === 'number' && Number.isFinite(ems)) mat.emissive = mat.emissive.map((v) => v * ems) as Vec3
    const unsupported: string[] = []
    for (const e of Object.keys(m.extensions ?? {})) if (!HANDLED_EXT.has(e)) unsupported.push(e)
    if (pbr.metallicRoughnessTexture) unsupported.push('metallicRoughnessTexture')
    mat.baseColorTexture = texture(pbr.baseColorTexture, 'Base colour')
    mat.normalTexture = texture(m.normalTexture, 'Normal')
    if (mat.normalTexture) mat.normalScale = num(m.normalTexture.scale, 1)
    mat.occlusionTexture = texture(m.occlusionTexture, 'Occlusion')
    if (mat.occlusionTexture) mat.occlusion = Math.min(1, Math.max(0, num(m.occlusionTexture.strength, 1)))
    mat.emissiveTexture = texture(m.emissiveTexture, 'Emissive')
    if (unsupported.length) {
      mat.unsupported = unsupported
      for (const u of unsupported) note(`Material feature not rendered: ${u}`)
    }
    for (const k of ['baseColorTexture', 'normalTexture', 'occlusionTexture', 'emissiveTexture'] as const) if (mat[k] === undefined) delete mat[k]
    return mat
  })

  // ---- meshes ----
  const meshes: Record<string, Mesh> = {}
  const primsByGltfMesh: { meshId: string; material?: Material }[][] = []
  let vertTotal = 0
  let triTotal = 0
  ;((g.meshes ?? []) as J[]).forEach((gm, mi) => {
    const list: { meshId: string; material?: Material }[] = []
    ;((gm.primitives ?? []) as J[]).forEach((p, pi) => {
      if (p.extensions && Object.keys(p.extensions).some((e) => COMPRESSION_EXT.includes(e) || /draco|meshopt/i.test(e)))
        throw new ImportError('compressed model not supported', 'compressed')
      const mode = num(p.mode, 4)
      if (mode !== 4) return note(`Primitive mode ${mode} skipped (only triangle lists are imported)`)
      if (typeof p.attributes?.POSITION !== 'number') return note('Primitive without POSITION skipped')
      const pos = rd.accessor(p.attributes.POSITION)
      if (pos.comps !== 3) throw new ImportError('POSITION must be VEC3', 'invalid')
      const nrm = typeof p.attributes.NORMAL === 'number' ? rd.accessor(p.attributes.NORMAL) : null
      const uv = typeof p.attributes.TEXCOORD_0 === 'number' ? rd.accessor(p.attributes.TEXCOORD_0) : null
      if ((nrm && (nrm.comps !== 3 || nrm.count !== pos.count)) || (uv && (uv.comps !== 2 || uv.count !== pos.count)))
        throw new ImportError('Attribute counts do not match POSITION', 'invalid')
      let indices: number[] | undefined
      if (typeof p.indices === 'number') {
        const ia = rd.accessor(p.indices)
        if (ia.comps !== 1) throw new ImportError('Indices must be SCALAR', 'invalid')
        indices = ia.data
      }
      const idxCount = indices ? indices.length : pos.count
      if (idxCount % 3 !== 0) throw new ImportError('Triangle index count is not a multiple of 3', 'invalid')
      if (indices) for (const ix of indices) if (!Number.isInteger(ix) || ix < 0 || ix >= pos.count) throw new ImportError('Index out of range', 'invalid')
      vertTotal += pos.count
      triTotal += idxCount / 3
      if (vertTotal > L.maxVertices || triTotal > L.maxTriangles) throw new ImportError('Model has more vertices/triangles than the import limit', 'too-large')
      if (Object.keys(meshes).length >= L.maxMeshes) throw new ImportError('Too many meshes', 'too-large')
      const id = `${prefix}m${mi}_${pi}`
      const mesh: Mesh = { positions: pos.data }
      if (nrm) mesh.normals = nrm.data
      if (uv) mesh.uvs = uv.data
      if (indices) mesh.indices = indices
      meshes[id] = mesh
      list.push({ meshId: id, material: typeof p.material === 'number' ? materials[p.material] : undefined })
    })
    primsByGltfMesh[mi] = list
  })

  // ---- nodes -> layers ----
  const layers: Layer3D[] = []
  const nodes = (g.nodes ?? []) as J[]
  const visited = new Set<number>()
  const addLayer = (l: Layer3D): void => {
    if (layers.length >= L.maxNodes) throw new ImportError('Too many layers (nodes) in the model', 'too-large')
    layers.push(l)
  }
  const walk = (ni: number, parent: string | undefined, depth: number): void => {
    const n = nodes[ni]
    if (!n || typeof n !== 'object') throw new ImportError(`glTF node ${ni} is missing`, 'invalid')
    if (visited.has(ni)) throw new ImportError('glTF node graph has a cycle or a node with two parents', 'invalid')
    if (depth > L.maxNodeDepth) throw new ImportError('glTF node hierarchy is too deep', 'too-large')
    visited.add(ni)
    const id = `${prefix}n${ni}`
    const base: Layer3D = { id, name: typeof n.name === 'string' ? n.name : undefined, transform: nodeTransform(n) }
    if (parent) base.parent = parent
    const prims = typeof n.mesh === 'number' ? (primsByGltfMesh[n.mesh] ?? []) : []
    if (prims.length === 1) {
      base.meshId = prims[0].meshId
      if (prims[0].material) base.material = prims[0].material
    }
    addLayer(base)
    if (prims.length > 1)
      prims.forEach((p, k) => {
        const child: Layer3D = { id: `${id}p${k}`, parent: id, transform: { position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] }, meshId: p.meshId }
        if (p.material) child.material = p.material
        addLayer(child)
      })
    if (n.camera !== undefined) note('glTF cameras are not imported (the scene keeps its own camera)')
    if (n.extensions?.KHR_lights_punctual) note('glTF lights are not imported (the scene keeps its own lights)')
    if (n.skin !== undefined || n.weights !== undefined) note('Skins and morph targets are not supported (rest pose only)')
    for (const c of Array.isArray(n.children) ? n.children : []) walk(num(c, -1), id, depth + 1)
  }
  const sceneIdx = num(g.scene, 0)
  const roots: number[] = g.scenes?.[sceneIdx]?.nodes ?? (g.scenes ? [] : nodes.map((_, i) => i))
  if (!g.scenes) {
    // No scenes: roots are nodes that are nobody's child.
    const child = new Set<number>()
    nodes.forEach((n) => (Array.isArray(n.children) ? n.children : []).forEach((c: number) => child.add(c)))
    roots.length = 0
    nodes.forEach((_, i) => !child.has(i) && roots.push(i))
  }
  for (const r of roots) walk(num(r, -1), undefined, 0)
  if (g.animations?.length) note('glTF animations are not imported (keyframe the layers in the scene instead)')
  if (g.skins?.length) note('Skins are not supported (rest pose only)')
  return { layers, meshes, notes }
}
