/**
 * Main-process staging for 3D model import (3D-assets-export-b). Thin glue around the pure `shared/scene3d/import`:
 *  - bytes come only through the existing media-access path (`protectedBuffer` for protected paths, plain read otherwise),
 *    so a protected model is never written anywhere in plain and nothing is cached;
 *  - `resolveResource` serves ONLY sibling files the user selected (sibling = same folder or below the model's folder);
 *  - PNG/JPEG textures are decoded with sharp (already shipped) under `IMPORT_LIMITS.maxImageBytes` / `maxTextureDim`.
 * The importer's `decodeImage` hook is synchronous and sharp is async, so import runs in two passes: pass 1 collects the
 * images the model asks for, they are decoded, pass 2 imports again with a lookup. Pure parsing is repeated, no I/O is.
 */
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'
import { isProtectedPath, protectedDisplayName } from '../shared/library'
import { MODEL3D_EXTS } from '../shared/types'
import { SCENE3D_LIMITS } from '../shared/scene3d/limits'
import { IMPORT_LIMITS, ImportError, importModel, type ImportedModel } from '../shared/scene3d/import'
import type { Scene3D, Texture, Transform3D } from '../shared/scene3d/types'
import { mediaStat, protectedBuffer } from './protectedPaths'

async function readMedia(p: string, maxBytes: number): Promise<Uint8Array> {
  const st = await mediaStat(p)
  if (!st) throw new ImportError(`Cannot read "${path.basename(p)}" (missing or locked)`, 'invalid')
  if (st.size > maxBytes) throw new ImportError(`"${path.basename(p)}" is larger than the import limit`, 'too-large')
  const b = isProtectedPath(p) ? await protectedBuffer(p) : await readFile(p)
  if (b.length > maxBytes) throw new ImportError(`"${path.basename(p)}" is larger than the import limit`, 'too-large')
  return b
}

/** Decode a PNG/JPEG to RGBA8 within the limits. Null for anything else or an unreadable image (never throws). */
export async function decodeImageSharp(bytes: Uint8Array, mime: string): Promise<Texture | null> {
  if (mime !== 'image/png' && mime !== 'image/jpeg') return null
  if (bytes.length > IMPORT_LIMITS.maxImageBytes) throw new ImportError('Texture image is larger than the import limit', 'too-large')
  try {
    const img = sharp(bytes, { limitInputPixels: SCENE3D_LIMITS.maxTextureDim * SCENE3D_LIMITS.maxTextureDim, failOn: 'error' })
    const meta = await img.metadata()
    if (!meta.width || !meta.height || meta.width > SCENE3D_LIMITS.maxTextureDim || meta.height > SCENE3D_LIMITS.maxTextureDim) return null
    const { data, info } = await img.ensureAlpha().raw().toBuffer({ resolveWithObject: true })
    if (info.channels !== 4) return null
    return { width: info.width, height: info.height, data: new Uint8Array(data.buffer, data.byteOffset, data.byteLength) }
  } catch {
    return null
  }
}

