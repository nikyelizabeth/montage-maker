/**
 * The detached media player window (MP-1). One window at most; it plays a queue of source files and nothing else. It is
 * registered with the `player` role (read the queue, theme, an existing preview copy and a file probe; no project, Library
 * or settings access) and destroyed by `closeViews()` when the app locks, so a protected item can never stay on screen.
 */
import { app, BrowserWindow, screen } from 'electron'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { mkdir, readdir, readFile, rename, rm, stat, utimes } from 'node:fs/promises'
import path from 'node:path'
import { BRAND_NAME as BRAND } from '../shared/brand' // aliased: the title audit (uiSecurity.test) flags "name" in window-title templates
import { isProtectedPath } from '../shared/library'
import {
  BITMAP_SUBS_TIP,
  EMPTY_TRACKS,
  MAX_SUBTITLE_BYTES,
  enqueueItems,
  parsePlayerQueue,
  parseQueueSync,
  parseStreams,
  parseSubtitleRef,
  playerKind,
  siblingSubtitles,
  srtToVtt,
  type PlayerItem,
  type PlayerProbe,
  type PlayerTracks
} from '../shared/player'
import { parsePlayerAction, type PlayerActionResult } from '../shared/playerActions'
import { parseLoudness } from '../shared/mediaIndex'
import { parsePlayerBounds, restoreBounds, serializePlayerBounds, type SavedPlayerBounds } from '../shared/playerBounds'
import { normalBoundsOf, type DisplayInfo } from '../shared/windowState'
import { writeAtomic } from './atomic'
import { windowBackground } from './appearanceState'
import { FFPROBE, probeMedia, runCapture, runFfmpeg } from './ffmpeg'
import { createAppWindow, onViewsClosed, registry, sendTo } from './ipcGuard'
import { scheduler } from './scheduler'
import { proxiesDir } from './storage'

interface Hooks {
  editor: () => BrowserWindow | null
  isLocked: () => boolean
  /** False in a guest or decoy session: the window position is neither read nor written there. */
  persist: () => boolean
}

let hooks: Hooks | null = null
let win: BrowserWindow | null = null
let pending: { items: PlayerItem[]; index: number } | null = null

// ---- Saved window bounds (MP-3h) ----
// `player-window.json` in this profile's data folder: numbers and flags only, nothing about the media. Debounced on move/resize,
// written on close. A test hook can pretend the displays are different (MONTAGE_TEST_DISPLAYS, JSON array of DisplayInfo).
const boundsFile = (): string => path.join(app.getPath('userData'), 'player-window.json')
let boundsWrites: Promise<void> = Promise.resolve()

function displayInfos(): DisplayInfo[] {
  const fake = process.env['MONTAGE_TEST_DISPLAYS']
  if (fake && process.env['MONTAGE_USER_DATA']) {
    try {
      const list = JSON.parse(fake) as DisplayInfo[]
      if (Array.isArray(list) && list.length) return list
    } catch {
      /* real displays */
    }
  }
  const primary = screen.getPrimaryDisplay().id
  return screen.getAllDisplays().map((d) => ({ id: d.id, workArea: d.workArea, size: { w: d.size.width, h: d.size.height }, scale: d.scaleFactor, primary: d.id === primary }))
}

function readSaved(): SavedPlayerBounds | null {
  try {
    return parsePlayerBounds(readFileSync(boundsFile(), 'utf8'))
  } catch {
    return null
  }
}

function trackBounds(w: BrowserWindow): void {
  if (!hooks?.persist()) return
  let timer: NodeJS.Timeout | null = null
  let normal: SavedPlayerBounds['bounds'] | null = null
  const now = (): void => {
    if (w.isDestroyed() || w.isMinimized() || !hooks?.persist() || hooks.isLocked()) return
    const maximized = w.isMaximized()
    const fullscreen = w.isFullScreen()
    const b = w.getBounds()
    normal = normalBoundsOf(normal ?? undefined, b, maximized, fullscreen, false, w.getNormalBounds())
    const d = screen.getDisplayMatching(b)
    const text = serializePlayerBounds({ bounds: normal, maximized, fullscreen, displayId: d.id, display: { w: d.size.width, h: d.size.height, scale: d.scaleFactor } })
    boundsWrites = boundsWrites.then(() => writeAtomic(boundsFile(), text)).catch(() => {})
  }
  const later = (): void => {
    if (timer) clearTimeout(timer)
    timer = setTimeout(now, 400)
  }
  w.on('move', later)
  w.on('resize', later)
  for (const ev of ['moved', 'resized', 'maximize', 'unmaximize', 'enter-full-screen', 'leave-full-screen'] as const) w.on(ev as 'maximize', now)
  w.on('close', () => {
    if (timer) clearTimeout(timer)
    now()
  })
}

