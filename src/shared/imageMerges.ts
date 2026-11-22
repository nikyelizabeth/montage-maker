/**
 * Image Studio photo merges (IMG-merges / IM-10). Pure: no I/O, no Electron.
 * Modes: panorama (horizontal stitch), HDR (exposure fusion), focus stack.
 * Licence-clean only: first-party + already-shipped sharp/libvips. No GPL/AGPL; no Lensfun; no network.
 */
import { IMAGE_STUDIO_EXPORT_FORMATS, type ImageExportFormat } from './imageStudio'

export const IMAGE_MERGE_MODES = ['panorama', 'hdr', 'focus'] as const
export type ImageMergeMode = (typeof IMAGE_MERGE_MODES)[number]

export interface ImageMergeModeInfo {
  id: ImageMergeMode
  label: string
  hint: string
  /** When false, UI shows the honest unavailable reason (never silently pulls GPL). */
  available: boolean
  unavailableReason?: string
  minSources: number
  maxSources: number
}

/**
 * Licence ledger (IMG-merges cp1). Verified against contract candidates; no new npm deps.
 * Forbidden (never ship): Hugin / enblend / libpano13 (GPL), paid stitch SDKs, cloud merge APIs, Lensfun until LEGAL-lensfun.
 */
export const IMAGE_MERGE_LICENCE_TABLE: readonly {
  candidate: string
  licence: string
  fit: string
  verdict: 'shipped' | 'preferred' | 'deferred' | 'forbidden'
}[] = [
  {
    candidate: 'sharp / libvips (already shipped)',
    licence: 'Apache-2.0 / LGPL via dynamic sharp bundling',
    fit: 'Decode/encode + resize for all three modes',
    verdict: 'shipped'
  },
  {
    candidate: 'First-party TypeScript exposure fusion + Laplacian focus + horizontal panorama',
    licence: 'MIT (ours)',
    fit: 'HDR + focus + strip panorama without native extras',
    verdict: 'preferred'
  },
  {
    candidate: 'OpenCV WASM / opencv.js',
    licence: 'Apache-2.0',
    fit: 'Automatic feature-match warp for panorama',
    verdict: 'deferred'
  },
  {
    candidate: 'Hugin / enblend / libpano13',
    licence: 'GPL',
    fit: 'Classic panorama',
    verdict: 'forbidden'
  },
  {
    candidate: 'Lensfun',
    licence: 'LGPL lib + CC-BY-SA DB',
    fit: 'Lens correct before stitch',
    verdict: 'deferred'
  },
  {
    candidate: 'Paid stitch SDKs / cloud merge APIs',
    licence: 'Proprietary / network',
    fit: '—',
    verdict: 'forbidden'
  }
]

/** All three modes available via first-party + sharp (OpenCV auto-warp stays deferred). */
export const IMAGE_MERGE_MODE_INFO: readonly ImageMergeModeInfo[] = [
  {
    id: 'panorama',
    label: 'Panorama',
    hint: 'Stitch overlapping stills left-to-right (horizontal). Sources stay untouched; the result is a new file.',
    available: true,
    minSources: 2,
    maxSources: 12
  },
  {
    id: 'hdr',
    label: 'HDR merge',
    hint: 'Blend exposure brackets with exposure fusion. Sources stay untouched; the result is a new file.',
    available: true,
    minSources: 2,
    maxSources: 9
  },
  {
    id: 'focus',
    label: 'Focus stack',
    hint: 'Keep the sharpest regions from a focus bracket. Sources stay untouched; the result is a new file.',
    available: true,
    minSources: 2,
    maxSources: 16
  }
]

export function imageMergeModeInfo(id: unknown): ImageMergeModeInfo | null {
  return IMAGE_MERGE_MODE_INFO.find((m) => m.id === id) ?? null
}

export function cleanImageMergeMode(raw: unknown): ImageMergeMode | null {
  return (IMAGE_MERGE_MODES as readonly unknown[]).includes(raw) ? (raw as ImageMergeMode) : null
}

export interface ImageMergeRequestClean {
  mode: ImageMergeMode
  sources: string[]
  dest: string
  format: ImageExportFormat
}

/** Hostile-input cleaner for enqueue. Drops empty paths; keeps first N unique sources. */
export function cleanImageMergeRequest(raw: unknown): { ok: true; value: ImageMergeRequestClean } | { ok: false; reason: string } {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const mode = cleanImageMergeMode(o.mode)
  if (!mode) return { ok: false, reason: 'Choose panorama, HDR merge or focus stack.' }
  const info = imageMergeModeInfo(mode)!
  if (!info.available) {
    return { ok: false, reason: info.unavailableReason ?? 'This merge is unavailable (licence).' }
  }
  const list = Array.isArray(o.sources) ? o.sources : []
  const seen = new Set<string>()
  const sources: string[] = []
  for (const s of list) {
    if (typeof s !== 'string' || !s || seen.has(s)) continue
    seen.add(s)
    sources.push(s)
    if (sources.length >= info.maxSources) break
  }
  if (sources.length < info.minSources) {
    return { ok: false, reason: `${info.label} needs at least ${info.minSources} pictures.` }
  }
  if (typeof o.dest !== 'string' || !o.dest) return { ok: false, reason: 'Choose where to save the new picture.' }
  const format = (IMAGE_STUDIO_EXPORT_FORMATS as readonly unknown[]).includes(o.format)
    ? (o.format as ImageExportFormat)
    : 'jpeg'
  return { ok: true, value: { mode, sources, dest: o.dest, format } }
}

/** True when the candidate table forbids this string (tests pin GPL refuse). */
export function imageMergeLicenceForbids(name: string): boolean {
  const row = IMAGE_MERGE_LICENCE_TABLE.find((r) => r.candidate.toLowerCase().includes(name.toLowerCase()))
  return row?.verdict === 'forbidden'
}