const relKey = (p: string): string => p.replace(/\\/g, '/').replace(/^\.\//, '').toLowerCase()

export interface StageResult extends ImportedModel {
  /** Texture decode failures and other things shown to the user (same list as `notes`, kept for callers that want a count). */
  textureCount: number
}

/**
 * Import a user-chosen .glb/.gltf/.obj. `siblings` are the extra files the user selected together with the model
 * (.bin, images, .mtl); any not inside the model's folder are ignored.
 */
export async function stageModelImport(modelPath: string, siblings: string[] = [], idPrefix?: string): Promise<StageResult> {
  const bytes = await readMedia(modelPath, IMPORT_LIMITS.maxFileBytes)
  const dir = path.dirname(modelPath)
  const files = new Map<string, Uint8Array>()
  // Protected library items have no folder: only what is embedded in the file (GLB / data: URIs) is imported.
  const sibs = isProtectedPath(modelPath) ? [] : siblings
  for (const s of sibs.slice(0, IMPORT_LIMITS.maxImages + IMPORT_LIMITS.maxBuffers + 8)) {
    const rel = path.relative(dir, s)
    if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) continue
    files.set(relKey(rel), await readMedia(s, IMPORT_LIMITS.maxFileBytes))
  }
  const resolveResource = (uri: string): Uint8Array | null => {
    let u = uri
    try {
      u = decodeURIComponent(uri)
    } catch {
      /* keep raw */
    }
    return files.get(relKey(u)) ?? null
  }
  // Pass 1: learn which images the model wants.
  const wanted = new Map<Uint8Array, string>()
  importModel(path.basename(modelPath), bytes, {
    resolveResource,
    idPrefix,
    decodeImage: (b, mime) => {
      wanted.set(b, mime)
      return null
    }
  })
  const decoded = new Map<Uint8Array, Texture | null>()
  for (const [b, mime] of wanted) decoded.set(b, await decodeImageSharp(b, mime))
  // Pass 2: real import with the decoded textures.
  const out = importModel(path.basename(modelPath), bytes, { resolveResource, idPrefix, decodeImage: (b) => decoded.get(b) ?? findDecoded(decoded, b) })
  return { ...out, textureCount: [...decoded.values()].filter(Boolean).length }
}

export const MODEL_IMPORT_EXTS = MODEL3D_EXTS
export const isModelPath = (p: string): boolean => (MODEL_IMPORT_EXTS as readonly string[]).includes(path.extname(p).toLowerCase())

const ID_TX = (z = 0): Transform3D => ({ position: [0, 0, z], rotation: [0, 0, 0], scale: [1, 1, 1] })

/**
 * Stage a model and wrap it in a ready-to-use scene (default camera + key light) for a layer's `threeD` field.
 * Returns data only: the caller stores it in the (sealed) project; nothing is written here. `notes` are for the user.
 */
export async function stageModelAsScene(modelPath: string, siblings: string[] = [], idPrefix?: string): Promise<{ scene: Scene3D; notes: string[] }> {
  if (!isModelPath(modelPath)) throw new ImportError(`"${path.basename(modelPath)}" is not a .glb, .gltf or .obj model`, 'invalid')
  const r = await stageModelImport(modelPath, siblings, idPrefix)
  const scene: Scene3D = {
    layers: r.layers,
    meshes: r.meshes,
    camera: { transform: ID_TX(4), fovDeg: 50, sensorHeightMm: 24, near: 0.1, far: 100 },
    lights: [{ id: 'sun', kind: 'parallel', color: [1, 1, 1], intensity: Math.PI, transform: ID_TX(), range: 0, spotAngleDeg: 45, spotBlend: 0.2, castShadow: false }]
  }
  return { scene, notes: r.notes }
}

/**
 * A picked model file as a ready overlay model (display name never reveals a protected file's name), or null when it
 * cannot be imported. Siblings (.bin, textures, .mtl) are only the other files the user picked alongside it.
 */
export async function stageOverlayModel(
  file: string,
  picked: string[],
  onRefused?: (message: string) => void
): Promise<{ path: string; name: string; scene: Scene3D; notes: string[] } | null> {
  const protectedFile = isProtectedPath(file)
  try {
    const { scene, notes } = await stageModelAsScene(file, picked.filter((p) => p !== file))
    return { path: file, name: protectedFile ? protectedDisplayName(file) : path.basename(file), scene, notes }
  } catch (e) {
    if (onRefused) {
      const raw = e instanceof ImportError ? e.message : 'The model could not be read.'
      // A protected file's real name never reaches the screen.
      onRefused(protectedFile ? raw.split(path.basename(file)).join(protectedDisplayName(file)) : raw)
    }
    return null
  }
}

/** Pass 2 may hand over a fresh Uint8Array for the same embedded image: match by content. */
function findDecoded(decoded: Map<Uint8Array, Texture | null>, b: Uint8Array): Texture | null {
  for (const [k, v] of decoded) {
    if (k.length !== b.length) continue
    let same = true
    for (let i = 0; i < k.length && same; i++) same = k[i] === b[i]
    if (same) return v
  }
  return null
}
