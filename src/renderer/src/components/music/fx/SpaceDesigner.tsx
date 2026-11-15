import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { DEFAULT_SPACE_EDIT, type SpaceEdit } from '../../../../../shared/music/spacePresets'
import { clearSpace, measureSpace, previewSpace, saveMeasuredSpace, type SpaceSummary as Summary } from '../../../store/spaceSave'
import { Button, Checkbox, Dialog, ProgressBar, SegmentedControl, Select, Slider, TextField } from '../../../ui'
import './spaceDesigner.css'

/** Test level choices in dBFS (the sweep's peak); the service takes a linear 0..1 level. */
const LEVELS = ['-24', '-18', '-12', '-6'] as const
type Level = (typeof LEVELS)[number]
const SWEEP_LENGTHS = ['3', '6', '10'] as const
type SweepLength = (typeof SWEEP_LENGTHS)[number]
/** Reverb tail recorded after the sweep, seconds (the service default). */
const TAIL_SECONDS = 2
const LOW_CUTS = ['0', '40', '80', '120', '200'] as const
const HIGH_CUTS = ['0', '4000', '8000', '12000', '16000'] as const

const linear = (db: Level): number => Math.pow(10, Number(db) / 20)
const peakText = (db: number | null): string => (db === null ? 'nothing' : `${db.toFixed(1)} dBFS`)
/** Length 0 keeps the whole response. */
const lengthText = (ms: number): string => (ms === 0 ? 'All' : String(ms))

/** What the level check found and what to change. */
export function verdictText(s: Pick<Summary, 'level' | 'recordedPeakDb'>, input: number): string {
  switch (s.level) {
    case 'none': return `Nothing came back. Check that the speaker plays, the microphone is on input ${input} and its gain is up.`
    case 'low': return `Quiet (peak ${peakText(s.recordedPeakDb)}). It works, but a louder test level or more microphone gain gives a cleaner room.`
    case 'clipping': return `Too loud: the recording clipped (peak ${peakText(s.recordedPeakDb)}). Lower the test level or the microphone gain.`
    default: return `Good level (peak ${peakText(s.recordedPeakDb)})`
  }
}

function Overview({ peaks, label }: { peaks: readonly number[]; label: string }): React.JSX.Element {
  return (
    <div className="space-overview" role="img" aria-label={label} data-testid="space-overview">
      {peaks.map((p, i) => <span key={i} className="space-overview-bar" style={{ height: `${Math.max(1, Math.round(p * 100))}%` }} />)}
    </div>
  )
}

/**
 * "Measure a room…": Level check (a 1 s sweep at the chosen level), Sweep (3/6/10 s), Result (peak overview, edits with a
 * live preview from main, name, Save). The measured IR stays in main; Save adds it as project audio and, with `use`, points
 * that convolution reverb at it (one undo step "Save space"). Closing without saving drops the measurement.
 */
