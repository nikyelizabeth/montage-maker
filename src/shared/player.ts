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

/** A name for the header: a content-hash file name (32+ hex characters, as in the media cache) is never shown; the kind is named instead. */
export function displayTitle(title: string, kind: PlayerKind): string {
  const stem = title.replace(/\.[a-z0-9]{1,5}$/i, '')
  if (!/^[0-9a-f]{16,}$/i.test(stem) && !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(stem)) return title
  return kind === 'video' ? 'Untitled video' : kind === 'audio' ? 'Untitled audio' : kind === 'gif' ? 'Untitled GIF' : 'Untitled picture'
}

/** What the info / properties panel shows about a plain file (never read for protected items). */
export interface PlayerProbe {
  width: number
  height: number
  duration: number | null
  videoCodec: string | null
  audioCodec: string | null
  fps: number | null
  /** The average and declared frame rates differ: stepping is approximate. */
  vfr?: boolean
  alpha: boolean
  /** File facts, from the file system. */
  size: number | null
  modified: number | null
  folder: string | null
}

// ---- Audio and subtitle tracks (MP-3). Session-only: the choice is never stored. ----

export interface AudioTrack {
  /** The stream's index in the file (what ffmpeg maps). */
  index: number
  lang: string | null
  title: string | null
  codec: string
  channels: number | null
  isDefault: boolean
}

export interface SubtitleTrack {
  index: number
  lang: string | null
  title: string | null
  codec: string
  /** Text subtitles can be converted to WebVTT; bitmap ones (DVD, Blu-ray) can't. */
  text: boolean
  isDefault: boolean
}

export interface PlayerTracks {
  audio: AudioTrack[]
  subtitles: SubtitleTrack[]
  /** Sibling `.srt` / `.vtt` file names (same folder, same base name); never for protected items. */
  external: string[]
}

export const EMPTY_TRACKS: PlayerTracks = { audio: [], subtitles: [], external: [] }

const TEXT_SUBS = new Set(['subrip', 'srt', 'ass', 'ssa', 'mov_text', 'webvtt', 'text', 'subviewer', 'subviewer1', 'microdvd', 'jacosub', 'sami', 'realtext', 'stl', 'vplayer', 'pjs', 'mpl2', 'eia_608'])

const cleanTag = (v: unknown, max = 80): string | null => {
  if (typeof v !== 'string') return null
  const t = v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max)
  return t || null
}

/** Audio and subtitle streams from ffprobe's JSON (`-show_streams`). Anything malformed is skipped. */
export function parseStreams(json: unknown): { audio: AudioTrack[]; subtitles: SubtitleTrack[] } {
  const out = { audio: [] as AudioTrack[], subtitles: [] as SubtitleTrack[] }
  const list = (json as { streams?: unknown } | null)?.streams
  if (!Array.isArray(list)) return out
  for (const s of list) {
    if (!s || typeof s !== 'object') continue
    const o = s as { index?: unknown; codec_type?: unknown; codec_name?: unknown; channels?: unknown; tags?: Record<string, unknown>; disposition?: Record<string, unknown> }
    if (typeof o.index !== 'number' || !Number.isInteger(o.index) || o.index < 0) continue
    const lang = cleanTag(o.tags?.language ?? o.tags?.LANGUAGE, 12)
    const common = {
      index: o.index,
      lang: lang && lang !== 'und' ? lang.toLowerCase() : null,
      title: cleanTag(o.tags?.title ?? o.tags?.TITLE),
      codec: typeof o.codec_name === 'string' ? o.codec_name.slice(0, 40) : 'unknown',
      isDefault: o.disposition?.default === 1
    }
    if (o.codec_type === 'audio') out.audio.push({ ...common, channels: typeof o.channels === 'number' && o.channels > 0 ? o.channels : null })
    else if (o.codec_type === 'subtitle') out.subtitles.push({ ...common, text: TEXT_SUBS.has(common.codec) })
  }
  return out
}

const LANG_NAMES: Record<string, string> = {
  eng: 'English', en: 'English', fre: 'French', fra: 'French', fr: 'French', ger: 'German', deu: 'German', de: 'German', spa: 'Spanish', es: 'Spanish',
  ita: 'Italian', it: 'Italian', por: 'Portuguese', pt: 'Portuguese', jpn: 'Japanese', ja: 'Japanese', kor: 'Korean', ko: 'Korean', chi: 'Chinese', zho: 'Chinese',
  zh: 'Chinese', rus: 'Russian', ru: 'Russian', dut: 'Dutch', nld: 'Dutch', nl: 'Dutch', swe: 'Swedish', sv: 'Swedish', pol: 'Polish', pl: 'Polish'
}

