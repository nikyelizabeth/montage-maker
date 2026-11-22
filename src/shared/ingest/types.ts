/**
 * Verified card offload — shared types and pure logic (no fs, no electron).
 * Contract: planning/reports/IX-contract.md (IN-offload). The source card is only ever READ.
 */

export type OrganiseMode = 'none' | 'day' | 'camera-day-reel'

export interface OffloadFile {
  /** Path relative to the source root, forward slashes. */
  rel: string
  size: number
  mtimeMs: number
}

export interface OffloadManifest {
  version: 1
  source: string
  createdAt: string
  files: OffloadFile[]
  totalBytes: number
}

export type FileStatus =
  | 'verified' //       copied and re-read from the destination: checksum equals the source's
  | 'already-there' //  destination already had an identical file (checksum equal), nothing written
  | 'mismatch' //       destination read back differently; our partial copy was removed
  | 'exists-different' // a different file already sits at the destination path; left untouched
  | 'missing-dest' //   destination not reachable / not writable
  | 'source-error' //   source file unreadable or changed while copying
  | 'cancelled' //      stopped before this file finished; our partial copy was removed
  | 'error'

export interface FileResult {
  rel: string
  size: number
  sha256: string | null
  /** Per destination index. */
  dest: { status: FileStatus; path: string | null; detail?: string }[]
}

export interface OffloadReport {
  version: 1
  source: string
  destinations: string[]
  startedAt: string
  finishedAt: string
  organise: OrganiseMode
  camera: string | null
  cancelled: boolean
  /** Set when the whole run was refused or aborted before any copy. */
  refused: string | null
  files: FileResult[]
  totals: { files: number; bytes: number; verified: number; failed: number; cancelled: number }
  /** True only when every file is verified on EVERY destination. */
  allVerified: boolean
  /** Source media is never deleted; recorded so the report says so explicitly. */
  sourceUntouched: true
}

/** Extensions treated as camera media; everything else on the card (thumbnails, XML sidecars) is skipped. */
const MEDIA_EXT = new Set([
  'mp4', 'mov', 'm4v', 'mxf', 'mts', 'm2ts', 'avi', 'mkv', 'braw', 'r3d', 'crm', 'dng',
  'wav', 'bwf', 'mp3', 'aif', 'aiff', 'flac',
  'jpg', 'jpeg', 'png', 'heic', 'cr2', 'cr3', 'arw', 'nef', 'raf', 'orf', 'rw2'
])

export function isMediaName(name: string): boolean {
  const i = name.lastIndexOf('.')
  return i > 0 && MEDIA_EXT.has(name.slice(i + 1).toLowerCase())
}

const pad = (n: number): string => String(n).padStart(2, '0')

/** Local calendar day of the file's modified time (cards store local time). */
export function dayFolder(mtimeMs: number): string {
  const d = new Date(mtimeMs)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

const safeSeg = (s: string): string => s.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').replace(/[. ]+$/, '').trim()

/**
 * Relative destination path for a source file. No second library graph: only folders from information
 * that is already on the card (modified day, the folder the clip was in) plus an optional camera label.
 */
export function organisedPath(f: OffloadFile, mode: OrganiseMode, camera: string | null): string {
  if (mode === 'none') return f.rel
  const parts = f.rel.split('/')
  const name = parts[parts.length - 1]!
  const reel = parts.length > 1 ? safeSeg(parts[parts.length - 2]!) : ''
  const out: string[] = []
  if (mode === 'camera-day-reel') {
    const cam = camera ? safeSeg(camera) : ''
    if (cam) out.push(cam)
  }
  out.push(dayFolder(f.mtimeMs))
  if (mode === 'camera-day-reel' && reel) out.push(reel)
  out.push(name)
  return out.join('/')
}

/** Eject may be offered only after a run that verified every file on every destination. */
export function ejectAllowed(r: OffloadReport): boolean {
  return !r.cancelled && !r.refused && r.files.length > 0 && r.allVerified
}

export function summariseReport(r: OffloadReport): string {
  const t = r.totals
  const lines: string[] = []
  lines.push(`Card offload report`)
  lines.push(`Source: ${r.source} (read only; nothing on it was changed or deleted)`)
  lines.push(`Destinations: ${r.destinations.join(' | ') || '(none)'}`)
  lines.push(`Started: ${r.startedAt}  Finished: ${r.finishedAt}`)
  if (r.refused) lines.push(`Not started: ${r.refused}`)
  if (r.cancelled) lines.push(`Cancelled: partial copies were removed; files that already finished stay verified.`)
  lines.push(`Files: ${t.files}, verified on all destinations: ${t.verified}, failed: ${t.failed}, cancelled: ${t.cancelled}`)
  lines.push(r.allVerified ? 'Result: every file was copied and checked against the source (SHA-256).' : 'Result: NOT fully verified. Do not clear the card.')
  for (const f of r.files) {
    r.destinations.forEach((d, i) => {
      const x = f.dest[i]
      if (!x || x.status === 'verified' || x.status === 'already-there') return
      lines.push(`  ${f.rel} -> ${d}: ${x.status}${x.detail ? ` (${x.detail})` : ''}`)
    })
  }
  return lines.join('\n') + '\n'
}

export function computeTotals(files: FileResult[], nDest: number): OffloadReport['totals'] {
  let verified = 0
  let failed = 0
  let cancelled = 0
  let bytes = 0
  for (const f of files) {
    bytes += f.size
    const ok = nDest > 0 && f.dest.length === nDest && f.dest.every((d) => d.status === 'verified' || d.status === 'already-there')
    if (ok) verified++
    else if (f.dest.some((d) => d.status === 'cancelled')) cancelled++
    else failed++
  }
  return { files: files.length, bytes, verified, failed, cancelled }
}
