/**
 * Screen-capture UI session (FIX-UIREVIEW-CAP-record-core).
 *
 * Preferences hosts the Record / schedule / Library chrome, but MediaRecorder must survive
 * Preferences closing so an unmistakable indicator + Stop stay one click away on every screen.
 * This module is the window-level session: start/stop/pause, subscribe for the header indicator.
 * Main-process capture IPC remains authoritative for encrypted segments; this never bypasses it.
 */
import { useSyncExternalStore } from 'react'

interface CaptureApi {
  state: () => Promise<unknown>
  start: (userInitiated: boolean) => Promise<unknown>
  chunk: (bytes: Uint8Array) => Promise<unknown>
  pause: () => Promise<unknown>
  resume: () => Promise<unknown>
  stop: () => Promise<unknown>
  replayConfig?: (seconds: number | null) => Promise<unknown>
  replayPreview?: () => Promise<unknown>
  onScheduleFire?: (cb: (payload: unknown) => void) => () => void
  scheduleAck?: () => Promise<unknown>
  scheduleUnack?: () => Promise<unknown>
}

interface StateView {
  session?: { state?: string }
}

export interface CaptureUiSessionState {
  /** Feature flag / preload bridge is available. */
  available: boolean
  recording: boolean
  paused: boolean
  error: string
}

const IDLE: CaptureUiSessionState = { available: false, recording: false, paused: false, error: '' }

let state: CaptureUiSessionState = IDLE
const listeners = new Set<() => void>()

let recorder: MediaRecorder | null = null
let stream: MediaStream | null = null
let pending: Promise<unknown> = Promise.resolve()
let replayOn = false
let replaySeconds = 30
let scheduleOff: (() => void) | null = null

function api(): CaptureApi | null {
  return (window as unknown as { api?: { capture?: CaptureApi } }).api?.capture ?? null
}

function publish(patch: Partial<CaptureUiSessionState>): void {
  const next = { ...state, ...patch }
  if (
    next.available === state.available &&
    next.recording === state.recording &&
    next.paused === state.paused &&
    next.error === state.error
  ) {
    return
  }
  state = next
  for (const l of listeners) l()
}

export function captureUiSessionState(): CaptureUiSessionState {
  return state
}

export function setCaptureUiReplayPrefs(on: boolean, seconds: number): void {
  replayOn = on
  replaySeconds = seconds
}

async function finish(): Promise<void> {
  stream?.getTracks().forEach((t) => t.stop())
  stream = null
  recorder = null
  publish({ recording: false, paused: false })
  try {
    await pending
    await api()?.stop()
  } catch (e) {
    publish({ error: e instanceof Error ? e.message : 'Could not finish the recording.' })
  }
}

async function attachRecorder(): Promise<void> {
  const c = api()
  if (!c) return
  publish({ error: '' })
  try {
    const s = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false })
    stream = s
    const r = new MediaRecorder(s, { mimeType: 'video/webm' })
    recorder = r
    pending = Promise.resolve()
    r.ondataavailable = (ev) => {
      if (ev.data.size === 0) return
      pending = pending.then(async () => c.chunk(new Uint8Array(await ev.data.arrayBuffer())))
    }
    r.onstop = () => {
      void finish()
    }
    s.getVideoTracks()[0]?.addEventListener('ended', () => {
      if (r.state !== 'inactive') r.stop()
    })
    r.start(2000)
    publish({ recording: true, paused: false })
    if (replayOn && c.replayConfig) {
      try {
        await c.replayConfig(replaySeconds)
      } catch {
        /* buffer optional */
      }
    }
  } catch (e) {
    stream?.getTracks().forEach((t) => t.stop())
    stream = null
    try {
      await c.stop()
    } catch {
      /* nothing was recording */
    }
    publish({
      recording: false,
      paused: false,
      error: e instanceof Error ? e.message : 'Could not start recording.'
    })
  }
}

/** Probe the capture bridge; start listening for schedule fires once. */
export async function refreshCaptureUiSession(): Promise<void> {
  const c = api()
  if (!c) {
    publish({ available: false })
    return
  }
  try {
    const v = (await c.state()) as StateView
    publish({ available: true })
    const live = v?.session?.state === 'recording' || v?.session?.state === 'paused'
    if (!live && !recorder) {
      publish({ recording: false, paused: false })
    } else if (v?.session?.state === 'paused') {
      publish({ recording: true, paused: true })
    } else if (live) {
      publish({ recording: true, paused: false })
    }
    if (!scheduleOff && c.onScheduleFire) {
      scheduleOff = c.onScheduleFire((payload) => {
        const p = payload as { ok?: boolean; notice?: string | null }
        if (p?.notice) publish({ error: p.notice })
        if (p?.ok) void attachRecorder()
        else void refreshCaptureUiSession()
      })
    }
    // Acknowledge only once the listener is attached; the header indicator (CaptureRecordIndicator) renders from this session state.
    if (scheduleOff) await c.scheduleAck?.()
  } catch {
    publish({ available: false })
  }
}

/** User-initiated Record screen… (system picker). Returns false when the bridge is missing. */
export async function startCaptureUiSession(): Promise<boolean> {
  const c = api()
  if (!c) return false
  publish({ error: '' })
  try {
    const v = (await c.start(true)) as StateView
    if (v?.session?.state !== 'recording') return true
    await attachRecorder()
    return true
  } catch (e) {
    publish({ error: e instanceof Error ? e.message : 'Could not start recording.' })
    await refreshCaptureUiSession()
    return true
  }
}

export function stopCaptureUiSession(): void {
  const r = recorder
  if (r && r.state !== 'inactive') r.stop()
  else void finish()
}

export async function toggleCaptureUiPause(): Promise<void> {
  const c = api()
  const r = recorder
  if (!c || !r || !state.recording) return
  try {
    if (state.paused) {
      r.resume()
      await c.resume()
      publish({ paused: false })
    } else {
      r.pause()
      await c.pause()
      publish({ paused: true })
    }
  } catch (e) {
    publish({ error: e instanceof Error ? e.message : 'Could not change the recording.' })
  }
}

/** Tests / window teardown. */
export function resetCaptureUiSession(): void {
  scheduleOff?.()
  scheduleOff = null
  void api()?.scheduleUnack?.()
  if (recorder && recorder.state !== 'inactive') {
    try {
      recorder.onstop = null
      recorder.stop()
    } catch {
      /* ignore */
    }
  }
  stream?.getTracks().forEach((t) => t.stop())
  recorder = null
  stream = null
  pending = Promise.resolve()
  state = IDLE
  for (const l of listeners) l()
}

export function useCaptureUiSession(): CaptureUiSessionState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => void listeners.delete(l)
    },
    captureUiSessionState,
    captureUiSessionState
  )
}

/** In-app check hook: force the header indicator without a real MediaRecorder (null-device harness). */
if (typeof window !== 'undefined') {
  ;(window as unknown as { __mmCaptureUi?: unknown }).__mmCaptureUi = {
    forceRecording: (on: boolean, paused = false) => {
      publish({ available: true, recording: !!on, paused: !!on && !!paused, error: '' })
    },
    state: () => captureUiSessionState(),
    stop: () => stopCaptureUiSession()
  }
}
