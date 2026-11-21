import { useCallback, useEffect, useRef, useState } from 'react'
import { Button, Notice } from '../ui'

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
}
interface LibraryRow { id: string; label: string; createdAt: number; chunks: number; protected: boolean; locked: boolean; problems: string[] }
interface Recoverable { id: string; journal?: { sourceLabel?: string; createdAt?: number } | null }

function api(): CaptureApi | null {
  return (window as unknown as { api?: { capture?: CaptureApi } }).api?.capture ?? null
}

/**
 * Screen recording (CAP-record-ui cp3). Dark: while the main-process flag is off every capture call rejects and this renders nothing.
 * While recording, a visible indicator with an immediate Stop stays on screen; nothing records without the person pressing Record
 * and choosing a screen in the main-process dialog.
 */
export function CaptureRecordPanel(): React.JSX.Element | null {
  const [available, setAvailable] = useState(false)
  const [recording, setRecording] = useState(false)
  const [paused, setPaused] = useState(false)
  const [error, setError] = useState('')
  const [library, setLibrary] = useState<LibraryRow[]>([])
  const [recover, setRecover] = useState<Recoverable[]>([])
  const recorder = useRef<MediaRecorder | null>(null)
  const stream = useRef<MediaStream | null>(null)
  const pending = useRef<Promise<unknown>>(Promise.resolve())

  const refresh = useCallback(async () => {
    const c = api()
    if (!c) return
    try {
      await c.state()
      setAvailable(true)
      setLibrary((await c.library()) as LibraryRow[])
      setRecover((await c.recoverable()) as Recoverable[])
    } catch {
      setAvailable(false)
    }
  }, [])

  useEffect(() => {
    void refresh()
    return () => {
      recorder.current?.state !== 'inactive' && recorder.current?.stop()
      stream.current?.getTracks().forEach((t) => t.stop())
    }
  }, [refresh])

  const finish = useCallback(async () => {
    stream.current?.getTracks().forEach((t) => t.stop())
    stream.current = null
    recorder.current = null
    setRecording(false)
    setPaused(false)
    try {
      await pending.current
      await api()?.stop()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not finish the recording.')
    }
    await refresh()
  }, [refresh])

  const start = useCallback(async () => {
    const c = api()
    if (!c) return
    setError('')
    try {
      const v = (await c.start(true)) as { session?: { state?: string } }
      if (v?.session?.state !== 'recording') return // cancelled in the screen dialog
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
    } catch (e) {
      stream.current?.getTracks().forEach((t) => t.stop())
      stream.current = null
      try { await c.stop() } catch { /* nothing was recording */ }
      setError(e instanceof Error ? e.message : 'Could not start recording.')
      await refresh()
    }
  }, [finish, refresh])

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

  if (!available) return null
  return (
    <section className="capture-record" data-testid="capture-record" aria-label="Screen recording">
      {error ? <Notice tone="warn">{error}</Notice> : null}
      {recording ? (
        <div className="row wrap" role="status" data-testid="capture-indicator" style={{ gap: 8 }}>
          <strong>{paused ? 'Recording paused' : 'Recording your screen'}</strong>
          <Button type="button" onClick={() => void togglePause()}>{paused ? 'Resume' : 'Pause'}</Button>
          <Button type="button" kind="primary" data-testid="capture-stop" onClick={stop}>Stop</Button>
        </div>
      ) : (
        <Button type="button" kind="primary" data-testid="capture-record-button" onClick={() => void start()}>Record screen…</Button>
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
    </section>
  )
}