/** Two-letter and three-letter language codes meet in one form, so "en" matches "eng". */
export function langKey(l: string | null | undefined): string | null {
  const base = (l ?? '').toLowerCase().split(/[-_]/)[0]
  const n = LANG_NAMES[base]
  return n ? n.toLowerCase() : base || null
}

const channelText = (n: number | null): string => (n === 1 ? 'mono' : n === 2 ? 'stereo' : n === 6 ? '5.1' : n === 8 ? '7.1' : n ? `${n} ch` : '')

/** "English · stereo · aac" / "Track 2". */
export function audioLabel(t: AudioTrack, n: number): string {
  const lang = t.lang ? (LANG_NAMES[t.lang] ?? t.lang.toUpperCase()) : null
  const name = [lang, t.title && t.title !== lang ? t.title : null].filter(Boolean).join(' – ')
  return [name || `Track ${n + 1}`, channelText(t.channels), t.codec].filter(Boolean).join(' · ')
}

export function subtitleLabel(t: SubtitleTrack, n: number): string {
  const lang = t.lang ? (LANG_NAMES[t.lang] ?? t.lang.toUpperCase()) : null
  const name = [lang, t.title && t.title !== lang ? t.title : null].filter(Boolean).join(' – ')
  return name || `Subtitles ${n + 1}`
}

/** The audio track to start with: the first matching a preferred language, else the file's default, else the first. Returns its stream index. */
export function pickDefaultAudio(tracks: AudioTrack[], preferred: readonly string[] = []): number | null {
  if (!tracks.length) return null
  for (const p of preferred) {
    const k = langKey(p)
    const hit = k && tracks.find((t) => langKey(t.lang) === k)
    if (hit) return hit.index
  }
  return (tracks.find((t) => t.isDefault) ?? tracks[0]).index
}

/** One entry of the subtitle menu. `id` is `off`, `s:<stream index>` or `f:<file name>`. */
export interface SubtitleOption {
  id: string
  label: string
  disabled?: boolean
  tip?: string
}

export const BITMAP_SUBS_TIP = 'Picture-based subtitles (DVD or Blu-ray) cannot be shown by this player.'

export function subtitleOptions(t: PlayerTracks): SubtitleOption[] {
  const opts: SubtitleOption[] = [{ id: 'off', label: 'Off' }]
  t.subtitles.forEach((s, n) =>
    opts.push(s.text ? { id: `s:${s.index}`, label: subtitleLabel(s, n) } : { id: `s:${s.index}`, label: `${subtitleLabel(s, n)} (not supported)`, disabled: true, tip: BITMAP_SUBS_TIP })
  )
  for (const f of t.external) opts.push({ id: `f:${f}`, label: `File: ${f}` })
  return opts
}

/** The next usable subtitle option after `current` (Off included, unsupported ones skipped), wrapping. Null when there is nothing but Off. */
export function cycleSubtitle(opts: SubtitleOption[], current: string): string | null {
  const usable = opts.filter((o) => !o.disabled)
  if (usable.length < 2) return null
  const i = usable.findIndex((o) => o.id === current)
  return usable[(i + 1) % usable.length].id
}

export type SubtitleRef = { kind: 'stream'; index: number } | { kind: 'file'; name: string }

/** A subtitle option id as a request, or null when it is not one (Off included). */
export function parseSubtitleRef(id: unknown): SubtitleRef | null {
  if (typeof id !== 'string') return null
  const s = /^s:(\d{1,4})$/.exec(id)
  if (s) return { kind: 'stream', index: Number(s[1]) }
  if (id.startsWith('f:')) {
    const name = id.slice(2)
    return isSubtitleFileName(name) ? { kind: 'file', name } : null
  }
  return null
}

/** A plain `.srt` / `.vtt` file name, no folders. */
export const isSubtitleFileName = (n: string): boolean => n.length > 0 && n.length < 256 && !/[\\/:\u0000-\u001f]/.test(n) && /\.(srt|vtt)$/i.test(n)

