import { randomUUID } from 'node:crypto'
import { opendir, stat } from 'node:fs/promises'
import path from 'node:path'
import { probeMedia } from './ffmpeg'
import { imageMeta, sharpInput } from './images'
import { webpAnimation } from './animatedWebp'
import { COLOR_VERSION, hdrField, needsColorProbe } from './hdr'
import { getMeta, putMeta, type CachedKind, type MetaEntry } from './metaCache'
import { scheduler } from './scheduler'
import { kindFromFrames } from '../shared/stillGif'
import { isProtectedPath } from '../shared/library'
import {
  AUDIO_EXTS,
  GIF_EXTS,
  IMAGE_EXTS,
  MODEL3D_EXTS,
  VIDEO_EXTS,
  type AudioTrack,
  type MediaItem,
  type ScanPage,
  type ScanProgress,
  type ScanSummary
} from '../shared/types'

/** Folders containing this file are app outputs and are never scanned as input. */
export const OUTPUT_MARKER = '.montage-maker-output'

const SKIP_DIRS = new Set(['$recycle.bin', 'system volume information', 'node_modules'])
const MAX_INFLIGHT = 64
const PAGE_SIZE = 400
const FLUSH_MS = 250
const MAX_SKIPPED_LISTED = 500

export function classify(file: string): CachedKind | null {
  const ext = path.extname(file).toLowerCase()
  if (IMAGE_EXTS.includes(ext)) return 'image'
  if (GIF_EXTS.includes(ext)) return 'gif'
  if (VIDEO_EXTS.includes(ext)) return 'video'
  if (AUDIO_EXTS.includes(ext)) return 'audio'
  if ((MODEL3D_EXTS as readonly string[]).includes(ext)) return 'model3d'
  return null
}

const norm = (p: string): string => path.resolve(p).toLowerCase().replace(/[\\/]+$/, '')

interface Found {
  file: string
  root?: string
}

/** Depth-first walk in name order, yielding files as directories are read. */
async function* walk(paths: string[], recursive: boolean, exclude: string[], signal: AbortSignal): AsyncGenerator<Found> {
  const excluded = exclude.map(norm)
  const isExcluded = (dir: string): boolean => {
    const d = norm(dir)
    return excluded.some((x) => d === x || d.startsWith(x + path.sep))
  }

  async function* dir(p: string, root: string): AsyncGenerator<Found> {
    if (signal.aborted || isExcluded(p)) return
    const names: { name: string; isDir: boolean }[] = []
    try {
      const handle = await opendir(p)
      for await (const e of handle) names.push({ name: e.name, isDir: e.isDirectory() })
    } catch {
      return
    }
    // Output folders are skipped when found inside a scanned folder, not when picked directly.
    if (p !== root && names.some((n) => n.name === OUTPUT_MARKER)) return
    names.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
    for (const n of names) {
      if (signal.aborted) return
      const full = path.join(p, n.name)
      if (n.isDir) {
        const lower = n.name.toLowerCase()
        if (recursive && !n.name.startsWith('.') && !SKIP_DIRS.has(lower)) yield* dir(full, root)
      } else if (!n.name.startsWith('.')) {
        yield { file: full, root }
      }
    }
  }

  for (const p of paths) {
    const info = await stat(p).catch(() => null)
    if (!info) continue
    if (info.isDirectory()) yield* dir(p, p)
    else yield { file: p }
  }
}