export function SpaceDesigner({ use, onClose }: { use?: { target: string; insertId: string }; onClose: () => void }): React.JSX.Element {
  const [step, setStep] = useState<'level' | 'sweep' | 'result'>('level')
  const [level, setLevel] = useState<Level>('-12')
  const [input, setInput] = useState(1)
  const [length, setLength] = useState<SweepLength>('6')
  const [busy, setBusy] = useState(false)
  const [check, setCheck] = useState<Summary | null>(null)
  const [result, setResult] = useState<Summary | null>(null)
  const [overview, setOverview] = useState<number[]>([])
  const [edit, setEdit] = useState<SpaceEdit>(DEFAULT_SPACE_EDIT)
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [elapsed, setElapsed] = useState(0)
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  // A cancelled sweep still finishes playing in the service; its reply is ignored (and dropped in main) when it arrives.
  const run = useRef(0)
  const saved = useRef(false)

  useEffect(() => () => { if (!saved.current) clearSpace() }, [])
  useEffect(() => {
    if (!busy || step !== 'sweep') return
    const started = Date.now()
    const t = setInterval(() => setElapsed((Date.now() - started) / 1000), 200)
    return () => clearInterval(t)
  }, [busy, step])
  useEffect(() => {
    if (step !== 'result' || !result) return
    let live = true
    const t = setTimeout(() => {
      void previewSpace(edit).then((v) => { if (live && v) setOverview(v) })
    }, 120)
    return () => { live = false; clearTimeout(t) }
  }, [edit, step, result])

  const measure = async (seconds: number): Promise<Summary | null> => {
    const mine = ++run.current
    setError('')
    setBusy(true)
    setElapsed(0)
    try {
      const r = await measureSpace({ seconds, level: linear(level), inputChannel: input, tailSeconds: TAIL_SECONDS })
      // cancelled meanwhile: main kept the late result as pending, drop it
      if (mine !== run.current) { clearSpace(); return null }
      if (!r.ok) { setError(r.error); return null }
      return r.value
    } finally {
      if (mine === run.current) setBusy(false)
    }
  }
  const levelCheck = async (): Promise<void> => {
    setCheck(null)
    const s = await measure(1)
    if (s) setCheck(s)
  }
  const sweep = async (): Promise<void> => {
    const s = await measure(Number(length))
    if (!s) return
    if (s.level === 'none' || s.overview.length === 0) { setError(verdictText(s, input)); return }
    setResult(s)
    setOverview(s.overview)
    setStep('result')
  }
  const cancel = (): void => {
    run.current++
    setBusy(false)
    clearSpace()
  }
  const save = async (): Promise<void> => {
    setBusy(true)
    setError('')
    const why = await saveMeasuredSpace(name, edit, use)
    setBusy(false)
    if (why) return setError(why)
    saved.current = true
    onClose()
  }
  const patch = (p: Partial<SpaceEdit>): void => setEdit((e) => ({ ...e, ...p }))
  const total = Number(length) + TAIL_SECONDS
  const canNext = check !== null && (check.level === 'ok' || check.level === 'low')
  // An unsaved result is minutes of setup plus a measurement: ×, Escape and Cancel ask before dropping it.
  const close = (): void => { if (step === 'result' && result && !saved.current) setConfirmDiscard(true); else onClose() }
  const measuring = busy && step !== 'result'

  // Same footer every step: [extra secondary] [Cancel | Cancel measuring] [primary].
  const extra = step === 'sweep'
    ? <Button kind="secondary" disabled={busy} onClick={() => setStep('level')} data-testid="space-back">Back</Button>
    : step === 'result'
      ? <Button kind="secondary" disabled={busy} onClick={() => { setStep('sweep'); setResult(null) }} data-testid="space-back">Measure again</Button>
      : null
  const primary = step === 'level'
    ? <Button kind="primary" disabled={!canNext || busy} onClick={() => setStep('sweep')} data-testid="space-next">Next</Button>
    : step === 'sweep'
      ? <Button kind="primary" disabled={busy} onClick={() => void sweep()} data-testid="space-sweep">Start measuring</Button>
      : <Button kind="primary" disabled={busy} onClick={() => void save()} data-testid="space-save">Save space</Button>
  const actions = (
    <>
      {extra}
      {measuring
        ? <Button kind="secondary" onClick={cancel} data-testid="space-cancel">Cancel measuring</Button>
        : <Button kind="secondary" disabled={busy} onClick={close} data-testid="space-close">Cancel</Button>}
      {primary}
    </>
  )

  return createPortal(
    <>
    <Dialog title="Measure a room" size="L" onClose={close} actions={actions} className="space-designer">
      <ol className="space-steps" aria-label="Steps">
        {(['level', 'sweep', 'result'] as const).map((s, i) => (
          <li key={s} className={step === s ? 'is-current' : undefined} aria-current={step === s ? 'step' : undefined}>{i + 1}. {s === 'level' ? 'Level check' : s === 'sweep' ? 'Sweep' : 'Result'}</li>
        ))}
      </ol>
      {step === 'level' ? (
        <div className="space-step" data-testid="space-step-level">
          <div className="space-row">
            <Select label="Test level" testId="space-level" value={level} options={LEVELS.map((v) => ({ value: v, label: `${v} dBFS` }))} onChange={setLevel} disabled={busy} />
            <Select label="Microphone input" testId="space-input" value={String(input)} options={Array.from({ length: 8 }, (_, i) => ({ value: String(i + 1), label: `Input ${i + 1}` }))} onChange={(v) => setInput(Number(v))} disabled={busy} />
          </div>
          <Button kind="secondary" disabled={busy} onClick={() => void levelCheck()} data-testid="space-check">{busy ? 'Playing test sweep…' : 'Play test sweep'}</Button>
          {check ? <output role="status" className={`fx-notice space-verdict is-${check.level}`} data-testid="space-verdict" data-level={check.level}>{verdictText(check, input)}</output> : null}
        </div>
      ) : null}
      {step === 'sweep' ? (
        <div className="space-step" data-testid="space-step-sweep">
          <SegmentedControl label="Sweep length" showLabel items={SWEEP_LENGTHS.map((v) => ({ id: v, label: `${v} s`, disabled: busy }))} value={length} onChange={setLength} />
          {busy ? <ProgressBar label="Measuring the room" value={Math.min(1, elapsed / total)} /> : null}
          {busy ? <output role="status" className="space-hint">Keep the room quiet: {Math.max(0, Math.ceil(total - elapsed))} s left</output> : null}
        </div>
      ) : null}
      {step === 'result' && result ? (
        <div className="space-step" data-testid="space-step-result">
          <Overview peaks={overview} label={`Impulse response, ${result.seconds.toFixed(2)} s`} />
          <output className="space-hint" data-testid="space-result-info">{result.seconds.toFixed(2)} s · {Math.round(result.sampleRate / 100) / 10} kHz · peak {peakText(result.recordedPeakDb)}</output>
          <div className="space-grid">
            <Slider label="Trim start (ms)" value={edit.trimStartMs} min={0} max={1000} step={5} reset={0} onChange={(v) => patch({ trimStartMs: v })} />
            <Slider label="Length (ms)" value={edit.lengthMs} min={0} max={12000} step={50} reset={0} format={lengthText} onChange={(v) => patch({ lengthMs: v })} />
            <Slider label="Fade in (ms)" value={edit.fadeInMs} min={0} max={1000} step={5} reset={0} onChange={(v) => patch({ fadeInMs: v })} />
            <Slider label="Fade out (ms)" value={edit.fadeOutMs} min={0} max={3000} step={10} reset={DEFAULT_SPACE_EDIT.fadeOutMs} onChange={(v) => patch({ fadeOutMs: v })} />
            <Select label="Low cut" testId="space-lowcut" value={String(edit.lowCutHz) as (typeof LOW_CUTS)[number]} options={LOW_CUTS.map((v) => ({ value: v, label: v === '0' ? 'Off' : `${v} Hz` }))} onChange={(v) => patch({ lowCutHz: Number(v) })} />
            <Select label="High cut" testId="space-highcut" value={String(edit.highCutHz) as (typeof HIGH_CUTS)[number]} options={HIGH_CUTS.map((v) => ({ value: v, label: v === '0' ? 'Off' : `${Number(v) / 1000} kHz` }))} onChange={(v) => patch({ highCutHz: Number(v) })} />
            <Checkbox label="Normalise to -1 dBFS" checked={edit.normalize} onChange={(v) => patch({ normalize: v })} testId="space-normalize" />
            <Checkbox label="Reverse" checked={edit.reverse} onChange={(v) => patch({ reverse: v })} testId="space-reverse" />
          </div>
          <TextField label="Name" value={name} placeholder="Measured space" maxLength={80} onChange={setName} data-testid="space-name" />
        </div>
      ) : null}
      {error ? <output role="alert" className="fx-notice" data-testid="space-error">{error}</output> : null}
    </Dialog>
    {confirmDiscard ? (
      <Dialog
        title="Discard this measurement?"
        icon="warn"
        size="S"
        onClose={() => setConfirmDiscard(false)}
        className="space-discard"
        actions={
          <>
            <Button autoFocus kind="secondary" onClick={() => setConfirmDiscard(false)} data-testid="space-keep">Keep editing</Button>
            <Button kind="danger" onClick={() => { setConfirmDiscard(false); onClose() }} data-testid="space-discard">Discard</Button>
          </>
        }
      >
        <p className="muted">The room has not been saved as a space yet.</p>
      </Dialog>
    ) : null}
    </>,
    document.body
  )
}