/** Sibling subtitle files of a media file: `name.srt`, `name.en.vtt` (same base name, same folder), sorted. */
export function siblingSubtitles(mediaName: string, folderNames: readonly string[]): string[] {
  const dot = mediaName.lastIndexOf('.')
  const base = (dot > 0 ? mediaName.slice(0, dot) : mediaName).toLowerCase()
  return folderNames
    .filter((n) => {
      if (!isSubtitleFileName(n)) return false
      const stem = n.slice(0, n.lastIndexOf('.')).toLowerCase()
      return stem === base || (stem.startsWith(`${base}.`) && stem.length - base.length <= 21)
    })
    .sort((a, b) => a.localeCompare(b))
}

export const MAX_SUBTITLE_BYTES = 2_000_000

/** SubRip (or already WebVTT) text as WebVTT. Null when it holds no cue at all. */
export function srtToVtt(text: string): string | null {
  let t = text.replace(/^﻿/, '').replace(/\r\n?/g, '\n')
  const isVtt = /^WEBVTT/.test(t)
  if (!isVtt) t = t.replace(/(\d{1,2}:\d{2}:\d{2}),(\d{1,3})/g, '$1.$2')
  t = t.replace(/\{\\[^}]*\}/g, '') // ASS override tags such as {\an8}
  if (!/\d{1,2}:\d{2}(?::\d{2})?[.,]\d{1,3}\s*-->\s*\d{1,2}:\d{2}(?::\d{2})?[.,]\d{1,3}/.test(t)) return null
  return isVtt ? t : `WEBVTT\n\n${t.trim()}\n`
}

export interface SubtitleCue {
  start: number
  end: number
  text: string
}

const stamp = (s: string): number | null => {
  const m = /^(?:(\d{1,2}):)?(\d{1,2}):(\d{2})[.,](\d{1,3})$/.exec(s.trim())
  return m ? Number(m[1] ?? 0) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4].padEnd(3, '0')) / 1000 : null
}

/** The cues of WebVTT text (what `srtToVtt` returns), in time order. Bad blocks are skipped; at most 20,000 cues. */
export function parseVtt(vtt: string): SubtitleCue[] {
  const cues: SubtitleCue[] = []
  for (const block of vtt.replace(/\r\n?/g, '\n').split(/\n{2,}/)) {
    const lines = block.split('\n')
    const at = lines.findIndex((l) => l.includes('-->'))
    if (at < 0 || at > 1) continue // NOTE / STYLE / header blocks have no timing line
    const m = /^(\S+)\s*-->\s*(\S+)/.exec(lines[at])
    const start = m ? stamp(m[1]) : null
    const end = m ? stamp(m[2]) : null
    const text = lines.slice(at + 1).join('\n').trim()
    if (start === null || end === null || end <= start || !text) continue
    cues.push({ start, end, text })
    if (cues.length >= 20_000) break
  }
  return cues.sort((a, b) => a.start - b.start)
}

export type SubtitleSize = 'S' | 'M' | 'L'
export const SUBTITLE_SIZES: readonly SubtitleSize[] = ['S', 'M', 'L']
/** Cue text size as a share of the picture height (CSS `::cue`, in em of the player's font). */
export const subtitleScale = (s: SubtitleSize): number => (s === 'S' ? 0.85 : s === 'L' ? 1.6 : 1.2)

