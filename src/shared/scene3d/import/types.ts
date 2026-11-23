import type { Layer3D, Mesh, Texture } from '../types'

export interface ImportedModel {
  layers: Layer3D[]
  meshes: Record<string, Mesh>
  /** Things the file used that this renderer does not implement. Shown to the user, never dropped silently. */
  notes: string[]
}

export interface ImportOptions {
  /**
   * Caller-supplied loader for a relative resource (external .bin / image / .mtl) that lives in the same
   * protected project media. Return null when absent. The importer itself never reads disk or network, and a
   * URI is only passed here after it was checked to be a plain relative path (no scheme, no `..`, no drive).
   */
  resolveResource?: (relativePath: string) => Uint8Array | null
  /** Caller-supplied image decoder (PNG/JPEG). Without it, textures are reported as unsupported. */
  decodeImage?: (bytes: Uint8Array, mime: string) => Texture | null
  /** Prefix for generated layer/mesh ids so several imports can live in one scene. */
  idPrefix?: string
}

export class ImportError extends Error {
  readonly code: 'too-large' | 'invalid' | 'unsupported' | 'unsafe-uri' | 'fbx' | 'compressed'
  constructor(message: string, code: 'too-large' | 'invalid' | 'unsupported' | 'unsafe-uri' | 'fbx' | 'compressed') {
    super(message)
    this.name = 'ImportError'
    this.code = code
  }
}

/** True for a plain relative resource path: no scheme, no absolute/UNC/drive, no `..`, no backslash escapes. */
export function isSafeRelativeUri(uri: string): boolean {
  if (!uri || uri.length > 512) return false
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(uri)) return false // http:, file:, data:, C:
  if (uri.startsWith('/') || uri.startsWith('\\') || uri.startsWith('//')) return false
  let decoded: string
  try {
    decoded = decodeURIComponent(uri)
  } catch {
    return false
  }
  if (decoded.includes('\0')) return false
  const parts = decoded.split(/[\\/]/)
  return !parts.some((p) => p === '..')
}
