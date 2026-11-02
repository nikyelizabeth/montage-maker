import { insertedLabel } from './montage/scenes'
import type { Project } from './types'

/**
 * Panel monitors (D3.5, spec §15): pure rules, no Electron and no React, so they are unit-tested. A monitor is a window
 * that shows one panel of one scene. It is identified by the scene's and the panel's stable ids (never an index), so it
 * follows layout changes, and it only ever reads the editor's project.
 */
export interface MonitorRef {
  scene: string
  panel: string
}

export const monitorId = (r: MonitorRef): string => `${encodeURIComponent(r.scene)}:${encodeURIComponent(r.panel)}`

export function parseMonitorId(id: unknown): MonitorRef | null {
  if (typeof id !== 'string') return null
  const parts = id.split(':')
  if (parts.length !== 2) return null
  try {
    const scene = decodeURIComponent(parts[0])
    const panel = decodeURIComponent(parts[1])
    return scene && panel && scene.length <= 200 && panel.length <= 200 ? { scene, panel } : null
  } catch {
    return null
  }
}

/** A ref from untrusted input (an IPC argument). */
export function parseRef(raw: unknown): MonitorRef | null {
  if (!raw || typeof raw !== 'object') return null
  const { scene, panel } = raw as Record<string, unknown>
  if (typeof scene !== 'string' || typeof panel !== 'string' || !scene || !panel || scene.length > 200 || panel.length > 200) return null
  return { scene, panel }
}

// ---- how many monitors at once -------------------------------------------------------------------------------------

export const DEFAULT_MAX_MONITORS = 4
/** The setting can't go above this: every monitor decodes the clips of its panel. */
export const HARD_MAX_MONITORS = 8

export function clampMaxMonitors(n: unknown): number {
  if (typeof n !== 'number' || !isFinite(n)) return DEFAULT_MAX_MONITORS
  return Math.max(1, Math.min(HARD_MAX_MONITORS, Math.round(n)))
}

/** The View menu steps the setting 2, 3, 4, 6, 8 and back. */
export function nextMaxMonitors(n: number): number {
  const steps = [2, 3, 4, 6, 8]
  return steps.find((x) => x > n) ?? steps[0]
}

export type OpenDecision =
  /** A monitor for this panel is already open: bring it to the front. */
  | { kind: 'focus' }
  | { kind: 'open' }
  /** The limit is reached: the user may close one of `open` (oldest first) to make room. */
  | { kind: 'full'; max: number; open: string[] }

/** `open` lists the open monitors' ids, oldest first. */
export function openDecision(open: readonly string[], id: string, max: unknown): OpenDecision {
  if (open.includes(id)) return { kind: 'focus' }
  const limit = clampMaxMonitors(max)
  return open.length >= limit ? { kind: 'full', max: limit, open: [...open] } : { kind: 'open' }
}

// ---- finding the panel (stable identity, inactive state) -----------------------------------------------------------

export type MonitorTarget =
  | { active: true; sceneIndex: number; panelIndex: number; label: string }
  | { active: false; reason: 'no-project' | 'scene-removed' | 'panel-removed'; label: string }

export const INACTIVE_TEXT = 'Panel no longer in the montage'

export function sceneLabel(p: Project, sceneIndex: number): string {
  const scenes = p.arrangement.scenes
  const s = scenes[sceneIndex]
  if (s?.card) return insertedLabel(s)
  let n = 0
  for (let i = 0; i <= sceneIndex; i++) if (!scenes[i].card) n++
  return `Scene ${n}`
}

/**
 * Where the panel is now. Derived from the project every time, so a panel that is removed makes the monitor inactive and
 * undo (which brings the same ids back) makes it active again without any bookkeeping. `previous` keeps the last label
 * while inactive, so the window still says which panel it was.
 */
export function resolveMonitor(p: Project | null | undefined, ref: MonitorRef, previous = ''): MonitorTarget {
  const lost = (reason: 'no-project' | 'scene-removed' | 'panel-removed'): MonitorTarget => ({ active: false, reason, label: previous || 'Panel monitor' })
  if (!p) return lost('no-project')
  const sceneIndex = p.arrangement.scenes.findIndex((s) => s.id === ref.scene)
  if (sceneIndex < 0) return lost('scene-removed')
  const panelIndex = p.arrangement.scenes[sceneIndex].panels.findIndex((x) => x.id === ref.panel)
  if (panelIndex < 0) return lost('panel-removed')
  const panel = p.arrangement.scenes[sceneIndex].panels[panelIndex]
  return { active: true, sceneIndex, panelIndex, label: `${sceneLabel(p, sceneIndex)} · Panel ${panel.index + 1}` }
}

