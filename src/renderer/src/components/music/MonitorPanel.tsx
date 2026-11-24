import { useEffect, useRef, useState } from 'react'
import { Button, Checkbox, SegmentedControl, Select, Slider, Switch } from '../../ui'
import {
  MONITOR_CHANGED_EVENT, SEND_OFF_DB, clearMonitorFeedback, cueHints, dbText, getMonitor, monitorStatus, monitoringAvailable, onRecorderInputs, outPairText, patchMonitor, releaseTalkOnFocusLoss, talkback,
  type MonitorReply, type MonitorUiState, type MonitorUiStatus
} from '../../store/musicMonitor'
import { MonitorSpeakerSetup } from './MonitorSpeakerSetup'

/**
 * MX-2i cp3b: monitor section (speakers), cue (headphone) mixes, talkback and the feedback guard, in the mixer's Tools area. Shown
 * only when recording is available (musicStudio flag). Settings live in main (src/main/audio/monitorControl.ts); monitoring never
 * enters the track graph and never changes an export. Opening the panel never starts the audio service: the status is read only
 * once the service runs.
 */
const STATUS_MS = 1000
const MAX_PAIRS = 8
const MAX_TALK_INPUTS = 16
const PAIRS = [{ value: 'none', label: 'No output' }, ...Array.from({ length: MAX_PAIRS }, (_, i) => ({ value: `${2 * i}`, label: outPairText(2 * i, 2 * i + 1) }))]
const PRE_TIP = "Send before the input's fader: the cue level does not follow the mix"
// MX2j: how a track's Solo button is heard while playing. Exports always solo in place.
const SOLO_ITEMS = [
  { id: 'in-place', label: 'In place', title: 'Solo plays only the soloed tracks (as in an export)', testId: 'monitor-solo-inplace' },
  { id: 'afl', label: 'AFL', title: 'After-fader listen: the mix is unchanged; the speakers play the soloed tracks after their faders', testId: 'monitor-solo-afl' },
  { id: 'pfl', label: 'PFL', title: 'Pre-fader listen: the mix is unchanged; the speakers play the soloed tracks before their faders', testId: 'monitor-solo-pfl' }
]
const TALK_INPUTS =[{ value: 'off', label: 'Off' }, ...Array.from({ length: MAX_TALK_INPUTS }, (_, i) => ({ value: `${i}`, label: `Input ${i + 1}` }))]