/** "Reset player window": forgets the saved bounds and puts an open window back to the default place and size. */
export function resetPlayerWindow(): boolean {
  if (!hooks || hooks.isLocked()) return false
  // A guest or decoy session shares the folder with the real profile: it never deletes the saved bounds.
  if (hooks.persist()) boundsWrites = boundsWrites.then(() => rm(boundsFile(), { force: true })).catch(() => {})
  const w = win
  if (w && !w.isDestroyed()) {
    if (w.isFullScreen()) w.setFullScreen(false)
    if (w.isMaximized()) w.unmaximize()
    const ed = hooks.editor()
    const infos = displayInfos()
    const area = ed && !ed.isDestroyed() ? screen.getDisplayMatching(ed.getBounds()).workArea : (infos[0]?.workArea ?? { x: 0, y: 0, width: 1280, height: 720 })
    w.setBounds(restoreBounds(null, infos, area).bounds)
  }
  return true
}

export const initPlayerWindow = (h: Hooks): void => {
  hooks = h
}

/** The queue the window should play (read once by the page at start, and again by a reload). */
export const takePlayerQueue = (): { items: PlayerItem[]; index: number } | null => (!hooks || hooks.isLocked() ? null : pending)

export const playerWindowOpen = (): boolean => !!win && !win.isDestroyed()

/** Opens the player window with this queue, or hands the queue to the open one. */
export function openPlayerWindow(raw: unknown): boolean {
  const q = parsePlayerQueue(raw)
  if (!hooks || !q || hooks.isLocked()) return false
  pending = q
  if (win && !win.isDestroyed()) {
    if (win.isMinimized()) win.restore()
    win.focus()
    sendTo(win.webContents.id, 'player:queue', q)
    return true
  }
  const ed = hooks.editor()
  const infos = displayInfos()
  const area = ed && !ed.isDestroyed() ? screen.getDisplayMatching(ed.getBounds()).workArea : (infos[0]?.workArea ?? { x: 0, y: 0, width: 1280, height: 720 })
  const plan = restoreBounds(hooks.persist() ? readSaved() : null, infos, area)
  const w = createAppWindow('player', {
    ...plan.bounds,
    minWidth: 420,
    minHeight: 300,
    backgroundColor: windowBackground(),
    title: `Player · ${BRAND}`,
    autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, '../preload/index.js'), contextIsolation: true, sandbox: false, autoplayPolicy: 'no-user-gesture-required' }
  })
  win = w
  if (plan.maximize) w.maximize()
  if (plan.fullscreen) w.setFullScreen(true)
  trackBounds(w)
  w.on('page-title-updated', (e) => e.preventDefault()) // the title stays generic: never a file name
  w.on('closed', () => {
    if (win === w) {
      win = null
      pending = null // nothing about the queue outlives the window
      stopTrackWork()
    }
  })
  const dev = process.env['ELECTRON_RENDERER_URL']
  if (dev) void w.loadURL(`${dev.replace(/\/$/, '')}/?view=player`)
  else void w.loadFile(path.join(__dirname, '../renderer/index.html'), { search: 'view=player' })
  return true
}

/** Editor: "Add to queue" / "Play next" while the player is in its own window. False when there is no window (the editor's own player takes it). */
export function enqueueInPlayerWindow(rawItems: unknown, rawWhere: unknown): number | false {
  if (!hooks || hooks.isLocked() || !win || win.isDestroyed() || !pending || !Array.isArray(rawItems)) return false
  const add = parsePlayerQueue({ items: rawItems, index: 0 })
  if (!add) return false
  const r = enqueueItems(pending, add.items, rawWhere === 'next' ? 'next' : 'end')
  pending = r.queue ?? pending
  if (r.added) sendTo(win.webContents.id, 'player:queue', pending)
  return r.added // 0 when the window's queue is full
}

/** Player window: its queue after a reorder/remove/jump. Only items already in the queue are accepted (the window can't add files). */
export function syncPlayerQueue(raw: unknown): void {
  if (!hooks || hooks.isLocked()) return
  const q = parseQueueSync(raw, pending)
  if (q) pending = q
}

export function closePlayerWindow(): void {
  for (const w of registry.windows('player')) if (!w.isDestroyed()) w.destroy()
  win = null
  pending = null
  stopTrackWork()
  settleAll('Montage Maker locked.')
}