async function probeFile(file: string, kind: CachedKind, signal: AbortSignal, noCache = false): Promise<{ meta: MetaEntry; cached: boolean; size: number; mtime: number } | null> {
  const info = await stat(file).catch(() => null)
  if (!info) return null
  const size = info.size
  const mtime = Math.round(info.mtimeMs)
  const hit = noCache ? null : await getMeta(file, size, mtime)
  if (hit && !needsColorProbe(hit) && !(hit.kind === 'gif' && hit.frames === undefined) && !(hit.kind === 'image' && hit.frames === undefined && path.extname(file).toLowerCase() === '.webp')) return { meta: hit, cached: true, size, mtime }

  const meta = await scheduler.run({ lane: 'probe', priority: 'normal', memMB: kind === 'image' ? 20 : 30 }, async (): Promise<MetaEntry> => {
    const base = { size, mtime, kind, duration: null, width: 0, height: 0, orientation: 1, hasAudio: false, hasAlpha: false }
    try {
      // A 3D model has no video/audio stream to probe; it is a still, sized when placed as a layer.
      if (kind === 'model3d') return base
      if (kind === 'image') {
        if (path.extname(file).toLowerCase() === '.webp') {
          // An animated WebP plays like an animated GIF (its video copy is made on first use); one frame is a still.
          const a = await webpAnimation(await sharpInput(file))
          if (a) return { ...base, kind: 'gif', frames: a.frames, duration: a.duration, width: a.width, height: a.height, hasAlpha: a.hasAlpha, colorV: COLOR_VERSION }
          const s = await imageMeta(file)
          return { ...base, width: s.width, height: s.height, orientation: s.orientation, hasAlpha: s.hasAlpha, frames: 1 }
        }
        const m = await imageMeta(file)
        return { ...base, width: m.width, height: m.height, orientation: m.orientation, hasAlpha: m.hasAlpha }
      }
      const p = await probeMedia(file, signal)
      const failed = kind === 'audio' ? !p.hasAudio || !p.duration : !p.hasVideo
      if (!failed && kindFromFrames(kind, p.frames) === 'image') {
        // A one-frame GIF is a still picture: read like a photo.
        const m = await imageMeta(file)
        return { ...base, kind: 'image', width: m.width, height: m.height, orientation: m.orientation, hasAlpha: m.hasAlpha, frames: 1 }
      }
      return { ...base, ...(p.frames ? { frames: p.frames } : {}), duration: p.duration, width: p.width, height: p.height, hasAudio: p.hasAudio, failed: failed || undefined, codec: p.videoCodec ?? undefined, ...(p.color ? { color: p.color } : {}), ...(kind === 'video' || kind === 'gif' ? { colorV: COLOR_VERSION } : {}) }
    } catch (err) {
      if (signal.aborted) throw err
      return { ...base, failed: true }
    }
  }, signal)
  if (!noCache) await putMeta(file, meta)
  return { meta, cached: false, size, mtime }
}

export interface ScanCallbacks {
  onProgress: (p: ScanProgress) => void
  onPage: (p: ScanPage) => void
}

/**
 * Walks the given files/folders and reads metadata with bounded concurrency.
 * Results are delivered in folder order, in pages, rather than as one big payload.
 * `noCache` keeps what's read out of the shared metadata cache (imports into protected folders).
 */
export async function scanPaths(
  scanId: number,
  paths: string[],
  recursive: boolean,
  exclude: string[],
  signal: AbortSignal,
  cb: ScanCallbacks,
  noCache = false
): Promise<ScanSummary> {
  const started = Date.now()
  const stats = { found: 0, probed: 0, cached: 0, added: 0, audio: 0, skipped: 0, failed: 0 }
  const skipped: string[] = []
  const skip = (file: string): void => {
    stats.skipped++
    if (skipped.length < MAX_SKIPPED_LISTED) skipped.push(file)
  }

  // Ordered emission: results land in `slots` and are released as a contiguous prefix.
  const slots = new Map<number, MediaItem | AudioTrack | null>()
  let nextSeq = 0
  let emitSeq = 0
  let pageMedia: MediaItem[] = []
  let pageAudio: AudioTrack[] = []

  const flushPage = (): void => {
    if (!pageMedia.length && !pageAudio.length) return
    cb.onPage({ scanId, media: pageMedia, audio: pageAudio })
    pageMedia = []
    pageAudio = []
  }
  const release = (): void => {
    while (slots.has(emitSeq)) {
      const r = slots.get(emitSeq)!
      slots.delete(emitSeq++)
      if (!r) continue
      if ('kind' in r) pageMedia.push(r)
      else pageAudio.push(r)
      if (pageMedia.length + pageAudio.length >= PAGE_SIZE) flushPage()
    }
  }
  const progress = (done = false): void =>
    cb.onProgress({ scanId, ...stats, done, cancelled: signal.aborted, elapsed: (Date.now() - started) / 1000 })
  const timer = setInterval(() => {
    flushPage()
    progress()
  }, FLUSH_MS)

  const inflight = new Set<Promise<void>>()
  try {
    for await (const { file, root } of walk(paths, recursive, exclude, signal)) {
      stats.found++
      const kind = classify(file)
      if (!kind) {
        skip(file)
        continue
      }
      const seq = nextSeq++
      const task = probeFile(file, kind, signal, noCache)
        .then((r) => {
          stats.probed++
          if (r?.cached) stats.cached++
          if (!r || r.meta.failed) {
            if (r) stats.failed++
            skip(file)
            slots.set(seq, null)
            return
          }
          const { meta } = r
          const kind = meta.kind
          const name = path.basename(file)
          if (kind === 'audio') {
            stats.audio++
            slots.set(seq, { id: randomUUID(), path: file, name, duration: meta.duration ?? 0, size: r.size, mtime: r.mtime })
          } else {
            stats.added++
            slots.set(seq, {
              id: randomUUID(),
              path: file,
              name,
              kind,
              naturalDuration: kind === 'image' || kind === 'model3d' ? null : meta.duration,
              width: meta.width,
              height: meta.height,
              durationOverride: null,
              filter: 'inherit',
              panels: [],
              size: r.size,
              mtime: r.mtime,
              orientation: meta.orientation,
              hasAudio: meta.hasAudio,
              root,
              ...hdrField(meta.color)
            })
          }
        })
        .catch(() => {
          slots.set(seq, null)
        })
        .finally(() => {
          inflight.delete(task)
          release()
        })
      inflight.add(task)
      if (inflight.size >= MAX_INFLIGHT) await Promise.race(inflight)
    }
    await Promise.all(inflight)
    release()
    flushPage()
  } finally {
    clearInterval(timer)
  }
  progress(true)
  return { scanId, added: stats.added, audio: stats.audio, skipped, skippedCount: stats.skipped, cancelled: signal.aborted }
}

