import { useEffect, useRef, useState } from 'react'
import { validateRecStatus, validateTransportState, type RecStatusReport } from '../../../../shared/audioProtocol'
import { canArm, latencyIndicator, newMeter, updateMeter, type MeterState } from '../../../../shared/music/recording'
import { startRecording, stopRecording } from '../../store/musicRecord'
import { LevelMeter } from './Strip'

/**
 * Input strips of the recorder (DAW-C2b): arm, input meter with peak hold and a sticky clip light, the record button and the latency
 * indicator from the service's live report. Shown only when the main process says recording is available (the musicStudio flag,
 * DAW-C11: no longer limited to the test hooks). Input N records to the N-th audio track of the project (added when missing); a
 * finished take becomes clips in one undo step (store/musicRecord.ts). Where the audio is written is main's business.
 */
const MAX_DEFAULT_TRACKS = 8
type Reply = { ok: boolean; error?: string; status?: unknown }
type RecoverableInfo = { id: string; seconds: number | null; problems: string[]; locked: boolean; placementPending?: boolean }

export function RecordInputs(): React.JSX.Element | null {
  const [available, setAvailable] = useState(false)
  const [status, setStatus] = useState<RecStatusReport | null>(null)
  const [meters, setMeters] = useState<MeterState[]>([])
  const [error, setError] = useState('')
  const [note, setNote] = useState('')
  const [latency, setLatency] = useState<ReturnType<typeof latencyIndicator> | null>(null)
  const meterRef = useRef<MeterState[]>([])
  const [recoverable, setRecoverable] = useState<RecoverableInfo[]>([])
  const recoveryEpoch = useRef(0)
  const mounted = useRef(false)
  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false; recoveryEpoch.current++ }
  }, [])

  const take = (r: unknown): void => {
    const reply = r as Reply
    if (!reply.ok) return setError(reply.error ?? 'The recorder did not answer.')
    setError('')
    const v = validateRecStatus(reply.status)
    if (v.ok) setStatus(v.value)
  }

  useEffect(() => {
    let alive = true
    void window.api.audio.rec.available().then((r) => {
      if (alive && (r as { available?: boolean }).available === true) setAvailable(true)
    })
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    if (!available) return
    let recoveryTimer: ReturnType<typeof setTimeout> | undefined
    const offStatus = window.api.audio.rec.onStatus((raw) => {
      const v = validateRecStatus(raw)
      if (!v.ok) return
      const now = Date.now()
      meterRef.current = v.value.tracks.map((t, i) => updateMeter(meterRef.current[i] ?? newMeter(now), t.peak, now, t.clipped))
      setMeters(meterRef.current)
      setStatus(v.value)
    })
    const offTransport = window.api.audio.playback.onTransportState((raw) => {
      const v = validateTransportState(raw)
      if (v.ok) setLatency(latencyIndicator(v.value))
    })
    const offNotice = window.api.audio.rec.onNotice((raw) => {
      const m = (raw as { message?: unknown }).message
      if (typeof m === 'string') setError(m)
      clearTimeout(recoveryTimer)
      recoveryTimer = setTimeout(loadRecoverable, 500) // the flush finishes just after the notice
    })
    void window.api.audio.rec.status().then(take)
    return () => {
      offNotice()
      offStatus()
      offTransport()
      clearTimeout(recoveryTimer)
    }
  }, [available])

  const loadRecoverable = (): void => {
    const epoch = ++recoveryEpoch.current
    void window.api.security.get().then(async security => {
      if (!mounted.current || epoch !== recoveryEpoch.current) return
      if (security.locked || security.needsNewSecret || security.decoy) { setRecoverable([]); return }
      const reply = await window.api.audio.rec.recoverable() as { ok?: boolean; takes?: RecoverableInfo[] }
      if (mounted.current && epoch === recoveryEpoch.current) setRecoverable(reply.ok && Array.isArray(reply.takes) ? reply.takes : [])
    }).catch(() => { if (mounted.current && epoch === recoveryEpoch.current) setRecoverable([]) })
  }
  useEffect(() => {
    if (available) loadRecoverable()
    return window.api.security.onChanged(security => {
      recoveryEpoch.current++
      setRecoverable([])
      if (available && !security.locked && !security.needsNewSecret && !security.decoy) loadRecoverable()
    })
  }, [available])

  if (!available) return null

  const resolve = async (id: string, keep: boolean): Promise<void> => {
    const r = (await (keep ? window.api.audio.rec.keep(id) : window.api.audio.rec.discard(id))) as { ok?: boolean; error?: string }
    if (!r.ok) setError(r.error ?? 'That did not work.')
    loadRecoverable()
  }

  // Stop: the take is finished on disk first, then added to the project as clips (one undo step).
  const stop = async (): Promise<void> => {
    const result = await stopRecording(undefined, latency?.compensationSamples ?? null)
    if (mounted.current) { take(result.reply); setNote(result.message); loadRecoverable() }
  }

  const tracks = status?.tracks ?? []
  const deviceOpen = (status?.deviceInputs ?? 0) > 0
  // One mono track per input channel, or stereo pairs (inputs 1+2, 3+4, ...). Layout rules come from shared/music/channelLayout.ts.
  const setup = async (pairs = false): Promise<void> => {
    const inputs = status?.deviceInputs ?? 0
    const tracksFor = pairs ? Array.from({ length: Math.min(MAX_DEFAULT_TRACKS, Math.floor(inputs / 2)) }, (_, i) => [2 * i, 2 * i + 1]) : Array.from({ length: Math.min(MAX_DEFAULT_TRACKS, inputs) }, (_, i) => [i])
    take(await window.api.audio.rec.configure(tracksFor))
  }

  return (
    <div className="mixer-inputs" data-testid="rec-inputs" role="group" aria-label="Recording inputs">
      <p className="muted small">Protected recordings are saved encrypted. Adding them to the arrangement is not available in this version.</p>
      <p className="muted small">New recordings are moved earlier by the measured input and output latency shown below; without a measurement they are placed as recorded.</p>
      {recoverable.length > 0 ? (
        <div className="rec-recover" data-testid="rec-recover" role="alert">
          <strong>{recoverable.some(t => t.placementPending) ? 'Recorded audio is kept for recovery.' : recoverable.length === 1 ? 'A recording was interrupted.' : `${recoverable.length} recordings were interrupted.`}</strong>
          {recoverable.some(t => t.placementPending) ? <p>Completed takes stay here until you choose Keep or Discard. Preserve this fallback while placement is unavailable or your edits are not safely saved.</p> : null}
          {recoverable.map((t) => (
            <div key={t.id} data-testid="rec-recover-take">
              {t.locked ? 'Saved audio is locked. Unlock its original project or profile to recover it.' : t.seconds !== null ? `${t.seconds.toFixed(1)} s saved` : 'Saved audio found'}
              {!t.locked && t.problems.length > 0 ? ` (${t.problems.join(' ')})` : ''}
              <button type="button" data-testid="rec-recover-keep" disabled={t.locked} onClick={() => void resolve(t.id, true)}>
                Keep recovered audio
              </button>
              <button type="button" data-testid="rec-recover-discard" onClick={() => void resolve(t.id, false)}>
                Discard
              </button>
            </div>
          ))}
        </div>
      ) : null}
      <div className="mx-strips">
        {tracks.map((t, i) => {
          const check = canArm({ hasInput: true, deviceOpen })
          const m = meters[i]
          return (
            <section key={i} className="mx-strip" data-testid="rec-strip" aria-label={`Input ${i + 1}`}>
              <h4 className="mx-name">Input {i + 1}</h4>
              <span data-testid="rec-meter" data-peak={t.peak.toFixed(4)} data-clipped={t.clipped}>
                <LevelMeter kind="peak" db={m ? (t.peak > 0 ? 20 * Math.log10(t.peak) : -Infinity) : -Infinity} hold={m?.holdDb ?? -Infinity} label={`Input ${i + 1}`} vertical />
              </span>
              <button
                type="button"
                className={`mu-toggle${t.armed ? ' on' : ''}`}
                data-testid="rec-arm"
                aria-pressed={t.armed}
                aria-label={`Arm input ${i + 1}`}
                title={check.ok ? 'Arm' : (check.reason ?? 'Cannot arm')}
                disabled={!check.ok}
                onClick={async () => take(await window.api.audio.rec.track(i, { armed: !t.armed }))}
              >
                R
              </button>
              <button
                type="button"
                className={`mu-toggle${t.monitor === 'software' ? ' on' : ''}`}
                data-testid="rec-monitor"
                aria-pressed={t.monitor === 'software'}
                aria-label={`Monitor input ${i + 1}`}
                title="Monitor this input through the output (software)"
                onClick={async () => take(await window.api.audio.rec.track(i, { monitor: t.monitor === 'software' ? 'off' : 'software' }))}
              >
                M
              </button>
              {t.clipped ? (
                <output className="mu-toggle on" data-testid="rec-clip" title="Clipping detected in this take">
                  CLIP
                </output>
              ) : null}
              {status?.recording && t.armed ? <output className="mu-readout" data-testid="rec-lost">{t.lostFrames > 0 ? `${t.lostFrames} lost` : 'ok'}</output> : null}
            </section>
          )
        })}
      </div>
      <div className="mu-toggles" role="group" aria-label="Recorder">
        {!deviceOpen && <p className="muted small">No audio input is open. Choose an input in device setup.</p>}
        {tracks.length === 0 ? (
          <>
            <button type="button" data-testid="rec-setup" disabled={!deviceOpen} onClick={() => void setup()}>
              Set up inputs
            </button>
            {(status?.deviceInputs ?? 0) >= 2 ? (
              <button type="button" data-testid="rec-setup-pairs" onClick={() => void setup(true)}>
                Set up stereo pairs
              </button>
            ) : null}
          </>
        ) : status?.recording ? (
          <button type="button" data-testid="rec-stop" onClick={() => void stop()}>
            Stop recording
          </button>
        ) : (
          <button type="button" data-testid="rec-start" disabled={!tracks.some((t) => t.armed)} onClick={async () => { setNote(''); take(await startRecording()) }}>
            Record
          </button>
        )}
        {note ? <output data-testid="rec-note" role="status">{note}</output> : null}
        <output className="mu-readout" data-testid="rec-latency" aria-live="off">
          {latency?.label ?? 'Latency unknown (no report from the audio service)'}
        </output>
        {error ? <output role="alert">{error}</output> : null}
      </div>
    </div>
  )
}
