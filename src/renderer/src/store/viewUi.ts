import { useSyncExternalStore } from 'react'
import { applyUi, emptyUi, extrapolate, parseMusicMeterMessage, type MusicMeterFrame, type UiClock, type UiIntent, type UiMessage, type UiState } from '../../../shared/uiSync'
import { setActivePreview } from '../preview/active'
import type { PreviewEngine, PreviewState } from '../preview/engine'
import { mirrorLoudness } from '../preview/loudness'
import { setMonitor, setMonitorRouter } from '../preview/monitor'
import { applyRemoteSelection, setSelectionRouter } from './selection'
import { applyRemoteTimelineView, setTimelineViewRouter } from './timelineView'
import { applyRemoteMusicSelection, setMusicSelectionRouter } from './musicSelection'
import { isViewWindow } from './project'

/**
 * The editor's shared UI state in a pop-out window (D3.6). Read with `useUi()`; change only through `uiSet` and
 * `uiCmd`, which send an intent to the editor (the editor decides, validates, and publishes the result back).
 * `RemotePreview` stands in for the preview engine in this window so panels written for the editor (`activePreview()`,
 * `usePreviewState()`) work unchanged: it reports the editor's clock and sends transport to the editor.
 * Not used in the editor window.
 */
let state: UiState = emptyUi()
const listeners = new Set<() => void>()
let started = false

const send = (i: UiIntent): void => window.api.ui.send(i)

export function uiSet(key: 'selection' | 'scenes' | 'panel' | 'timelineView' | 'musicSelection', value: unknown): void {
  send({ kind: 'set', key, value })
}

/** Asks the editor to run a command; `focus` brings the editor forward (the command opens a dialog there). */
export function uiCmd(name: string, args?: unknown, focus = false): void {
  send({ kind: 'cmd', name, ...(args === undefined ? {} : { args }) })
  if (focus) window.api.ui.focusEditor()
}

const EMPTY_STATE: PreviewState = { time: 0, duration: 0, fps: 30, playing: false, buffering: false, preparing: { ready: 0, total: 0, failed: 0 } }

export class RemotePreview {
  private clock: UiClock | null = null
  private at = 0
  private readonly subs = new Set<(s: PreviewState) => void>()
  private st: PreviewState = EMPTY_STATE
  private ids = ''
  private touched = 0
  private offTimer: ReturnType<typeof setTimeout> | null = null

  update(c: UiClock | null): void {
    this.clock = c
    this.at = performance.now()
    if (!c) {
      this.st = EMPTY_STATE
    } else {
      const o = this.st
      if (o.time !== c.time || o.rate !== c.rate || o.dir !== c.dir || o.skipped !== c.skipped || o.duration !== c.duration || o.fps !== c.fps || o.playing !== c.playing || o.buffering !== c.buffering || o.preparing.ready !== c.preparing.ready || o.preparing.total !== c.preparing.total || o.preparing.failed !== c.preparing.failed) {
        this.st = { time: c.time, duration: c.duration, fps: c.fps, playing: c.playing, rate: c.rate, dir: c.dir, skipped: c.skipped, buffering: c.buffering, preparing: c.preparing }
        for (const s of this.subs) s(this.st)
      }
    }
  }

  getState(): PreviewState {
    return this.st
  }

  /** The editor's clock, run on while it plays. */
  now(): number {
    const c = this.clock
    if (!c) return 0
    return c.playing ? extrapolate(c, (performance.now() - this.at) / 1000) : c.now
  }

  get rate(): number {
    return this.clock?.rate ?? 1
  }

  setRate(r: number): void {
    uiCmd('rate', r)
  }

  stop(): void {
    uiCmd('stop')
  }

  playReverse(): Promise<void> {
    uiCmd('reverse')
    return Promise.resolve()
  }

  subscribe(cb: (s: PreviewState) => void): () => void {
    this.subs.add(cb)
    cb(this.st)
    return () => this.subs.delete(cb)
  }

  seek(t: number): void {
    uiCmd('seek', Math.max(0, t))
  }
  async play(): Promise<void> {
    uiCmd('play')
  }
  pause(): void {
    uiCmd('pause')
  }
  toggle(): void {
    uiCmd('toggle')
  }
  step(frames: number): void {
    uiCmd('step', frames)
  }
  setFlashing(on: boolean): void {
    uiCmd('flash', on)
  }
  get isFlashing(): boolean {
    return this.clock?.flashing ?? false
  }
  get loudnessKey(): string | null {
    return this.clock?.loudnessKey ?? null
  }