/** The tooltip for the track menus when there is nothing to choose, or null when they should show. */
export function trackMenuReason(kind: 'audio' | 'subtitles', t: PlayerTracks, protectedItem: boolean): string | null {
  if (protectedItem) return 'Track selection is not available for protected items: their files are never opened outside the protected viewer.'
  if (kind === 'audio') return t.audio.length > 1 ? null : 'This file has only one audio track.'
  return t.subtitles.length + t.external.length > 0 ? null : 'No subtitles found in this file or next to it.'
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

// ---- Queue management (MP-3). Session-only: nothing here is stored. ----

export interface PlayerQueueState {
  items: PlayerItem[]
  index: number
}

/** The wanted items as player items (unplayable types and missing paths are skipped). */
export function playableItems(all: { path?: string | null; title?: string }[]): PlayerItem[] {
  const out: PlayerItem[] = []
  for (const a of all) {
    if (!a.path) continue
    const kind = playerKind(a.path)
    if (kind) out.push({ path: a.path, title: a.title || baseName(a.path), kind })
  }
  return out
}

/** Adds items at the end ("Add to queue") or right after the current one ("Play next"). The cap holds; the current item stays current. */
export function enqueueItems(q: PlayerQueueState | null, add: PlayerItem[], where: 'end' | 'next'): { queue: PlayerQueueState | null; added: number } {
  if (!add.length) return { queue: q, added: 0 }
  if (!q || !q.items.length) {
    const items = add.slice(0, MAX_QUEUE)
    return { queue: { items, index: 0 }, added: items.length }
  }
  const room = Math.max(0, MAX_QUEUE - q.items.length)
  const take = add.slice(0, room)
  if (!take.length) return { queue: q, added: 0 }
  const at = where === 'next' ? q.index + 1 : q.items.length
  const items = [...q.items.slice(0, at), ...take, ...q.items.slice(at)]
  return { queue: { items, index: q.index }, added: take.length }
}

/** Moves one item; the playing item stays the playing item. */
export function moveQueueItem(q: PlayerQueueState, from: number, to: number): PlayerQueueState {
  const n = q.items.length
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || from >= n || to < 0 || to >= n || from === to) return q
  const items = q.items.slice()
  const [m] = items.splice(from, 1)
  items.splice(to, 0, m)
  let index = q.index
  if (q.index === from) index = to
  else if (from < q.index && to >= q.index) index = q.index - 1
  else if (from > q.index && to <= q.index) index = q.index + 1
  return { items, index }
}

/** Removes one item. Removing the playing item makes the one after it current (or the last). Null when nothing is left. */
export function removeQueueItem(q: PlayerQueueState, i: number): PlayerQueueState | null {
  if (!Number.isInteger(i) || i < 0 || i >= q.items.length) return q
  const items = q.items.filter((_, k) => k !== i)
  if (!items.length) return null
  const index = i < q.index ? q.index - 1 : Math.min(q.index, items.length - 1)
  return { items, index }
}

/** Clears what is queued except the item that is playing. */
export const clearQueueExceptCurrent = (q: PlayerQueueState): PlayerQueueState => ({ items: [q.items[q.index]], index: 0 })

export type RepeatMode = 'off' | 'all'

/** A random choice from `0..count-1` using `rng` (0 <= rng() < 1). */
const pick = (count: number, rng: () => number): number => Math.min(count - 1, Math.floor(rng() * count))

/**
 * The item that follows `index` when an item ends (or Next is pressed with shuffle on). Without shuffle: the next one, or the first when
 * repeating all, or null at the end. With shuffle: a random item not yet played in this round (`played` holds the indexes already
 * heard, including the current one); when all were heard, repeat-all starts a new round, otherwise null. Returns the new played set.
 */
export function nextInQueue(
  index: number,
  count: number,
  opts: { repeat: RepeatMode; shuffle: boolean; played?: ReadonlySet<number>; rng?: () => number }
): { index: number | null; played: Set<number> } {
  const rng = opts.rng ?? Math.random
  const played = new Set(opts.played ?? [])
  played.add(index)
  if (count <= 0) return { index: null, played }
  if (!opts.shuffle) {
    const n = neighbour(index, count, 1)
    if (n !== null) return { index: n, played: new Set([n]) }
    return opts.repeat === 'all' ? { index: 0, played: new Set([0]) } : { index: null, played }
  }
  let left: number[] = []
  for (let i = 0; i < count; i++) if (!played.has(i)) left.push(i)
  if (!left.length) {
    if (opts.repeat !== 'all') return { index: null, played }
    left = Array.from({ length: count }, (_, i) => i).filter((i) => count === 1 || i !== index)
    const n = left[pick(left.length, rng)]
    return { index: n, played: new Set([n]) }
  }
  const n = left[pick(left.length, rng)]
  played.add(n)
  return { index: n, played }
}

/** The item before `index` (no shuffle: the previous one, wrapping to the last when repeating all). Null at the start otherwise. */
export function previousInQueue(index: number, count: number, repeat: RepeatMode): number | null {
  const n = neighbour(index, count, -1)
  if (n !== null) return n
  return repeat === 'all' && count > 1 ? count - 1 : null
}

/** Seconds a picture or GIF stays before the queue moves on; null = stays until the user moves on. */
export const SLIDE_SECONDS: readonly (number | null)[] = [null, 3, 5, 10, 30]
export const DEFAULT_SLIDE_SECONDS = 5

