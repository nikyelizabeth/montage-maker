import { useCallback, useEffect, useRef, useState } from 'react'
import {
  CAPTURE_DELAY_PRESETS_MS,
  CAPTURE_INTERVAL_PRESETS_MS,
  type CaptureArmStatus,
  type CaptureScheduleMode
} from '../../../shared/captureSchedule'
import {
  REPLAY_DEFAULT_SECONDS,
  REPLAY_MAX_SECONDS,
  REPLAY_MIN_SECONDS,
  type ReplayStatus
} from '../../../shared/captureReplay'
import { Button, Checkbox, Dialog, Notice, Select } from '../ui'

interface CaptureApi {
  state: () => Promise<unknown>
  start: (userInitiated: boolean) => Promise<unknown>
  chunk: (bytes: Uint8Array) => Promise<unknown>
  pause: () => Promise<unknown>
  resume: () => Promise<unknown>
  stop: () => Promise<unknown>
  recoverable: () => Promise<unknown>
  library: () => Promise<unknown>
  discard: (id: string, userInitiated: boolean) => Promise<unknown>
  marker: (opts?: { name?: string; color?: string }) => Promise<unknown>
  replayConfig: (seconds: number | null) => Promise<unknown>
  replayPreview: () => Promise<unknown>
  replaySave: (userInitiated: boolean) => Promise<unknown>
  arm: (body: { mode: CaptureScheduleMode; everyMs: number; maxFires?: number }, userInitiated: boolean) => Promise<unknown>
  armCancel: (userInitiated: boolean) => Promise<unknown>
  onScheduleFire?: (cb: (payload: unknown) => void) => () => void
}
interface LibraryRow { id: string; label: string; createdAt: number; chunks: number; protected: boolean; locked: boolean; problems: string[] }
interface Recoverable { id: string; journal?: { sourceLabel?: string; createdAt?: number } | null }
interface StateView {
  session?: { state?: string }
  schedule?: CaptureArmStatus
}
interface ReplayPreview {
  seconds: number
  chunks: number
  bytes: number
}

/** Presets shown in the Save-last control (clamped by the shared min/max). */
export const REPLAY_UI_PRESETS_SEC = [15, 30, 60, 120] as const

function api(): CaptureApi | null {
  return (window as unknown as { api?: { capture?: CaptureApi } }).api?.capture ?? null
}

function delayLabel(ms: number): string {
  return `${ms / 1000} s`
}

function intervalLabel(ms: number): string {
  if (ms >= 60_000 && ms % 60_000 === 0) {
    const m = ms / 60_000
    return m === 1 ? '1 min' : `${m} min`
  }
  return `${ms / 1000} s`
}

function formatMb(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 MB'
  if (bytes >= 1e9) return `${(bytes / 1e9).toFixed(1)} GB`
  if (bytes >= 1e6) return `${(bytes / 1e6).toFixed(1)} MB`
  return `${Math.max(1, Math.round(bytes / 1e3))} KB`
}

/** Buffer budget line for the recording indicator (CAP-markers-ui). */
export function formatReplayBudget(st: Pick<ReplayStatus, 'enabled' | 'heldSeconds' | 'heldBytes' | 'maxBytes' | 'keepSeconds' | 'truncated'>): string {
  if (!st.enabled) return 'Save last: off'
  const held = Math.max(0, Math.round(st.heldSeconds))
  const keep = Math.max(REPLAY_MIN_SECONDS, Math.min(REPLAY_MAX_SECONDS, Math.round(st.keepSeconds)))
  const base = `Buffer ${held}s of ${keep}s · ${formatMb(st.heldBytes)} of ${formatMb(st.maxBytes)}`
  return st.truncated ? `${base} (disk limit)` : base
}

/** Preview dialog body summary. */
export function formatReplayPreviewSummary(p: ReplayPreview): string {
  const sec = Math.max(0, Math.round(p.seconds))
  return `${sec} s · ${p.chunks} chunk${p.chunks === 1 ? '' : 's'} · ${formatMb(p.bytes)}`
}

