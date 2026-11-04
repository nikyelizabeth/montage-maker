/**
 * Source-media player, pure rules (MP-1). No Electron or DOM here, so the same rules serve the docked player, the detached
 * window and the main process (which validates what a window asks for). The player plays originals; it never touches the
 * montage Preview, its clock or the project playhead.
 */

export type PlayerKind = 'video' | 'audio' | 'gif' | 'image'

const VIDEO = new Set(['mp4', 'm4v', 'mov', 'mkv', 'webm', 'avi', 'wmv', 'mpg', 'mpeg', 'ts', 'm2ts', 'mts', '3gp', 'flv', 'ogv'])
const AUDIO = new Set(['mp3', 'wav', 'flac', 'm4a', 'aac', 'ogg', 'oga', 'opus', 'wma', 'aif', 'aiff', 'mka'])
const IMAGE = new Set(['jpg', 'jpeg', 'png', 'bmp', 'webp', 'avif', 'tif', 'tiff', 'heic', 'heif', 'ico', 'svg'])

/** What a file is played as, from its extension (an animated WebP is an image that animates by itself). */
export function playerKind(file: string): PlayerKind | null {
  const ext = /\.([a-z0-9]{1,5})$/i.exec(file)?.[1]?.toLowerCase()
  if (!ext) return null
  if (ext === 'gif') return 'gif'
  if (VIDEO.has(ext)) return 'video'
  if (AUDIO.has(ext)) return 'audio'
  if (IMAGE.has(ext)) return 'image'
  return null
}

export interface PlayerItem {
  /** A file path, or a protected Library path (`mmlib:…`); the media protocol decrypts it only in an unlocked session. */
  path: string
  /** What to show as the name (a Library title, or the file name). */
  title: string
  kind: PlayerKind
}

/** What the info / properties panel shows about a plain file (never read for protected items). */
export interface PlayerProbe {
  width: number
  height: number
  duration: number | null
  videoCodec: string | null
  audioCodec: string | null
  fps: number | null
  alpha: boolean
  /** File facts, from the file system. */
  size: number | null
  modified: number | null
  folder: string | null
}

/** 1.4 MB, 812 KB. */
export function formatBytes(n: number): string {
  if (!Number.isFinite(n) || n < 0) return ''
  if (n < 1024) return `${n} B`
  const units = ['KB', 'MB', 'GB', 'TB']
  let v = n / 1024
  let i = 0
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024
    i++
  }
  return `${v >= 100 ? Math.round(v) : Math.round(v * 10) / 10} ${units[i]}`
}

export const MAX_QUEUE = 500

export const baseName = (p: string): string => p.replace(/[\\/]+$/, '').split(/[\\/]/).pop() || p

/** Validates a queue that arrives over IPC; anything unusable is dropped. */
export function parsePlayerQueue(raw: unknown): { items: PlayerItem[]; index: number } | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as { items?: unknown; index?: unknown }
  if (!Array.isArray(r.items)) return null
  const items: PlayerItem[] = []
  for (const x of r.items.slice(0, MAX_QUEUE)) {
    if (!x || typeof x !== 'object') continue
    const o = x as { path?: unknown; title?: unknown }
    if (typeof o.path !== 'string' || !o.path || o.path.length > 4096 || /^[a-z][a-z0-9+.-]+:\/\/(?!local\/)/i.test(o.path)) continue
    const kind = playerKind(o.path)
    if (!kind) continue
    items.push({ path: o.path, title: typeof o.title === 'string' && o.title ? o.title.slice(0, 300) : baseName(o.path), kind })
  }
  if (!items.length) return null
  const i = typeof r.index === 'number' && Number.isInteger(r.index) ? r.index : 0
  return { items, index: Math.min(Math.max(i, 0), items.length - 1) }
}

/** Queue for a clicked item: every playable item of the list, starting at the clicked one. */
export function queueFrom(all: { path?: string | null; title?: string }[], clickedPath: string): { items: PlayerItem[]; index: number } | null {
  const items: PlayerItem[] = []
  let index = 0
  for (const a of all) {
    if (!a.path) continue
    const kind = playerKind(a.path)
    if (!kind) continue
    if (a.path === clickedPath && !items.some((x) => x.path === clickedPath)) index = items.length
    items.push({ path: a.path, title: a.title || baseName(a.path), kind })
  }
  return items.length ? { items: items.slice(0, MAX_QUEUE), index: Math.min(index, MAX_QUEUE - 1) } : null
}