  /** Reading meters asks the editor to send them; the ask lapses a couple of seconds after the last read. */
  private wantMeters(ids: string[]): void {
    const key = ids.join('\n')
    const t = performance.now()
    if (key !== this.ids || t - this.touched > 1000) {
      this.ids = key
      this.touched = t
      uiCmd('meters', { on: true, ids })
    }
    if (this.offTimer) clearTimeout(this.offTimer)
    this.offTimer = setTimeout(() => {
      this.ids = ''
      this.touched = 0
      uiCmd('meters', { on: false, ids: [] })
    }, 2000)
  }
  levels(): UiClock['levels'] {
    this.wantMeters(this.ids ? this.ids.split('\n') : [])
    return this.clock?.levels ?? { music: 0, panels: 0, master: 0, clipping: false, dropped: 0 }
  }
  channelLevels(ids: string[]): Record<string, number> {
    this.wantMeters(ids)
    return this.clock?.channels ?? {}
  }
}

const remote = new RemotePreview()
let applyingMonitor = false

/**
 * DAW-CARRY-5c: the music meters relayed by the editor (only a Music mixer pop-out gets them: the editor accepts the ask only from
 * a window main names `musicMixer`). Subscribing asks the editor and renews the ask every second while the window is visible;
 * the last unsubscribe, or the window being hidden, withdraws it (the editor also lets an ask lapse after 3 s).
 */
const meterListeners = new Set<(f: MusicMeterFrame) => void>()
let meterRenew: ReturnType<typeof setInterval> | null = null
let meterAsking = false
const setMeterAsk = (on: boolean): void => {
  if (on === meterAsking && !on) return
  meterAsking = on
  uiCmd('musicMeters', { on })
}
const meterVisibility = (): void => {
  if (document.visibilityState === 'hidden') setMeterAsk(false)
  else if (meterListeners.size) setMeterAsk(true)
}

/** Music meter reports for this window: the audio service's own in the editor, the editor's relayed frames in a pop-out. */
export const onAudioMeters = (cb: (m: unknown) => void): (() => void) => (isViewWindow() ? onMusicMeters(cb) : window.api.audio.onMeters(cb))

export function onMusicMeters(cb: (f: MusicMeterFrame) => void): () => void {
  meterListeners.add(cb)
  if (!meterRenew) {
    if (document.visibilityState !== 'hidden') setMeterAsk(true)
    meterRenew = setInterval(() => {
      if (document.visibilityState !== 'hidden') setMeterAsk(true)
    }, 1000)
    document.addEventListener('visibilitychange', meterVisibility)
  }
  return () => {
    meterListeners.delete(cb)
    if (meterListeners.size || !meterRenew) return
    clearInterval(meterRenew)
    meterRenew = null
    document.removeEventListener('visibilitychange', meterVisibility)
    setMeterAsk(false)
  }
}

/** Starts following the editor's UI state; returns the stop function. */
export function startViewUi(): () => void {
  if (started) return () => {}
  started = true
  const apply = (m: UiMessage): void => {
    if (m?.kind === 'musicMeters') {
      // DAW-CARRY-5c: re-validated here (the editor built it, but every message is checked); never merged into the state.
      const frame = parseMusicMeterMessage(m)
      if (frame) for (const cb of meterListeners) cb(frame)
      return
    }
    if (m?.kind !== 'state' || !m.patch || typeof m.patch !== 'object') return
    const before = state
    state = applyUi(state, m)
    if (m.patch.selection) applyRemoteSelection(state.selection.keys, state.selection.anchor)
    if (m.patch.monitor) {
      applyingMonitor = true
      setMonitor(state.monitor)
      applyingMonitor = false
    }
    if (m.patch.loudness) mirrorLoudness(state.loudness)
    if (m.patch.timelineView) applyRemoteTimelineView(state.timelineView)
    if (m.patch.musicSelection) applyRemoteMusicSelection(state.musicSelection)
    if ('clock' in m.patch) {
      remote.update(state.clock)
      setActivePreview(state.clock ? (remote as unknown as PreviewEngine) : null)
    }
    if (state !== before) for (const l of listeners) l()
  }
  setMonitorRouter((m) => {
    if (!applyingMonitor) uiCmd('monitor', m)
  })
  setSelectionRouter((s) => uiSet('selection', { keys: [...s.keys], anchor: s.anchor }))
  setTimelineViewRouter((v) => uiSet('timelineView', v))
  setMusicSelectionRouter((s) => uiSet('musicSelection', s))
  const off = window.api.ui.onMessage(apply)
  return () => {
    off()
    setMusicSelectionRouter(null)
    setTimelineViewRouter(null)
    setSelectionRouter(null)
    setMonitorRouter(null)
    setActivePreview(null)
    started = false
  }
}

export function useUi(): UiState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => void listeners.delete(l)
    },
    () => state
  )
}
