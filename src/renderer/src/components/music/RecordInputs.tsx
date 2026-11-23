import { useEffect, useRef, useState } from 'react'
import { MAX_REC_TRACKS, validateRecStatus, validateTransportState, type RecStatusReport } from '../../../../shared/audioProtocol'
import type { MeasuredRoundTrip } from '../../../../shared/audioRoundTrip'
import { canArm, latencyIndicator, newMeter, updateMeter, type LatencyReport, type MeterState } from '../../../../shared/music/recording'
import { watchMeasuredRoundTrip } from '../../store/audioDriverSettings'
import { registerCommands } from '../../store/commands'
import { configureRecorder, startRecording, stopRecording, type RecorderStripSpec } from '../../store/musicRecord'
import { useProjectState } from '../../store/project'
import { getLowLatency, setLowLatencyRecord, syncLowLatencyTracks, useLowLatency, usePdc } from '../../store/pdc'
import { liveLatencyText, lowLatencyLiveTracks } from '../../../../shared/music/pdcDisplay'
import { readMusic } from '../../../../shared/music/model'
import { sourceFromSpec, stripSourceSpec, type RecordSource } from '../../../../shared/music/recordRouting'
import { Button } from '../../ui'
import { InfoTip } from '../InfoTip'
import { LevelMeter } from './Strip'
import { inputPresetsUiEnabled, MultiInputSetup } from './MultiInputSetup'
import { RecordSourcePicker } from './RecordSourcePicker'

/**
 * Input strips of the recorder (DAW-C2b): arm, input meter with peak hold and a sticky clip light, the record button and the latency
 * indicator from the service's live report. Shown only when the main process says recording is available (the musicStudio flag,
 * DAW-C11: no longer limited to the test hooks). Input N records to the N-th audio track of the project (added when missing); a
 * finished take becomes clips in one undo step (store/musicRecord.ts). Where the audio is written is main's business.
 */
const MAX_DEFAULT_TRACKS = 8
type Reply = { ok: boolean; error?: string; status?: unknown; layout?: unknown }
type Spec = RecorderStripSpec
type RecoverableInfo = { id: string; seconds: number | null; problems: string[]; locked: boolean; placementPending?: boolean }