/** What the detached window may send back: the same items in any order, fewer of them (never new ones). */
export function parseQueueSync(raw: unknown, current: PlayerQueueState | null): PlayerQueueState | null {
  const q = parsePlayerQueue(raw)
  if (!q || !current) return null
  const known = new Set(current.items.map((i) => i.path))
  const items = q.items.filter((i) => known.has(i.path))
  if (!items.length) return null
  return { items, index: Math.min(q.index, items.length - 1) }
}

/** A seek position kept inside the media (NaN and Infinity, which streams report, count as unknown: 0). */
export function seekTarget(t: number, duration: number): number {
  if (!Number.isFinite(t)) return 0
  return Number.isFinite(duration) && duration > 0 ? clamp(t, 0, duration) : Math.max(0, t)
}

// ---- A-B repeat (MP-3). Uses the player's Mark In / Mark Out; nothing is stored. ----

/** A time moved to the nearest frame of the item (fps unknown or odd: 30). */
export const snapToFrame = (t: number, fps: number): number => {
  const f = Number.isFinite(fps) && fps > 0 ? fps : 30
  return Math.round(t * f) / f
}

// ---- Frame stepping (MP-3). Nothing is stored. ----

/** Used for stepping only when the probe could not state a frame rate. */
export const FALLBACK_FPS = 30

const validFps = (fps: number | null | undefined): fps is number => typeof fps === 'number' && Number.isFinite(fps) && fps > 0 && fps < 1000

/** The frame number at `t` (the nearest frame boundary). */
export const frameIndex = (t: number, fps: number | null | undefined): number => {
  const f = validFps(fps) ? fps : FALLBACK_FPS
  return Number.isFinite(t) && t > 0 ? Math.round(t * f) : 0
}

/**
 * One frame forward (dir 1) or back (-1) from `t`, always landing on a frame boundary (index / fps), so many steps never drift.
 * A time between frames first goes to the next boundary in the direction of travel. The result stays inside 0 .. last frame
 * (a known `duration` bounds it; the last frame starts one frame before the end).
 */
export function frameStep(t: number, dir: 1 | -1, fps: number | null | undefined, duration: number): number {
  const f = validFps(fps) ? fps : FALLBACK_FPS
  const start = Number.isFinite(t) && t > 0 ? t : 0
  const exact = start * f
  const near = Math.round(exact)
  const idx = Math.abs(exact - near) < 1e-3 ? near + dir : dir > 0 ? Math.ceil(exact) : Math.floor(exact)
  const last = Number.isFinite(duration) && duration > 0 ? Math.max(0, Math.ceil(duration * f - 1e-3) - 1) : Infinity
  return Math.min(Math.max(idx, 0), last) / f
}

/** Whether the average and the declared frame rates differ enough to call the source variable-frame-rate. */
export function isVfr(avg: number | null | undefined, declared: number | null | undefined): boolean {
  if (!validFps(avg) || !validFps(declared)) return false
  return Math.abs(avg - declared) / Math.max(avg, declared) > 0.01
}

/** 00:00:01:12 (hours:minutes:seconds:frames) at the item's frame rate. */
export function frameTimecode(t: number, fps: number | null | undefined): string {
  const f = validFps(fps) ? fps : FALLBACK_FPS
  const per = Math.max(1, Math.round(f))
  const total = frameIndex(t, f)
  const fr = total % per
  const s = Math.floor(total / per)
  const p = (n: number): string => String(n).padStart(2, '0')
  return `${p(Math.floor(s / 3600))}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}:${p(fr)}`
}

/** Whether frame stepping works for this item, and what the tooltip says either way. */
export function stepInfo(kind: PlayerKind, fps: number | null | undefined, vfr: boolean): { ok: boolean; tip: string } {
  if (kind === 'audio') return { ok: false, tip: 'Frame stepping is for video: a sound has no frames.' }
  if (kind === 'image') return { ok: false, tip: 'Frame stepping is for video: a picture has a single frame.' }
  if (kind === 'gif') return { ok: false, tip: 'Frame stepping is not available for GIF and animated WebP: the player cannot seek inside the picture. Open it in the editor to see its frames.' }
  const unknown = !validFps(fps)
  const base = unknown ? 'Step one frame (, back and . forward). The frame rate is unknown, so 30 fps is assumed.' : 'Step one frame (, back and . forward).'
  return { ok: true, tip: vfr ? `${base} Approximate: this video’s frame rate varies, so a step can be off by a frame.` : `${base} Seeking is accurate to about one frame.` }
}