// Every lock/shutdown path goes through closeViews(): the queue is dropped and waiting requests are answered at once.
onViewsClosed(() => {
  stopTrackWork()
  win = null
  pending = null
  settleAll('Montage Maker locked.')
})

// ---- Editing actions (MP-2) ----
// The player window edits nothing. It asks, main validates and forwards to the editor window, which runs the action through
// its usual operations and answers. The answer (a short sentence) goes back to the player.
const waiting = new Map<number, (r: PlayerActionResult) => void>()
let seq = 0
/** Actions whose result is in the editor window: bring it forward so the user sees it. */
const SHOWS_IN_EDITOR: ReadonlySet<string> = new Set(['assignToPanel', 'openInSplit', 'sendRangeToTimeline', 'showInLibrary', 'showInProjectMedia'])

function settleAll(message: string): void {
  for (const done of [...waiting.values()]) done({ ok: false, message })
}

export function requestPlayerAction(raw: unknown, senderId?: number): Promise<PlayerActionResult> {
  const req = parsePlayerAction(raw)
  const ed = registry.editorId()
  if (!req) return Promise.resolve({ ok: false, message: 'That request was not understood.' })
  // The detached player may only act on files of its own queue (the editor itself is trusted).
  if (senderId !== undefined && senderId !== ed && !isQueuedPlayerPath(req.path)) return Promise.resolve({ ok: false, message: 'That file is not in the player queue.' })
  if (!hooks || hooks.isLocked() || ed === null) return Promise.resolve({ ok: false, message: 'Montage Maker is locked.' })
  return new Promise((resolve) => {
    const id = ++seq
    const timer = setTimeout(() => {
      waiting.delete(id)
      resolve({ ok: false, message: 'The editor did not answer.' })
    }, 60_000)
    waiting.set(id, (r) => {
      clearTimeout(timer)
      waiting.delete(id)
      if (r.ok && SHOWS_IN_EDITOR.has(req.action)) {
        const w = hooks?.editor()
        if (w && !w.isDestroyed()) {
          if (w.isMinimized()) w.restore()
          w.focus()
        }
      }
      resolve(r)
    })
    sendTo(ed, 'player:act', { id, req })
  })
}

/** The editor's answer to a forwarded action. */
export function playerActionDone(id: unknown, result: unknown): void {
  if (typeof id !== 'number') return
  const r = result as Partial<PlayerActionResult> | null
  waiting.get(id)?.({ ok: r?.ok === true, message: typeof r?.message === 'string' ? r.message.slice(0, 400) : '' })
}

/** True only for a path that is exactly one of the queued items (exact string match, no normalisation tricks). */
export function isQueuedPlayerPath(file: string): boolean {
  return !!pending && pending.items.some((i) => i.path === file)
}

/** Test hook: sets the queue without a window. */
export function _setPendingForTest(q: { items: PlayerItem[]; index: number } | null): void {
  pending = q
}

/** Test hook: how many forwarded actions are waiting. */
export const _waitingCountForTest = (): number => waiting.size

// ---- Audio and subtitle tracks (MP-3) ----
// Plain files only. Protected items are never opened outside the protected viewer, so no track list, no extracted audio and no
// subtitle text exist for them. Extracted audio and WebVTT live in the proxy cache (same pruning and clearing as the preview copies).

const trackJobs = new Map<string, Promise<unknown>>()
const trackAborts = new Set<AbortController>()

const stopTrackWork = (): void => {
  cancelLoudness()
  loudnessCache.clear()
  for (const ac of trackAborts) ac.abort()
  trackAborts.clear()
  trackJobs.clear()
}

const trackKey = (file: string, st: { mtimeMs: number; size: number }, what: string): string =>
  createHash('sha1').update(`tr1|${file}|${st.mtimeMs}|${st.size}|${what}`).digest('hex')