/** Queue for files chosen in a dialog (unplayable types are skipped). */
export function playerQueueOf(paths: string[]): { items: PlayerItem[]; index: number } | null {
  return paths.length ? queueFrom(paths.map((p) => ({ path: p })), paths[0]) : null
}

export const SPEEDS: readonly number[] = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 4]

/** The next slower (-1) or faster (+1) speed in the list; stays at the ends. */
export function stepSpeed(current: number, dir: -1 | 1): number {
  let best = 0
  for (let i = 0; i < SPEEDS.length; i++) if (Math.abs(SPEEDS[i] - current) < Math.abs(SPEEDS[best] - current)) best = i
  return SPEEDS[Math.min(Math.max(best + dir, 0), SPEEDS.length - 1)]
}

/** Neighbour in the queue, or null at the ends (the player stops rather than wrapping). */
export function neighbour(index: number, count: number, dir: -1 | 1): number | null {
  const n = index + dir
  return n >= 0 && n < count ? n : null
}

export const clamp = (v: number, lo: number, hi: number): number => Math.min(Math.max(v, lo), hi)

/** A seek position kept inside the media (NaN and Infinity, which streams report, count as unknown: 0). */
export function seekTarget(t: number, duration: number): number {
  if (!Number.isFinite(t)) return 0
  return Number.isFinite(duration) && duration > 0 ? clamp(t, 0, duration) : Math.max(0, t)
}

/** 0:05, 12:34, 1:02:03. */
export function formatClock(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00'
  const s = Math.floor(sec)
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const r = s % 60
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}` : `${m}:${String(r).padStart(2, '0')}`
}

export type FitMode = 'fit' | 'fill' | 'zoom'
export const ZOOM_MIN = 1
export const ZOOM_MAX = 8

export const stepZoom = (z: number, dir: -1 | 1): number => clamp(Math.round(z * (dir > 0 ? 1.25 : 0.8) * 100) / 100, ZOOM_MIN, ZOOM_MAX)

/** Pan limited so the zoomed picture always covers the view (no empty edge can be dragged in). */
export function clampPan(pan: { x: number; y: number }, zoom: number, box: { w: number; h: number }): { x: number; y: number } {
  const mx = (box.w * (zoom - 1)) / 2
  const my = (box.h * (zoom - 1)) / 2
  return { x: clamp(pan.x, -mx, mx), y: clamp(pan.y, -my, my) }
}

/** The text for a failed `<video>`/`<audio>`/`<img>` (MediaError codes: 1 aborted, 2 network, 3 decode, 4 not supported). */
export function describeMediaError(code: number | undefined, kind: PlayerKind, protectedItem: boolean): string {
  if (code === 4 || code === undefined) {
    return kind === 'image' || kind === 'gif'
      ? 'This picture can’t be shown: the file is missing, damaged or in a format this player does not support.'
      : protectedItem
        ? 'This item can’t be played. It may be damaged, in an unsupported format, or its folder may be locked.'
        : 'This file can’t be played: it is missing, or its format or codec is not supported here.'
  }
  if (code === 3) return 'The file looks damaged: playback stopped because it could not be decoded.'
  if (code === 2) return 'The file could not be read (it may have been moved, or its drive is not connected).'
  return 'Playback was interrupted.'
}

/** Commands the player answers to while it is open (their ids and keys are declared in `commands.ts`). */
export const PLAYER_COMMAND_IDS: readonly string[] = [
  'player.playPause', 'player.stop', 'player.next', 'player.previous', 'player.seekBack', 'player.seekForward', 'player.stepBack', 'player.stepForward',
  'player.slower', 'player.faster', 'player.mute', 'player.volumeUp', 'player.volumeDown', 'player.loop', 'player.fullscreen', 'player.fit', 'player.zoomIn', 'player.zoomOut',
  'player.info', 'player.detach', 'player.close',
  // Editing actions (MP-2), run by the editor through its usual operations.
  'player.markIn', 'player.markOut', 'player.addToProject', 'player.assignToPanel', 'player.openInSplit', 'player.captureFrame', 'player.setThumbnail',
  'player.addToLibrary', 'player.showInLibrary', 'player.showInProjectMedia', 'player.properties'
]