export function RecordInputs(): React.JSX.Element | null {
  const [available, setAvailable] = useState(false)
  const [status, setStatus] = useState<RecStatusReport | null>(null)
  const [meters, setMeters] = useState<MeterState[]>([])
  const [error, setError] = useState('')
  const [note, setNote] = useState('')
  const [latencyReport, setLatencyReport] = useState<LatencyReport | null>(null)
  // DAW-ASIO2d: the stored measured round trip for the open backend + driver + buffer + rate wins over the driver report.
  const [measured, setMeasured] = useState<MeasuredRoundTrip | undefined>(undefined)
  const latency = latencyReport ? latencyIndicator(latencyReport, measured) : null
  const meterRef = useRef<MeterState[]>([])
  const [recoverable, setRecoverable] = useState<RecoverableInfo[]>([])
  const [bandSetup, setBandSetup] = useState(false)
  const recoveryEpoch = useRef(0)
  const mounted = useRef(false)
  const showBandSetup = inputPresetsUiEnabled()
  // R12b-resampling-b: what each configured strip records (main's layout), and the project it records into.
  const [layout, setLayout] = useState<unknown[]>([])
  const music = useProjectState().project.music
  const read = readMusic(music)
  const section = read.status === 'ok' ? read.section : null
  const audioTracks = (section?.tracks ?? []).filter((t) => t.type === 'audio')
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
    if (Array.isArray(reply.layout)) setLayout(reply.layout)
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
      if (v.ok) setLatencyReport(v.value)
    })
    const offMeasured = watchMeasuredRoundTrip(setMeasured)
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
      offMeasured()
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

  // M4: Ctrl K "Band setup…" opens the same dialog as the button; bound only while Labs is on, an input is open and nothing records.
  const bandReady = showBandSetup && available && (status?.deviceInputs ?? 0) > 0 && !status?.recording
  useEffect(() => bandReady ? registerCommands({ 'music.bandSetup': { run: () => setBandSetup(true) } }) : undefined, [bandReady])
  // R12b-resampling-b: Ctrl K "Record source…" moves focus to the first strip's source picker (bound while strips exist and
  // nothing records; the picker itself is the one implementation).
  const sourceReady = available && layout.length > 0 && !status?.recording
  useEffect(() => sourceReady ? registerCommands({ 'music.recordSource': { run: () => document.querySelector<HTMLSelectElement>('[data-testid="rec-inputs"] select[data-testid="rec-source"]:not(:disabled)')?.focus() } }) : undefined, [sourceReady])

  // R12b low-latency recording: armed strips' target tracks are not delayed to line up with slower plugins. Session state
  // (store/pdc.ts); the live list follows arm/target changes and is sent again after a take (the service refuses changes
  // during one). Ctrl K "Low-latency recording" runs the same toggle.
  const lowOn = useLowLatency()
  const pdc = usePdc(false)
  const recording = !!status?.recording
  const liveKey = lowLatencyLiveTracks((status?.tracks ?? []).map((t) => t.armed), (status?.tracks ?? []).map((_, i) => audioTracks[i]?.id)).join('\n')
  const liveRef = useRef<string[]>([])
  liveRef.current = liveKey ? liveKey.split('\n') : []
  useEffect(() => { if (!recording) syncLowLatencyTracks(liveRef.current) }, [liveKey, recording, lowOn])
  const toggleLow = async (): Promise<void> => {
    if (status?.recording) return
    const err = await setLowLatencyRecord(!getLowLatency(), liveRef.current)
    if (mounted.current) setError(err ?? '')
  }
  const toggleLowRef = useRef(toggleLow)
  toggleLowRef.current = toggleLow
  const lowReady = available && (status?.tracks.length ?? 0) > 0 && !recording
  useEffect(() => lowReady ? registerCommands({ 'music.lowLatencyRecord': { run: () => toggleLowRef.current(), checked: () => getLowLatency() } }) : undefined, [lowReady])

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
    await configureRecorder(tracksFor, take)
  }

  // R12b-resampling-b: a new layout keeps every other strip's source; arm states survive the reconfigure (configure resets them).
  const configureLayout = async (next: Spec[]): Promise<void> => {
    await configureRecorder(next, take, tracks.map((t) => t.armed))
  }
  const specFor = (i: number, source: RecordSource): Spec | null => {
    if (!section) return null
    const r = stripSourceSpec(section, audioTracks[i]?.id ?? null, source, status?.deviceInputs ?? 0)
    if (!r.ok) { setError(r.reason); return null }
    return r.spec
  }
  const chooseSource = async (i: number, source: RecordSource): Promise<void> => {
    const spec = specFor(i, source)
    if (!spec) return
    await configureLayout(layout.map((s, k) => (k === i ? spec : s)) as Spec[])
  }
  // Print the mix: one more strip that records the master onto the next audio track (no device input needed).
  const addPrintStrip = async (): Promise<void> => {
    const spec = specFor(layout.length, { kind: 'master' })
    if (spec) await configureLayout([...(layout as Spec[]), spec])
  }

  return (
    <div className="mixer-inputs" data-testid="rec-inputs" role="group" aria-label="Recording inputs">
      <h4 className="mx-name">
        Recording inputs
        <InfoTip topic="recording inputs">
          Protected recordings are saved encrypted and added to the arrangement as encrypted audio. New takes are moved earlier by the latency shown below (your measured round trip, else the driver&apos;s report); without either they are placed as recorded.
        </InfoTip>
      </h4>
      {recoverable.length > 0 ? (
        <div className="rec-recover" data-testid="rec-recover" role="alert">
          <strong>{recoverable.some(t => t.placementPending) ? 'Recorded audio is kept for recovery.' : recoverable.length === 1 ? 'Recovered recording: this one was interrupted.' : `${recoverable.length} recovered recordings were interrupted.`}</strong>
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
          const source = sourceFromSpec(layout[i])
          const internal = source !== null && source.kind !== 'input'
          // an internal source needs the engine running, not a device input
          const check = internal ? { ok: true as const, reason: undefined } : canArm({ hasInput: true, deviceOpen })
          const m = meters[i]
          const target = audioTracks[i]
          return (
            <section key={i} className="mx-strip" data-testid="rec-strip" data-source={source?.kind ?? ''} aria-label={`Input ${i + 1}`}>
              <h4 className="mx-name" title={target ? `Records onto ${target.name}` : 'The first take adds a new audio track'}>{internal ? `Rec ${i + 1}` : `Input ${i + 1}`}</h4>
              <RecordSourcePicker
                section={section}
                targetId={target?.id ?? null}
                targetName={target?.name ?? 'the new track'}
                deviceInputs={status?.deviceInputs ?? 0}
                value={source}
                disabled={!!status?.recording}
                onChange={(s) => void chooseSource(i, s)}
              />
              <span data-testid="rec-meter" data-peak={t.peak.toFixed(4)} data-clipped={t.clipped}>
                <LevelMeter kind="peak" db={m ? (t.peak > 0 ? 20 * Math.log10(t.peak) : -Infinity) : -Infinity} hold={m?.holdDb ?? -Infinity} label={`Input ${i + 1}`} vertical />
              </span>
              <Button
                className="mu-toggle t-arm"
                selected={t.armed}
                tone="danger"
                data-testid="rec-arm"
                aria-label={`Arm input ${i + 1}`}
                title={check.ok ? 'Arm' : (check.reason ?? 'Cannot arm')}
                disabled={!check.ok}
                onClick={async () => take(await window.api.audio.rec.track(i, { armed: !t.armed }))}
              >
                R
              </Button>
              <Button
                className="mu-toggle t-solo"
                selected={t.monitor === 'software'}
                tone="ok"
                data-testid="rec-monitor"
                aria-label={`Monitor input ${i + 1}`}
                title={internal ? 'Already in the mix: an internal source is not monitored again' : 'Monitor this input through the output (software)'}
                disabled={internal}
                onClick={async () => take(await window.api.audio.rec.track(i, { monitor: t.monitor === 'software' ? 'off' : 'software' }))}
              >
                M
              </Button>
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
            {showBandSetup ? (
              <Button data-testid="rec-band-setup" disabled={!deviceOpen} onClick={() => setBandSetup(true)}>
                Band setup…
              </Button>
            ) : null}
          </>
        ) : status?.recording ? (
          <button type="button" data-testid="rec-stop" onClick={() => void stop()}>
            Stop recording
          </button>
        ) : (
          <button type="button" data-testid="rec-start" disabled={!tracks.some((t) => t.armed)} onClick={async () => { setNote(''); take(await startRecording(undefined, undefined, latencyReport?.sampleRate ?? null)) }}>
            Record
          </button>
        )}
        {!status?.recording && tracks.length < MAX_REC_TRACKS ? (
          <Button data-testid="rec-print-strip" title="Add a strip that records the master mix onto the next audio track (no input needed)" onClick={() => void addPrintStrip()}>
            Print the mix
          </Button>
        ) : null}
        {note ? <output data-testid="rec-note" role="status">{note}</output> : null}
        <output className="mu-readout" data-testid="rec-latency" aria-live="off">
          {latency?.label ?? 'Latency unknown (no report from the audio service)'}
        </output>
        {tracks.length > 0 ? (
          <Button
            selected={lowOn}
            data-testid="rec-low-latency"
            title={recording ? 'Cannot change during a take' : lowOn ? 'Low-latency recording is on: armed tracks are not delayed to line up with slower plugins. Click to turn off' : 'Low-latency recording: armed tracks are not delayed to line up with slower plugins'}
            disabled={recording}
            onClick={() => void toggleLow()}
          >
            Low latency
          </Button>
        ) : null}
        {lowOn ? (
          <output className="mu-readout" data-testid="rec-live-latency" aria-live="off" title="Delay of the armed tracks against the timeline while low-latency recording is on">
            {liveLatencyText(pdc?.lowLatency ? pdc.liveSamples : Number.NaN, latencyReport?.sampleRate ?? 0)}
          </output>
        ) : null}
        {error ? <output role="alert">{error}</output> : null}
        {showBandSetup && tracks.length > 0 ? (
          <Button data-testid="rec-band-setup" disabled={!deviceOpen || !!status?.recording} onClick={() => setBandSetup(true)}>
            Band setup…
          </Button>
        ) : null}
      </div>
      {bandSetup ? (
        <MultiInputSetup
          deviceInputs={status?.deviceInputs ?? 0}
          peaks={tracks.map((t) => t.peak)}
          onClose={() => setBandSetup(false)}
          onConfigured={take}
        />
      ) : null}
    </div>
  )
}