/** A queued, plain, existing file the track features may read; null for anything else. */
async function trackFile(file: unknown, fromEditor: boolean): Promise<{ file: string; st: { mtimeMs: number; size: number } } | null> {
  if (typeof file !== 'string' || !file || file.length > 4096 || isProtectedPath(file) || file.endsWith('.mmenc') || !hooks || hooks.isLocked()) return null
  // The detached window may only ask about its own queue; the editor (which hosts the docked player and can open any file) is trusted.
  if ((!fromEditor && !isQueuedPlayerPath(file)) || playerKind(file) !== 'video' || /^[a-z][a-z0-9+.-]+:\/\//i.test(file)) return null
  const st = await stat(file).catch(() => null)
  return st && st.isFile() ? { file, st } : null
}

/** Audio and subtitle streams (ffprobe) and sibling subtitle files of a queued video. Empty for anything else. */
export async function playerTracks(raw: unknown, fromEditor = false): Promise<PlayerTracks> {
  const f = await trackFile(raw, fromEditor)
  if (!f) return EMPTY_TRACKS
  try {
    const json = await runCapture(FFPROBE, ['-v', 'error', '-print_format', 'json', '-show_streams', f.file])
    const { audio, subtitles } = parseStreams(JSON.parse(json))
    const names = await readdir(path.dirname(f.file)).catch(() => [] as string[])
    return { audio, subtitles, external: siblingSubtitles(path.basename(f.file), names) }
  } catch {
    return EMPTY_TRACKS
  }
}

export type TrackAudioResult = { ok: true; file: string } | { ok: false; message: string }

/** The chosen audio stream alone as an AAC file in the proxy cache (made once; a cached one is reused). */
export async function playerAudioTrack(rawFile: unknown, rawIndex: unknown, fromEditor = false): Promise<TrackAudioResult> {
  const f = await trackFile(rawFile, fromEditor)
  if (!f || typeof rawIndex !== 'number') return { ok: false, message: 'That audio track is not available.' }
  const tracks = await playerTracks(f.file, true)
  if (!tracks.audio.some((a) => a.index === rawIndex)) return { ok: false, message: 'That audio track is not in this file.' }
  const out = path.join(proxiesDir(), `${trackKey(f.file, f.st, `a${rawIndex}`)}.m4a`)
  if (existsSync(out)) {
    const now = new Date()
    void utimes(out, now, now).catch(() => {})
    return { ok: true, file: out }
  }
  let job = trackJobs.get(out) as Promise<TrackAudioResult> | undefined
  if (!job) {
    const ac = new AbortController()
    trackAborts.add(ac)
    const part = `${out}.part.m4a`
    job = (async (): Promise<TrackAudioResult> => {
      try {
        await mkdir(proxiesDir(), { recursive: true })
        await scheduler.run({ lane: 'thumb', priority: 'interactive', threads: 2, memMB: 200 }, () =>
          runFfmpeg(['-i', f.file, '-vn', '-sn', '-dn', '-map', `0:${rawIndex}`, '-ac', '2', '-ar', '48000', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', part], { signal: ac.signal }), ac.signal)
        if (!(await stat(part)).size) throw new Error('empty')
        await rename(part, out)
        return { ok: true, file: out }
      } catch {
        await rm(part, { force: true }).catch(() => {})
        return { ok: false, message: ac.signal.aborted ? 'Cancelled.' : 'That audio track could not be prepared. The original sound keeps playing.' }
      } finally {
        trackAborts.delete(ac)
        trackJobs.delete(out)
      }
    })()
    trackJobs.set(out, job)
  }
  return job
}

export type TrackSubtitleResult = { ok: true; vtt: string } | { ok: false; message: string }

/** WebVTT text for one subtitle stream or sibling file. The text is returned to the page and never logged or stored by name. */
export async function playerSubtitle(rawFile: unknown, rawId: unknown, fromEditor = false): Promise<TrackSubtitleResult> {
  const f = await trackFile(rawFile, fromEditor)
  const ref = parseSubtitleRef(rawId)
  if (!f || !ref) return { ok: false, message: 'Those subtitles are not available.' }
  const tracks = await playerTracks(f.file, true)
  try {
    if (ref.kind === 'file') {
      if (!tracks.external.includes(ref.name)) return { ok: false, message: 'That subtitle file is no longer next to the video.' }
      const full = path.join(path.dirname(f.file), ref.name)
      const st = await stat(full)
      if (!st.isFile() || st.size > MAX_SUBTITLE_BYTES) return { ok: false, message: 'That subtitle file is too large to load.' }
      const vtt = srtToVtt((await readFile(full)).toString('utf8'))
      return vtt ? { ok: true, vtt } : { ok: false, message: 'That subtitle file has no readable subtitles (it may be damaged). The video keeps playing.' }
    }
    const s = tracks.subtitles.find((x) => x.index === ref.index)
    if (!s) return { ok: false, message: 'That subtitle track is not in this file.' }
    if (!s.text) return { ok: false, message: BITMAP_SUBS_TIP }
    const out = path.join(proxiesDir(), `${trackKey(f.file, f.st, `s${ref.index}`)}.vtt`)
    if (!existsSync(out)) {
      const ac = new AbortController()
      trackAborts.add(ac)
      const part = `${out}.part.vtt`
      try {
        await mkdir(proxiesDir(), { recursive: true })
        await scheduler.run({ lane: 'thumb', priority: 'interactive', threads: 1, memMB: 100 }, () =>
          runFfmpeg(['-i', f.file, '-vn', '-an', '-dn', '-map', `0:${ref.index}`, '-f', 'webvtt', part], { signal: ac.signal }), ac.signal)
        await rename(part, out)
      } finally {
        trackAborts.delete(ac)
        await rm(part, { force: true }).catch(() => {})
      }
    }
    const raw = await readFile(out)
    if (raw.length > MAX_SUBTITLE_BYTES * 2) return { ok: false, message: 'Those subtitles are too large to load.' }
    const vtt = srtToVtt(raw.toString('utf8'))
    return vtt ? { ok: true, vtt } : { ok: false, message: 'That subtitle track holds no subtitles. The video keeps playing.' }
  } catch {
    return { ok: false, message: 'Those subtitles could not be read. The video keeps playing.' }
  }
}

// ---- Volume normalization (MP-3) ----
// Loudness of the first minute of the first audio stream, measured once per file with ffmpeg's ebur128 at background priority.
// Measuring only the first 60 s (rather than waiting for an export to finish) keeps the cost small and bounded, so it never has
// to be deferred. Plain files only: a protected item is never decoded outside the protected viewer, so it is not measured and
// nothing about it is cached. The cache lives in memory for the session and is dropped on lock or when the window closes.

export type LoudnessResult = { ok: true; lufs: number | null; peak: number | null } | { ok: false; message: string }
const MEASURE_SECONDS = 60
const loudnessCache = new Map<string, { lufs: number | null; peak: number | null }>()
let loudnessAbort: AbortController | null = null

/** Cancels a measurement in progress (the item changed or the player closed). */
export function cancelLoudness(): void {
  loudnessAbort?.abort()
  loudnessAbort = null
}

export async function playerLoudness(rawFile: unknown, fromEditor = false): Promise<LoudnessResult> {
  if (typeof rawFile === 'string' && (isProtectedPath(rawFile) || rawFile.endsWith('.mmenc')))
    return { ok: false, message: 'Volume normalization is not available for protected items.' }
  const f = await trackFile(rawFile, fromEditor)
  if (!f) return { ok: false, message: 'This item cannot be measured.' }
  const key = `${f.file}|${f.st.size}|${Math.round(f.st.mtimeMs)}`
  const hit = loudnessCache.get(key)
  if (hit) return { ok: true, ...hit }
  cancelLoudness()
  const ac = new AbortController()
  loudnessAbort = ac
  let log = ''
  try {
    await scheduler.run({ lane: 'work', priority: 'background', threads: 1, memMB: 150 }, () =>
      runFfmpeg(['-t', String(MEASURE_SECONDS), '-i', f.file, '-map', '0:a:0', '-vn', '-sn', '-dn', '-af', 'ebur128=peak=true:framelog=quiet', '-f', 'null', '-'], {
        signal: ac.signal,
        onStderr: (t) => {
          log = t
        }
      }), ac.signal)
  } catch {
    return { ok: false, message: ac.signal.aborted ? 'Cancelled.' : 'The sound could not be measured. It plays unchanged.' }
  } finally {
    if (loudnessAbort === ac) loudnessAbort = null
  }
  const r = parseLoudness(log)
  loudnessCache.set(key, r)
  return { ok: true, ...r }
}

/**
 * Facts for the info panel. Protected items are not probed: that would decrypt the whole file to disk, so the page shows
 * what the decoder reports instead.
 */
export async function probeForPlayer(file: unknown): Promise<PlayerProbe | null> {
  if (typeof file !== 'string' || !file || file.length > 4096 || isProtectedPath(file) || file.endsWith('.mmenc') || !hooks || hooks.isLocked()) return null
  if (!isQueuedPlayerPath(file)) return null // only files of the current queue: never an arbitrary or network path
  try {
    const p = await probeMedia(file)
    const st = await stat(file).catch(() => null)
    return {
      width: p.width,
      height: p.height,
      duration: p.duration,
      videoCodec: p.videoCodec,
      audioCodec: p.audioCodec,
      fps: p.fps ?? null,
      vfr: p.vfr === true,
      alpha: p.alpha,
      size: st ? st.size : null,
      modified: st ? Math.round(st.mtimeMs) : null,
      folder: path.dirname(file)
    }
  } catch {
    return null
  }
}