/**
 * The range A-B repeat plays, from the marks: A to B, or A to the end when only A is set. Null when nothing can repeat: no A,
 * a B at or before A, or (A only) an unknown length. Marks past the end are clamped to it.
 */
export function abRange(a: number | null, b: number | null, duration: number): { start: number; end: number } | null {
  if (a === null || !Number.isFinite(a) || a < 0) return null
  const known = Number.isFinite(duration) && duration > 0
  const start = known ? Math.min(a, duration) : a
  if (b === null) return known && start < duration ? { start, end: duration } : null
  if (!Number.isFinite(b) || b <= a) return null
  const end = known ? Math.min(b, duration) : b
  return end > start ? { start, end } : null
}

/**
 * Where to jump when A-B repeat is on and playback is at `t`: A (to the nearest frame) once `t` reaches B, else null (keep playing).
 * Before A nothing happens, so a seek before the range plays on to B. With no B the item's own end is the boundary (the player
 * restarts at A when it ends). B at or before A is rejected (null).
 */
export function abLoopTarget(t: number, a: number | null, b: number | null, fps: number): number | null {
  if (a === null || b === null || !Number.isFinite(t) || !Number.isFinite(a) || !Number.isFinite(b) || b <= a) return null
  const start = Math.max(0, snapToFrame(a, fps))
  return t >= snapToFrame(b, fps) ? start : null
}

/** What the A-B button says when it can't switch on yet. */
export const AB_HELP = 'Mark an In (Shift+I) and, if you like, an Out (Shift+O) first. A-B repeat then plays that part over and over. With only an In it repeats from there to the end.'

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

/** Volume normalization (MP-3): the loudness the player aims for, the gain limits and the peak ceiling, in dB. */
export const NORMALIZE_TARGET_LUFS = -16
export const NORMALIZE_MAX_DB = 12
export const NORMALIZE_PEAK_CEILING_DB = -1

/**
 * The gain (dB, one decimal) that moves a file measured at `measuredLufs` to `targetLufs`, kept within -12..+12 dB and never
 * more than lifts the loudest measured peak (`peakDb`, dBFS, when known) to the -1 dB ceiling. 0 when the measure is unusable.
 */
export function normalizeGain(measuredLufs: number | null, targetLufs: number = NORMALIZE_TARGET_LUFS, peakDb: number | null = null): number {
  if (measuredLufs === null || !Number.isFinite(measuredLufs) || !Number.isFinite(targetLufs)) return 0
  let g = clamp(targetLufs - measuredLufs, -NORMALIZE_MAX_DB, NORMALIZE_MAX_DB)
  if (peakDb !== null && Number.isFinite(peakDb) && g > 0) g = Math.min(g, Math.max(0, NORMALIZE_PEAK_CEILING_DB - peakDb))
  return Math.round(g * 10) / 10 + 0
}

/** The gain as the word shown next to the toggle. */
export const gainText = (db: number): string => `${db > 0 ? '+' : db < 0 ? '−' : ''}${Math.abs(db).toFixed(1)} dB`

/** Commands the player answers to while it is open (their ids and keys are declared in `commands.ts`). */
export const PLAYER_COMMAND_IDS: readonly string[] = [
  'player.playPause', 'player.stop', 'player.next', 'player.previous', 'player.seekBack', 'player.seekForward', 'player.stepBack', 'player.stepForward',
  'player.slower', 'player.faster', 'player.mute', 'player.volumeUp', 'player.volumeDown', 'player.loop', 'player.abRepeat', 'player.clearMarks', 'player.fullscreen', 'player.fit', 'player.zoomIn', 'player.zoomOut',
  'player.info', 'player.detach', 'player.close',
  // Queue (MP-3).
  'player.repeatAll', 'player.shuffle', 'player.queue',
  // Tracks (MP-3).
  'player.audioTrack', 'player.subtitles', 'player.normalize',
  // Comparison (MP-3).
  'player.compare', 'player.compareLayout', 'player.compareAudio',
  // Editing actions (MP-2), run by the editor through its usual operations.
  'player.markIn', 'player.markOut', 'player.addToProject', 'player.assignToPanel', 'player.openInSplit', 'player.sendRange', 'player.captureFrame', 'player.setThumbnail',
  'player.addToLibrary', 'player.showInLibrary', 'player.showInProjectMedia', 'player.properties'
]
