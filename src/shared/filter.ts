import { matchesWords } from './titles'
import { GIF_EXTS, IMAGE_EXTS, MODEL3D_EXTS, VIDEO_EXTS, type MediaItem, type MediaKind } from './types'

export interface LibraryFilter {
  kinds: MediaKind[]
  /** Lowercase extensions with the dot, e.g. ".heic"; empty means any. */
  exts: string[]
  text: string
  /** Seconds; applies to items with a natural length (GIFs and videos). */
  minDuration: number | null
  maxDuration: number | null
  minWidth: number | null
  maxWidth: number | null
  minHeight: number | null
  maxHeight: number | null
  /** Megabytes. */
  minSizeMB: number | null
  maxSizeMB: number | null
  missingOnly: boolean
}

export const EMPTY_FILTER: LibraryFilter = {
  kinds: [],
  exts: [],
  text: '',
  minDuration: null,
  maxDuration: null,
  minWidth: null,
  maxWidth: null,
  minHeight: null,
  maxHeight: null,
  minSizeMB: null,
  maxSizeMB: null,
  missingOnly: false
}

export const extOf = (p: string): string => {
  const i = p.lastIndexOf('.')
  return i >= 0 && i > Math.max(p.lastIndexOf('/'), p.lastIndexOf('\\')) ? p.slice(i).toLowerCase() : ''
}

export function classifyPath(p: string): MediaKind | null {
  const ext = extOf(p)
  if (GIF_EXTS.includes(ext)) return 'gif'
  if (IMAGE_EXTS.includes(ext)) return 'image'
  if (VIDEO_EXTS.includes(ext)) return 'video'
  if ((MODEL3D_EXTS as readonly string[]).includes(ext)) return 'model3d'
  return null
}

export function isFilterActive(f: LibraryFilter): boolean {
  return (
    f.kinds.length > 0 ||
    f.exts.length > 0 ||
    f.text.trim() !== '' ||
    f.missingOnly ||
    [f.minDuration, f.maxDuration, f.minWidth, f.maxWidth, f.minHeight, f.maxHeight, f.minSizeMB, f.maxSizeMB].some(
      (v) => v != null
    )
  )
}

/** What the matcher reads: library media, or Convert's audio files (which no kind filter selects). */
export type Matchable = Pick<MediaItem, 'path' | 'name' | 'title' | 'missing' | 'naturalDuration' | 'width' | 'height' | 'size'> & { kind: string }

/** Builds a predicate once so filtering thousands of items stays a single cheap pass. */
export function makeMatcher<T extends Matchable = MediaItem>(f: LibraryFilter): (m: T) => boolean {
  if (!isFilterActive(f)) return () => true
  const kinds = new Set<string>(f.kinds)
  const exts = new Set(f.exts)
  const words = f.text.toLowerCase().split(/\s+/).filter(Boolean)
  const inRange = (v: number | null | undefined, lo: number | null, hi: number | null): boolean => {
    if (lo == null && hi == null) return true
    if (v == null) return false
    return (lo == null || v >= lo) && (hi == null || v <= hi)
  }
  const mb = (bytes: number | undefined): number | null => (bytes == null ? null : bytes / 1e6)
  return (m) =>
    (!kinds.size || kinds.has(m.kind)) &&
    (!exts.size || exts.has(extOf(m.path))) &&
    (!f.missingOnly || !!m.missing) &&
    matchesWords(words, m) &&
    inRange(m.naturalDuration, f.minDuration, f.maxDuration) &&
    inRange(m.width, f.minWidth, f.maxWidth) &&
    inRange(m.height, f.minHeight, f.maxHeight) &&
    inRange(mb(m.size), f.minSizeMB, f.maxSizeMB)
}