export function MonitorPanel(): React.JSX.Element | null {
  const [available, setAvailable] = useState(false)
  const [state, setState] = useState<MonitorUiState | null>(null)
  const [status, setStatus] = useState<MonitorUiStatus | null>(null)
  const [inputs, setInputs] = useState(0)
  const [cue, setCue] = useState(0)
  const [error, setError] = useState('')
  const mounted = useRef(true)
  /** When true, the status poll must not overwrite a harness-forced feedback/latency view. */
  const harnessHold = useRef(false)

  const take = (r: MonitorReply): void => {
    if (!mounted.current) return
    if (!r.ok) { setError(r.error ?? 'The audio engine did not answer.'); return }
    setError('')
    if (r.state) setState(r.state)
    if (r.status) setStatus(r.status)
  }

  useEffect(() => {
    mounted.current = true
    void monitoringAvailable().then((ok) => { if (mounted.current && ok) setAvailable(true) })
    return () => { mounted.current = false }
  }, [])

  useEffect(() => {
    if (!available) return
    void getMonitor().then(take)
    const onChanged = (e: Event): void => { const d = (e as CustomEvent<MonitorReply>).detail; if (d) take(d) }
    window.addEventListener(MONITOR_CHANGED_EVENT, onChanged)
    const offRec = onRecorderInputs((n) => { if (mounted.current) setInputs(n) })
    let inFlight = false
    const timer = setInterval(() => {
      if (inFlight) return
      inFlight = true
      void monitorStatus().then((r) => {
        if (harnessHold.current || !mounted.current || !r.ok || !r.status) return
        setStatus(r.status)
      }).finally(() => { inFlight = false })
    }, STATUS_MS)
    return () => {
      window.removeEventListener(MONITOR_CHANGED_EVENT, onChanged)
      offRec()
      clearInterval(timer)
    }
  }, [available])

  // Harness only: force send-row input count + feedback/latency status for evidence shots (stub close/debugNull can miss the onStatus push; acoustic loop cannot trip on the null device).
  useEffect(() => {
    const w = window as unknown as {
      __mmMonitor?: {
        setStatus: (s: MonitorUiStatus | null) => void
        setInputs: (n: number) => void
      }
    }
    w.__mmMonitor = {
      setStatus: (s) => {
        if (!mounted.current) return
        harnessHold.current = !!(s && (s.feedback || (s.active && s.latencyMs != null)))
        setStatus(s)
      },
      setInputs: (n) => { if (mounted.current && Number.isFinite(n) && n >= 0) setInputs(Math.floor(n)) }
    }
    return () => { delete w.__mmMonitor }
  }, [])

  // A momentary talkback must never stay on when focus leaves (Alt+Tab, a dialog, a minimised window): keyup would never arrive.
  const mustRelease = state ? releaseTalkOnFocusLoss(state) : false
  useEffect(() => {
    if (!mustRelease) return
    const release = (): void => { void talkback('release').then(take) }
    const onVis = (): void => { if (document.visibilityState === 'hidden') release() }
    window.addEventListener('blur', release)
    document.addEventListener('visibilitychange', onVis)
    return () => { window.removeEventListener('blur', release); document.removeEventListener('visibilitychange', onVis) }
  }, [mustRelease])

  if (!available || !state) return null

  const sec = state.section
  const set = (patch: Record<string, unknown>): void => { void patchMonitor(patch).then(take) }
  const c = state.cues[cue] ?? state.cues[0]!
  const setCueField = (f: Record<string, unknown>): void => set({ cue: { index: cue, ...f } })
  const sendOf = (source: number) => c.sends.find((s) => s.source === source) ?? { source, levelDb: SEND_OFF_DB, mute: false, pre: false }
  const tb = state.talkback
  const hints = cueHints(c, inputs)
  const talkDown = (): void => { void talkback('press').then(take) }
  const talkUp = (): void => { if (!tb.latch) void talkback('release').then(take) }

  return (
    <section className="mixer-monitor" data-testid="monitor-panel" role="group" aria-label="Monitoring">
      <h4 className="mx-name">Monitoring</h4>
      {status?.feedback ? (
        <div className="monitor-feedback" data-testid="monitor-feedback" role="alert">
          <strong>Feedback detected: the speakers were muted.</strong>
          <Button data-testid="monitor-feedback-resume" onClick={() => void clearMonitorFeedback().then(take)}>Resume speakers</Button>
        </div>
      ) : null}
      {status?.warnings.filter((w) => !w.startsWith('Feedback detected')).map((w) => <output key={w} className="muted small" role="status" data-testid="monitor-warning">{w}</output>)}

      <div className="monitor-speakers" data-testid="monitor-speakers" role="group" aria-label="Speakers">
        <h5 className="mx-cap monitor-box-head">Speakers</h5>
        <SegmentedControl label="Speakers" value={sec.speakers} onChange={(v) => set({ section: { speakers: v } })}
          items={[{ id: 'main', label: 'Main', title: 'Main speakers', testId: 'monitor-spk-main' }, { id: 'alt', label: 'Alt', title: 'Alternative speakers: a second pair to compare the mix on', testId: 'monitor-spk-alt' }]} />
        <span className="monitor-tip" data-testid="monitor-trim-tip" title="Matches the loudness of this speaker pair to the other one">
          <Slider className="monitor-trim" label={`${sec.speakers === 'main' ? 'Main' : 'Alt'} trim`} value={sec.trimDb[sec.speakers]} min={-24} max={12} step={0.5} reset={0} format={dbText} onChange={(v) => set({ section: { trimDb: { [sec.speakers]: v } } })} />
        </span>
        <div className="monitor-spk-switches" data-testid="monitor-spk-switches">
          <Switch label="Dim" testId="monitor-dim" checked={sec.dim} onChange={(v) => set({ section: { dim: v } })} title={`Lower the speakers by ${Math.abs(sec.dimDb)} dB`} />
          <Switch label="Mono check" testId="monitor-mono" checked={sec.monoCheck} onChange={(v) => set({ section: { monoCheck: v } })} title="Play the speakers in mono to check the mix still works" />
          <Switch label="Mute speakers" testId="monitor-mute" checked={sec.mute} onChange={(v) => set({ section: { mute: v } })} title="Silence the speakers; headphone cue mixes keep playing" />
          <Switch label="Mute on feedback" testId="monitor-fb-guard" checked={state.feedbackAutoMute} onChange={(v) => set({ feedbackAutoMute: v })} title="Mute the speakers when a monitored mic starts to howl" />
        </div>
        <SegmentedControl showLabel label="Solo mode" value={state.soloMode} onChange={(v) => set({ soloMode: v })} items={SOLO_ITEMS} />
        {state.soloActive ? <output className="muted small" data-testid="monitor-solo-active">Speakers play the solo bus</output> : null}
        {status?.latencyMs != null && status.active ? <output className="mu-readout" data-testid="monitor-latency">{`${status.latencyMs.toFixed(1)} ms`}</output> : null}
        {state.speakerMaps ? <MonitorSpeakerSetup set={sec.speakers} map={state.speakerMaps[sec.speakers]} calibration={state.calibration} onPatch={set} /> : null}
      </div>

      <div className="monitor-cue" data-testid="monitor-cue" role="group" aria-label="Cue mixes">
        <h5 className="mx-cap monitor-box-head">Cue mix</h5>
        <SegmentedControl label="Cue mix" value={String(cue)} onChange={(v) => setCue(Number(v))} items={state.cues.map((_, i) => ({ id: String(i), label: String(i + 1), title: `Cue ${i + 1}`, testId: `monitor-cue-${i + 1}` }))} />
        <Select label="Output" testId="monitor-cue-out" value={c.outL < 0 ? 'none' : String(c.outL)} options={PAIRS}
          onChange={(v) => setCueField(v === 'none' ? { outL: -1, outR: -1 } : { outL: Number(v), outR: Number(v) + 1 })} />
        {hints.silent ? <output className="muted small" role="status" data-testid="monitor-cue-silent">{hints.silent}</output> : null}
        <Slider className="monitor-cue-level" label="Cue level" value={c.levelDb} min={-60} max={12} step={0.5} reset={0} format={dbText} onChange={(v) => setCueField({ levelDb: v })} />
        <Switch label="Mute cue" testId="monitor-cue-mute" checked={c.mute} onChange={(v) => setCueField({ mute: v })} />
        <Switch label="Hearing limiter" testId="monitor-cue-limiter" checked={c.limiter} onChange={(v) => setCueField({ limiter: v })} title="Keeps the headphones below the ceiling" />
        {c.limiter ? <Slider className="monitor-cue-ceiling" label="Limiter ceiling" value={c.ceilingDb} min={-30} max={0} step={0.5} reset={-6} format={dbText} onChange={(v) => setCueField({ ceilingDb: v })} /> : null}
        {hints.noInputs ? <output className="muted small" role="status" data-testid="monitor-cue-noinputs">{hints.noInputs}</output> : null}
        {Array.from({ length: inputs }, (_, i) => {
          const s = sendOf(i)
          return (
            <div key={i} className="monitor-send" data-testid="monitor-send" role="group" aria-label={`Input ${i + 1} to cue ${cue + 1}`}>
              <Slider className="monitor-send-level" label={`Input ${i + 1}`} value={s.levelDb} min={SEND_OFF_DB} max={12} step={0.5} reset={0} format={(v) => (v <= SEND_OFF_DB ? 'Off' : dbText(v))} onChange={(v) => setCueField({ send: { source: i, levelDb: v } })} />
              <span className="monitor-tip" data-testid="monitor-pre-tip" title={PRE_TIP}>
                <Checkbox label="Pre" checked={s.pre} onChange={(v) => setCueField({ send: { source: i, pre: v } })} />
              </span>
            </div>
          )
        })}
      </div>

      <details className="monitor-talkback" data-testid="monitor-talkback" aria-label="Talkback">
        <summary className="mx-cap monitor-box-head" data-testid="monitor-talkback-sum">{state.talkbackOn ? 'Talkback (on)' : 'Talkback'}</summary>
        <div className="monitor-talkback-body">
          <Select label="Talkback mic" testId="monitor-tb-input" value={tb.input < 0 ? 'off' : String(tb.input)} options={TALK_INPUTS} onChange={(v) => set({ talkback: { input: v === 'off' ? -1 : Number(v) } })} />
          <span className="monitor-tip" data-testid="monitor-talk-tip" title={tb.input < 0 ? 'Choose a talkback mic first' : tb.latch ? 'Press to talk to the cue mixes; press again to stop' : 'Hold to talk to the cue mixes (mouse, Space or Enter)'}>
            <Button data-testid="monitor-talk" selected={state.talkbackOn} aria-pressed={state.talkbackOn} disabled={tb.input < 0}
              onPointerDown={talkDown} onPointerUp={talkUp} onPointerLeave={() => { if (state.talkbackOn) talkUp() }} onBlur={() => { if (state.talkbackOn) talkUp() }}
              onKeyDown={(e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); talkDown() } }}
              onKeyUp={(e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); talkUp() } }}>
              Talk
            </Button>
          </span>
          <Switch label="Latch" testId="monitor-tb-latch" checked={tb.latch} onChange={(v) => set({ talkback: { latch: v } })} title="On: one press turns talkback on, the next turns it off. Off: talk only while held" />
          <Switch label="Dim speakers while talking" testId="monitor-tb-dim" checked={tb.autoDim} onChange={(v) => set({ talkback: { autoDim: v } })} />
          {state.cues.map((_, i) => (
            <Checkbox key={i} label={`To cue ${i + 1}`} checked={tb.cues.includes(i)} onChange={(v) => set({ talkback: { cues: v ? [...tb.cues, i] : tb.cues.filter((x) => x !== i) } })} />
          ))}
        </div>
      </details>
      {error ? <output role="alert">{error}</output> : null}
    </section>
  )
}