// ---- following the editor's clock -----------------------------------------------------------------------------------

/** The editor owns the clock; a monitor redraws and seeks its video at most this often. */
export const MONITOR_FPS = 30
export const MONITOR_FRAME_MS = 1000 / MONITOR_FPS

/** Shared UI state the editor publishes: where the playhead is and whether it is moving. */
export interface MonitorClock {
  time: number
  playing: boolean
  duration: number
}

/** The playhead now: the last reported time, advanced by the time since it was reported while playing. */
export function monitorTime(c: MonitorClock, reportedAt: number, now: number): number {
  const t = c.playing ? c.time + Math.max(0, now - reportedAt) / 1000 : c.time
  return Math.max(0, c.duration > 0 ? Math.min(t, c.duration) : t)
}

/** Limits redraws (and with them seeks of the monitor's own video) to `MONITOR_FPS`, and to none while hidden. */
export class FrameGate {
  private last = -Infinity
  visible = true

  allow(now: number): boolean {
    if (!this.visible) return false
    if (now - this.last < MONITOR_FRAME_MS - 1) return false
    this.last = now
    return true
  }
}

// ---- protected media ------------------------------------------------------------------------------------------------

export interface MediaFacts {
  /** The item lives in a protected Library area. */
  protectedPath: boolean
  /** Videos, GIFs and some photos are shown through a preview copy. */
  needsProxy: boolean
  /** Library strict mode (no temporary unencrypted files, no preview copies of protected videos). */
  strict: boolean
  /** The editor's preview copy (url), `false` when it can't be made, `undefined` while not ready. */
  proxy: string | false | undefined
  /** The url of the file itself. */
  direct: string
}

export type MonitorMedia = { ok: true; url: string } | { ok: false; wait: true } | { ok: false; wait: false; reason: string }

/**
 * What a monitor may load for one media item (senior review of the D3 plan: the editor is the single source of staged
 * urls). Unprotected media: the editor's preview copy, or the file. Protected media: only the editor's encrypted
 * preview copy or the item itself, both decrypted in memory by the media protocol while unlocked; in strict mode, or
 * when only a plaintext copy would do, the monitor is disabled and says why.
 */
export function monitorMedia(f: MediaFacts): MonitorMedia {
  if (f.protectedPath && f.strict) return { ok: false, wait: false, reason: 'This panel uses protected media. In strict mode monitors do not show protected media; the preview in the main window does.' }
  if (!f.needsProxy) return { ok: true, url: f.direct }
  if (f.proxy === undefined) return { ok: false, wait: true }
  if (f.proxy === false) return { ok: false, wait: false, reason: "This file can't be previewed." }
  if (f.protectedPath && !isEncryptedUrl(f.proxy)) return { ok: false, wait: false, reason: 'This panel uses protected media that would need an unencrypted preview copy, so its monitor is disabled.' }
  return { ok: true, url: f.proxy }
}

/** A `media://` url of a Library-encrypted derived file (decrypted as it is read, never staged as plaintext). */
export function isEncryptedUrl(url: string): boolean {
  try {
    return decodeURIComponent(new URL(url).pathname).toLowerCase().endsWith('.mmenc')
  } catch {
    return false
  }
}

/** The message the editor sends the monitors. */
export type MonitorMessage =
  | ({ kind: 'clock' } & MonitorClock)
  /** For each media path: the url a monitor may load, or why it may not. */
  | { kind: 'media'; media: Record<string, MonitorMedia> }

export function parseMonitorMessage(raw: unknown): MonitorMessage | null {
  if (!raw || typeof raw !== 'object') return null
  const m = raw as Record<string, unknown>
  if (m.kind === 'clock') {
    if (typeof m.time !== 'number' || typeof m.duration !== 'number' || typeof m.playing !== 'boolean' || !isFinite(m.time) || !isFinite(m.duration)) return null
    return { kind: 'clock', time: m.time, duration: m.duration, playing: m.playing }
  }
  if (m.kind === 'media') {
    if (!m.media || typeof m.media !== 'object') return null
    const media: Record<string, MonitorMedia> = {}
    for (const [k, v] of Object.entries(m.media as Record<string, unknown>)) {
      if (k === '__proto__' || !v || typeof v !== 'object') continue
      const x = v as Record<string, unknown>
      if (x.ok === true && typeof x.url === 'string' && x.url.startsWith('media://')) media[k] = { ok: true, url: x.url }
      else if (x.ok === false && x.wait === true) media[k] = { ok: false, wait: true }
      else if (x.ok === false && typeof x.reason === 'string') media[k] = { ok: false, wait: false, reason: x.reason.slice(0, 300) }
    }
    return { kind: 'media', media }
  }
  return null
}
