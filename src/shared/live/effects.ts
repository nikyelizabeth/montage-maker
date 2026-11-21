/**
 * Live per-source picture effects host (LIVE-blur-frame-model-and-ui cp2/cp3).
 *
 * One shared path for Live preview AND program: `composeLiveProgram` calls `host.apply` for every
 * source frame, so both see identical parameters. Order: background blur/remove, then the auto-framing
 * window. Segmenter / tracker are INJECTED local backends (null when no model pack is installed):
 * the effect then turns itself off with a notice and frames keep flowing. Pure shared TS; no I/O.
 */
import {
  LiveBackgroundRunner,
  cleanLiveBackground,
  DEFAULT_LIVE_BACKGROUND,
  type LiveBackgroundSettings,
  type LiveSegmenter
} from './background'
import {
  LiveFramingRunner,
  applyFramingRgba,
  cleanLiveFraming,
  DEFAULT_LIVE_FRAMING,
  type LiveFramingSettings,
  type LiveTracker
} from './framing'
import type { LiveSceneSet, LiveSource } from './scene'

export interface LiveEffectsBackends {
  segmenter: LiveSegmenter | null
  tracker: LiveTracker | null
}

/** Minimal surface the compositor needs (so tests can pass a fake). */
export interface LiveSourceEffects {
  apply(sourceId: string, rgba: Uint8ClampedArray | Uint8Array, w: number, h: number): void
}

export interface LiveEffectNotice {
  sourceId: string
  kind: 'background' | 'framing'
  message: string
}

interface Entry {
  bg: LiveBackgroundRunner
  fr: LiveFramingRunner
  bgKey: string
  frKey: string
}

export class LiveEffectsHost implements LiveSourceEffects {
  private readonly entries = new Map<string, Entry>()
  private readonly backends: LiveEffectsBackends
  private readonly now?: () => number
  private readonly timeoutMs?: number

  constructor(backends: LiveEffectsBackends = { segmenter: null, tracker: null }, opts: { now?: () => number; timeoutMs?: number } = {}) {
    this.backends = backends
    this.now = opts.now
    this.timeoutMs = opts.timeoutMs
  }

  /** Bring runners in line with the scene set's saved settings. Sources without effects get none. */
  sync(set: LiveSceneSet): void {
    const live = new Set<string>()
    for (const s of set.sources) {
      const bg = cleanLiveBackground(s.background)
      const fr = cleanLiveFraming(s.framing)
      if (!bg.enabled && !fr.enabled) continue
      live.add(s.id)
      let e = this.entries.get(s.id)
      if (!e) {
        e = {
          bg: new LiveBackgroundRunner(bg, { segmenter: this.backends.segmenter, now: this.now, timeoutMs: this.timeoutMs }),
          fr: new LiveFramingRunner(fr, this.backends.tracker, undefined, this.timeoutMs, this.now),
          bgKey: JSON.stringify(bg),
          frKey: JSON.stringify(fr)
        }
        this.entries.set(s.id, e)
        continue
      }
      const bgKey = JSON.stringify(bg)
      const frKey = JSON.stringify(fr)
      if (bgKey !== e.bgKey) {
        e.bg.setSettings(bg)
        e.bgKey = bgKey
      }
      if (frKey !== e.frKey) {
        e.fr.setSettings(fr)
        e.frKey = frKey
      }
    }
    for (const id of [...this.entries.keys()]) if (!live.has(id)) this.entries.delete(id)
  }

  apply(sourceId: string, rgba: Uint8ClampedArray | Uint8Array, w: number, h: number): void {
    const e = this.entries.get(sourceId)
    if (!e) return
    e.bg.process(rgba, w, h)
    const win = e.fr.frame(rgba, w, h)
    applyFramingRgba(rgba, w, h, win)
  }

  /** Notices for effects that turned themselves off (shown in the Inspector). */
  notices(): LiveEffectNotice[] {
    const out: LiveEffectNotice[] = []
    for (const [sourceId, e] of this.entries) {
      const b = e.bg.status().notice
      if (b) out.push({ sourceId, kind: 'background', message: b })
      if (e.fr.notice) out.push({ sourceId, kind: 'framing', message: e.fr.notice })
    }
    return out
  }
}

export interface EffectEditResult {
  set: LiveSceneSet
  error: string | null
}

function patchSource(set: LiveSceneSet, sourceId: string, patch: Partial<LiveSource>): EffectEditResult {
  if (!set.sources.some((s) => s.id === sourceId)) return { set, error: 'Source not found' }
  return { set: { ...set, sources: set.sources.map((s) => (s.id === sourceId ? { ...s, ...patch } : s)) }, error: null }
}

/** Merge a partial background change (clamped). Caller wraps with undo (pushLiveUndo of the before set). */
export function setSourceBackground(set: LiveSceneSet, sourceId: string, change: Partial<LiveBackgroundSettings>): EffectEditResult {
  const cur = cleanLiveBackground(set.sources.find((s) => s.id === sourceId)?.background ?? DEFAULT_LIVE_BACKGROUND)
  return patchSource(set, sourceId, { background: cleanLiveBackground({ ...cur, ...change }) })
}

export function setSourceFraming(set: LiveSceneSet, sourceId: string, change: Partial<LiveFramingSettings>): EffectEditResult {
  const cur = cleanLiveFraming(set.sources.find((s) => s.id === sourceId)?.framing ?? DEFAULT_LIVE_FRAMING)
  return patchSource(set, sourceId, { framing: cleanLiveFraming({ ...cur, ...change }) })
}