/** Finds which of the given paths no longer exist (checked in small batches). */
export async function findMissing(paths: string[]): Promise<string[]> {
  const missing: string[] = []
  // Protected Library items aren't files on disk; the Library tracks them (and locked isn't missing).
  const files = paths.filter((p) => !isProtectedPath(p))
  for (let i = 0; i < files.length; i += 64) {
    const batch = files.slice(i, i + 64)
    const results = await Promise.all(batch.map((p) => stat(p).then((s) => s.isFile(), () => false)))
    results.forEach((ok, j) => !ok && missing.push(batch[j]))
  }
  return missing
}

/**
 * Which of these GIF files are single-frame stills (items saved before stills were told apart keep
 * kind 'gif'). Answers from the metadata cache; unknown files are probed once.
 */
export async function findStillGifs(paths: string[], signal: AbortSignal = new AbortController().signal): Promise<string[]> {
  const stills: string[] = []
  const files = paths.filter((p) => !isProtectedPath(p))
  for (let i = 0; i < files.length; i += 16) {
    const batch = files.slice(i, i + 16)
    const metas = await Promise.all(batch.map((p) => probeFile(p, 'gif', signal).catch(() => null)))
    metas.forEach((r, j) => r && !r.meta.failed && r.meta.kind === 'image' && stills.push(batch[j]))
  }
  return stills
}

/** Matches missing files to files under `folder`: same name and size first, then a unique name. */
export async function relink(
  items: { id: string; path: string; size?: number }[],
  folder: string,
  signal: AbortSignal
): Promise<{ id: string; from: string; to: string | null; how: 'name+size' | 'name' | null }[]> {
  const wanted = new Set(items.map((it) => path.basename(it.path).toLowerCase()))
  const byName = new Map<string, { file: string; size: number }[]>()
  for await (const { file } of walk([folder], true, [], signal)) {
    const key = path.basename(file).toLowerCase()
    if (!wanted.has(key)) continue
    const size = (await stat(file).catch(() => null))?.size ?? -1
    byName.set(key, [...(byName.get(key) ?? []), { file, size }])
  }
  return items.map((it) => {
    const candidates = byName.get(path.basename(it.path).toLowerCase()) ?? []
    const exact = candidates.filter((c) => it.size != null && c.size === it.size)
    if (exact.length >= 1) return { id: it.id, from: it.path, to: exact[0].file, how: 'name+size' as const }
    if (candidates.length === 1) return { id: it.id, from: it.path, to: candidates[0].file, how: 'name' as const }
    return { id: it.id, from: it.path, to: null, how: null }
  })
}