/**
 * Screen recording (CAP-record-ui + CAP-schedule + CAP-markers-ui). Dark: while the main-process flag is off every capture call
 * rejects and this renders nothing. Delayed / interval arming is explicit; cancel before the timer fires leaves no
 * capture. When a timer fires, main starts the session (same broker + indicator rules) and this attaches MediaRecorder.
 * Markers (M) and Save-last use the existing capture IPC only.
 */
export function CaptureRecordPanel(): React.JSX.Element | null {
  const [available, setAvailable] = useState(false)
  const [recording, setRecording] = useState(false)
  const [paused, setPaused] = useState(false)
  const [error, setError] = useState('')
  const [library, setLibrary] = useState<LibraryRow[]>([])
  const [recover, setRecover] = useState<Recoverable[]>([])
  const [mode, setMode] = useState<CaptureScheduleMode>('delay')
  const [everyMs, setEveryMs] = useState<number>(CAPTURE_DELAY_PRESETS_MS[1] ?? 5_000)
  const [schedule, setSchedule] = useState<CaptureArmStatus | null>(null)
  const [replayOn, setReplayOn] = useState(false)
  const [replaySeconds, setReplaySeconds] = useState<number>(REPLAY_DEFAULT_SECONDS)
  const [replayStatus, setReplayStatus] = useState<ReplayStatus | null>(null)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [preview, setPreview] = useState<ReplayPreview | null>(null)
  const [markerNotice, setMarkerNotice] = useState('')
  const recorder = useRef<MediaRecorder | null>(null)
  const stream = useRef<MediaStream | null>(null)
  const pending = useRef<Promise<unknown>>(Promise.resolve())
  const attachMedia = useRef<() => Promise<void>>(async () => {})
  const recordingRef = useRef(false)
  const pausedRef = useRef(false)

  recordingRef.current = recording
  pausedRef.current = paused

  const refreshReplay = useCallback(async () => {
    const c = api()
    if (!c?.replayPreview) return
    try {
      const r = (await c.replayPreview()) as { status?: ReplayStatus; preview?: ReplayPreview | null }
      if (r?.status) {
        setReplayStatus(r.status)
        setReplayOn(r.status.enabled)
        if (r.status.enabled && r.status.keepSeconds) setReplaySeconds(r.status.keepSeconds)
      }
    } catch { /* flag off */ }
  }, [])

  const refresh = useCallback(async () => {
    const c = api()
    if (!c) return
    try {
      const v = (await c.state()) as StateView
      setAvailable(true)
      setLibrary((await c.library()) as LibraryRow[])
      setRecover((await c.recoverable()) as Recoverable[])
      if (v?.schedule) setSchedule(v.schedule)
      const live = v?.session?.state === 'recording' || v?.session?.state === 'paused'
      if (!live) {
        setRecording(false)
        setPaused(false)
      }
      await refreshReplay()
    } catch {
      setAvailable(false)
    }
  }, [refreshReplay])

  const finish = useCallback(async () => {
    stream.current?.getTracks().forEach((t) => t.stop())
    stream.current = null
    recorder.current = null
    setRecording(false)
    setPaused(false)
    setPreviewOpen(false)
    setPreview(null)
    setMarkerNotice('')
    try {
      await pending.current
      await api()?.stop()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not finish the recording.')
    }
    await refresh()
  }, [refresh])

  const attachRecorder = useCallback(async () => {
    const c = api()
    if (!c) return
    setError('')
    try {
      const s = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false })
      stream.current = s
      const r = new MediaRecorder(s, { mimeType: 'video/webm' })
      recorder.current = r
      pending.current = Promise.resolve()
      r.ondataavailable = (ev) => {
        if (ev.data.size === 0) return
        pending.current = pending.current.then(async () => c.chunk(new Uint8Array(await ev.data.arrayBuffer())))
      }
      r.onstop = () => void finish()
      s.getVideoTracks()[0]?.addEventListener('ended', () => { if (r.state !== 'inactive') r.stop() })
      r.start(2000)
      setRecording(true)
      setPaused(false)
      if (replayOn) {
        try { await c.replayConfig(replaySeconds) } catch { /* buffer optional */ }
      }
      await refreshReplay()
    } catch (e) {
      stream.current?.getTracks().forEach((t) => t.stop())
      stream.current = null
      try { await c.stop() } catch { /* nothing was recording */ }
      setError(e instanceof Error ? e.message : 'Could not start recording.')
      await refresh()
    }
  }, [finish, refresh, refreshReplay, replayOn, replaySeconds])

  attachMedia.current = attachRecorder

  useEffect(() => {
    void refresh()
    const c = api()
    const off = c?.onScheduleFire?.((payload) => {
      const p = payload as { ok?: boolean; notice?: string | null }
      if (p?.notice) setError(p.notice)
      if (p?.ok) void attachMedia.current()
      else void refresh()
    })
    const poll = window.setInterval(() => {
      void (async () => {
        try {
          const v = (await api()?.state()) as StateView | undefined
          if (v?.schedule) setSchedule(v.schedule)
          if (recordingRef.current) await refreshReplay()
        } catch { /* flag off */ }
      })()
    }, 250)
    return () => {
      off?.()
      window.clearInterval(poll)
      recorder.current?.state !== 'inactive' && recorder.current?.stop()
      stream.current?.getTracks().forEach((t) => t.stop())
    }
  }, [refresh, refreshReplay])

  const addMarker = useCallback(async () => {
    const c = api()
    if (!c?.marker || !recordingRef.current || pausedRef.current) return
    setMarkerNotice('')
    try {
      const r = (await c.marker()) as { marker?: { name?: string } | null; notice?: string | null }
      if (r?.notice) setMarkerNotice(r.notice)
      else if (r?.marker?.name) setMarkerNotice(`Added ${r.marker.name}`)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not add a marker.')
    }
  }, [])

  useEffect(() => {
    if (!recording) return
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== 'm' && e.key !== 'M') return
      if (e.ctrlKey || e.metaKey || e.altKey) return
      const t = e.target as HTMLElement | null
      if (t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable)) return
      e.preventDefault()
      void addMarker()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [recording, addMarker])

  const setReplay = useCallback(async (on: boolean, seconds: number) => {
    const c = api()
    if (!c?.replayConfig) return
    setError('')
    try {
      const st = (await c.replayConfig(on ? seconds : null)) as ReplayStatus
      setReplayOn(st.enabled)
      setReplaySeconds(st.keepSeconds || seconds)
      setReplayStatus(st)
      if (st.notice) setError(st.notice)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not change Save last.')
    }
  }, [])

  const openPreview = useCallback(async () => {
    const c = api()
    if (!c?.replayPreview) return
    setError('')
    try {
      const r = (await c.replayPreview()) as { status?: ReplayStatus; preview?: ReplayPreview | null }
      if (r?.status) setReplayStatus(r.status)
      if (!r?.preview) {
        setError('Nothing is in the Save-last buffer yet.')
        return
      }
      setPreview(r.preview)
      setPreviewOpen(true)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not preview the buffer.')
    }
  }, [])

  const confirmSaveLast = useCallback(async () => {
    const c = api()
    if (!c?.replaySave) return
    setError('')
    try {
      const r = (await c.replaySave(true)) as { journal?: { id?: string } | null; status?: ReplayStatus }
      if (r?.status) setReplayStatus(r.status)
      setPreviewOpen(false)
      setPreview(null)
      if (!r?.journal) {
        setError('Nothing was saved from the buffer.')
        return
      }
      await refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save the last seconds.')
    }
  }, [refresh])

  const start = useCallback(async () => {
    const c = api()
    if (!c) return
    setError('')
    try {
      const v = (await c.start(true)) as StateView
      if (v?.session?.state !== 'recording') return
      await attachRecorder()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not start recording.')
      await refresh()
    }
  }, [attachRecorder, refresh])

  const stop = useCallback(() => {
    const r = recorder.current
    if (r && r.state !== 'inactive') r.stop()
    else void finish()
  }, [finish])

  const togglePause = useCallback(async () => {
    const c = api()
    const r = recorder.current
    if (!c || !r) return
    try {
      if (paused) { r.resume(); await c.resume() } else { r.pause(); await c.pause() }
      setPaused(!paused)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not change the recording.')
    }
  }, [paused])

  const discard = useCallback(async (id: string) => {
    try {
      await api()?.discard(id, true)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not discard the recording.')
    }
    await refresh()
  }, [refresh])

  const arm = useCallback(async () => {
    const c = api()
    if (!c?.arm) return
    setError('')
    try {
      const v = (await c.arm({ mode, everyMs }, true)) as StateView
      if (v?.schedule) setSchedule(v.schedule)
      if (v?.schedule?.notice) setError(v.schedule.notice)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not arm the timer.')
    }
  }, [everyMs, mode])

  const cancelArm = useCallback(async () => {
    const c = api()
    if (!c?.armCancel) return
    try {
      const v = (await c.armCancel(true)) as StateView
      if (v?.schedule) setSchedule(v.schedule)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not cancel the timer.')
    }
  }, [])

  const presets = mode === 'delay' ? CAPTURE_DELAY_PRESETS_MS : CAPTURE_INTERVAL_PRESETS_MS
  const armed = schedule?.phase === 'armed'
  const budgetLine = replayStatus ? formatReplayBudget(replayStatus) : (replayOn ? formatReplayBudget({
    enabled: true,
    heldSeconds: 0,
    heldBytes: 0,
    maxBytes: 512 * 1024 * 1024,
    keepSeconds: replaySeconds,
    truncated: false
  }) : 'Save last: off')

  if (!available) return null
  return (
    <section className="capture-record" data-testid="capture-record" aria-label="Screen recording">
      {error ? <Notice tone="warn">{error}</Notice> : null}
      {markerNotice ? <Notice tone="accent" testId="capture-marker-notice">{markerNotice}</Notice> : null}
      <div className="row wrap" data-testid="capture-save-last" data-setting="capture-save-last" style={{ gap: 8, marginBottom: 8 }} aria-label="Save last seconds">
        <Checkbox
          label="Save last"
          checked={replayOn}
          testId="capture-save-last-toggle"
          title="Keep the last N seconds of a recording you start (encrypted on a protected profile)"
          onChange={(on) => void setReplay(on, replaySeconds)}
        />
        <Select
          label="Seconds"
          value={String(replaySeconds)}
          disabled={!replayOn}
          onChange={(v) => {
            const n = Number(v)
            setReplaySeconds(n)
            if (replayOn) void setReplay(true, n)
          }}
          options={REPLAY_UI_PRESETS_SEC.map((s) => ({ value: String(s), label: `${s} s` }))}
        />
        <span className="muted" data-testid="capture-save-last-budget">{budgetLine}</span>
      </div>
      {recording ? (
        <div className="row wrap" role="status" data-testid="capture-indicator" style={{ gap: 8 }}>
          <strong>{paused ? 'Recording paused' : 'Recording your screen'}</strong>
          <Button type="button" onClick={() => void togglePause()}>{paused ? 'Resume' : 'Pause'}</Button>
          <Button
            type="button"
            data-testid="capture-marker"
            title="Add a marker at the current recorded time (M)"
            disabled={paused}
            onClick={() => void addMarker()}
          >
            Marker
          </Button>
          <Button
            type="button"
            data-testid="capture-save-last-preview"
            disabled={!replayOn}
            title="Preview what Save last would keep"
            onClick={() => void openPreview()}
          >
            Preview last…
          </Button>
          <Button type="button" kind="primary" data-testid="capture-stop" onClick={stop}>Stop</Button>
        </div>
      ) : (
        <>
          <Button type="button" kind="primary" data-testid="capture-record-button" onClick={() => void start()} disabled={armed}>
            Record screen…
          </Button>
          <div className="row wrap" data-testid="capture-schedule" data-setting="capture-schedule" style={{ gap: 8, marginTop: 8 }} aria-label="Scheduled recording">
            <Select
              label="When"
              value={mode}
              disabled={armed}
              onChange={(v) => {
                const next = v === 'interval' ? 'interval' : 'delay'
                setMode(next)
                setEveryMs(next === 'delay' ? (CAPTURE_DELAY_PRESETS_MS[1] ?? 5_000) : (CAPTURE_INTERVAL_PRESETS_MS[0] ?? 5_000))
              }}
              options={[
                { value: 'delay', label: 'Delay' },
                { value: 'interval', label: 'Interval' }
              ]}
            />
            <Select
              label={mode === 'delay' ? 'Wait' : 'Every'}
              value={String(everyMs)}
              disabled={armed}
              onChange={(v) => setEveryMs(Number(v))}
              options={presets.map((ms) => ({
                value: String(ms),
                label: mode === 'delay' ? delayLabel(ms) : intervalLabel(ms)
              }))}
            />
            {armed ? (
              <Button type="button" data-testid="capture-arm-cancel" onClick={() => void cancelArm()}>Cancel timer</Button>
            ) : (
              <Button type="button" data-testid="capture-arm" onClick={() => void arm()}>
                {mode === 'delay' ? 'Arm delay' : 'Arm interval'}
              </Button>
            )}
          </div>
          {armed && schedule?.visible ? (
            <Notice tone="accent" testId="capture-arm-status">{schedule.label || 'Timer armed'}</Notice>
          ) : null}
        </>
      )}
      {recover.length > 0 ? (
        <Notice tone="accent" testId="capture-recover">
          {recover.length === 1 ? 'A recording was interrupted and what was saved is kept.' : `${recover.length} recordings were interrupted and what was saved is kept.`}
          {recover.map((r) => (
            <span key={r.id} className="row" style={{ gap: 8 }}>
              {r.journal?.sourceLabel ?? 'Screen'}
              <Button type="button" onClick={() => void discard(r.id)}>Discard</Button>
            </span>
          ))}
        </Notice>
      ) : null}
      {library.length > 0 ? (
        <ul className="capture-library" data-testid="capture-library" aria-label="Finished recordings">
          {library.map((c) => (
            <li key={c.id} className="row" style={{ gap: 8 }}>
              <span>{c.label} · {new Date(c.createdAt).toLocaleString()}{c.protected ? ' · Private' : ''}</span>
              {c.problems.length > 0 ? <span className="muted">{c.problems.length} problem(s) found</span> : null}
              <Button type="button" disabled={recording} onClick={() => void discard(c.id)}>Discard</Button>
            </li>
          ))}
        </ul>
      ) : null}
      {previewOpen && preview ? (
        <Dialog
          title="Save last seconds"
          size="S"
          onClose={() => { setPreviewOpen(false); setPreview(null) }}
          actions={
            <>
              <Button type="button" onClick={() => { setPreviewOpen(false); setPreview(null) }}>Cancel</Button>
              <Button type="button" kind="primary" data-testid="capture-save-last-confirm" data-primary onClick={() => void confirmSaveLast()}>
                Save
              </Button>
            </>
          }
        >
          <p data-testid="capture-save-last-preview-body">
            Save a new recording with the buffered clip ({formatReplayPreviewSummary(preview)}). The current recording keeps going.
          </p>
        </Dialog>
      ) : null}
    </section>
  )
}
