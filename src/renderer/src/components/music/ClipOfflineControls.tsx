import { useMemo, useRef, useState } from 'react'
import type { MusicClip } from '../../../../shared/music/model'
import { historyOf } from '../../../../shared/music/clipOffline'
import {
  MAX_OFFLINE_GAIN_DB, MIN_OFFLINE_GAIN_DB, OFFLINE_OP_LABELS, OFFLINE_OP_TYPES, appendStep, moveStep, removeStep, setStepEnabled, updateStep,
  type HistoryEdit, type OfflineHistory, type OfflineOp, type OfflineOpType, type OfflineStep
} from '../../../../shared/music/offlineProcess'
import { MAX_RATIO, MAX_SEMITONES, MIN_RATIO } from '../../../../shared/music/stretchDsp'
import { applyClipOffline } from '../../store/clipOffline'
import { musicSampleRate } from '../../store/clipStretch'
import { Button, IconButton } from '../../ui/Button'
import { Select, TextField } from '../../ui/Fields'
import { Switch } from '../../ui/Toggle'
import { InspectorGroup } from '../InspectorGroup'

const OP_OPTIONS = OFFLINE_OP_TYPES.map((t) => ({ value: t, label: OFFLINE_OP_LABELS[t] }))

/** A new step's starting values (each is a real, audible change the user then adjusts). */
function defaultOp(type: OfflineOpType, rate: number): OfflineOp {
  switch (type) {
    case 'normalize': return { type, peakDb: -1 }
    case 'gain': return { type, db: -3 }
    case 'reverse': case 'dcRemove': return { type }
    case 'fadeIn': case 'fadeOut': return { type, samples: Math.round(rate / 2), shape: 'equalPower' }
    case 'silence': return { type, start: 0, end: Math.round(rate / 2) }
    case 'pitchShift': return { type, semitones: 2, quality: 'normal' }
    case 'timeStretch': return { type, ratio: 1.25, quality: 'normal' }
  }
}

interface Field { key: string; label: string; value: number; min: number; max: number; step: number; make: (v: number) => OfflineOp }

/** The editable numbers of one step (seconds in the UI, samples in the stored process). */
function fieldsOf(op: OfflineOp, rate: number): Field[] {
  const sec = (n: number): number => Number((n / rate).toFixed(3))
  const smp = (s: number): number => Math.round(s * rate)
  switch (op.type) {
    case 'normalize': return [{ key: 'peak', label: 'Peak (dB)', value: op.peakDb, min: -60, max: 0, step: 0.1, make: (v) => ({ ...op, peakDb: v }) }]
    case 'gain': return [{ key: 'db', label: 'Gain (dB)', value: op.db, min: MIN_OFFLINE_GAIN_DB, max: MAX_OFFLINE_GAIN_DB, step: 0.1, make: (v) => ({ ...op, db: v }) }]
    case 'fadeIn': case 'fadeOut': return [{ key: 'len', label: 'Length (s)', value: sec(op.samples), min: 0, max: 600, step: 0.01, make: (v) => ({ ...op, samples: smp(v) }) }]
    case 'silence': return [
      { key: 'from', label: 'From (s)', value: sec(op.start), min: 0, max: 900, step: 0.01, make: (v) => ({ ...op, start: smp(v) }) },
      { key: 'to', label: 'To (s)', value: sec(op.end), min: 0, max: 900, step: 0.01, make: (v) => ({ ...op, end: smp(v) }) }
    ]
    case 'pitchShift': return [{ key: 'semi', label: 'Pitch (semitones)', value: op.semitones, min: -MAX_SEMITONES, max: MAX_SEMITONES, step: 0.1, make: (v) => ({ ...op, semitones: v }) }]
    case 'timeStretch': return [{ key: 'ratio', label: 'Stretch (× length)', value: op.ratio, min: MIN_RATIO, max: MAX_RATIO, step: 0.01, make: (v) => ({ ...op, ratio: v }) }]
    default: return []
  }
}

/** A number field that keeps what is typed until it is a valid number (then the step is updated), and shows the stored value again after. */
function StepField({ field, testId, disabled, onValue }: { field: Field; testId: string; disabled: boolean; onValue: (v: number) => void }): React.JSX.Element {
  const [text, setText] = useState<string | null>(null)
  return (
    <TextField
      label={field.label} type="number" step={field.step} min={field.min} max={field.max} data-testid={testId} disabled={disabled}
      className="clip-offline-field"
      value={text ?? String(field.value)}
      onChange={(t) => { setText(t); const v = Number(t); if (t.trim() !== '' && Number.isFinite(v)) onValue(v) }}
      onBlur={() => setText(null)}
    />
  )
}

const sameHistory = (a: OfflineHistory, b: OfflineHistory): boolean => JSON.stringify(a) === JSON.stringify(b)

/** R12b: offline processes for one audio clip: a re-editable list (add, adjust, switch off, reorder, remove) rendered from the original audio. */
export function ClipOfflineControls({ clip }: { clip: MusicClip }): React.JSX.Element {
  const now = useMemo(() => historyOf(clip), [clip])
  const rate = useMemo(musicSampleRate, [])
  const [draft, setDraft] = useState<OfflineHistory | null>(null)
  const [adding, setAdding] = useState<OfflineOpType>('normalize')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [problem, setProblem] = useState('')
  const running = useRef(false)
  const history = draft ?? now
  const changed = draft !== null && !sameHistory(draft, now)
  const stretched = clip.stretch !== undefined

  const edit = (r: HistoryEdit): void => {
    if (!r.ok) { setProblem(r.reason.charAt(0).toUpperCase() + r.reason.slice(1) + '.'); return }
    setProblem('')
    setMessage('')
    setDraft(r.history)
  }

  const run = async (h: OfflineHistory): Promise<void> => {
    if (running.current) return
    running.current = true
    setBusy(true)
    setProblem('')
    setMessage('')
    const r = await applyClipOffline(clip.id, h)
    running.current = false
    setBusy(false)
    if (!r.ok) { setProblem(r.problem); return }
    setDraft(null)
    setMessage(r.message)
  }

  const stepRow = (s: OfflineStep, i: number): React.JSX.Element => (
    <div className="clip-offline-step" key={s.id} data-testid={`insp-clip-offline-step-${i}`}>
      <Switch
        label={`${i + 1}. ${s.op.type === 'samplePencil' ? 'Sample pencil' : OFFLINE_OP_LABELS[s.op.type]}`}
        checked={s.enabled}
        disabled={busy}
        testId={`insp-clip-offline-enabled-${i}`}
        title="Switch this process on or off (Apply renders the change)"
        onChange={(on) => edit(setStepEnabled(history, s.id, on))}
      />
      <div className="clip-offline-step-fields">
        {s.op.type !== 'samplePencil' && fieldsOf(s.op, rate).map((f) => (
          <StepField key={`${s.id}-${f.key}`} field={f} testId={`insp-clip-offline-${f.key}-${i}`} disabled={busy} onValue={(v) => edit(updateStep(history, s.id, f.make(v)))} />
        ))}
      </div>
      <div className="clip-offline-step-actions">
        <IconButton data-testid={`insp-clip-offline-up-${i}`} label={`Move process ${i + 1} up`} disabled={busy || i === 0} onClick={() => edit(moveStep(history, s.id, i - 1))}>↑</IconButton>
        <IconButton data-testid={`insp-clip-offline-down-${i}`} label={`Move process ${i + 1} down`} disabled={busy || i === history.length - 1} onClick={() => edit(moveStep(history, s.id, i + 1))}>↓</IconButton>
        <IconButton data-testid={`insp-clip-offline-remove-${i}`} label={`Remove process ${i + 1}`} disabled={busy} onClick={() => edit(removeStep(history, s.id))}>×</IconButton>
      </div>
    </div>
  )

  return (
    <InspectorGroup title="Offline processes" hint="Normalize, fade, reverse, pitch and more, rendered from the original audio" openFor={['audioClip']}>
      <div className="inspector-fields clip-offline" data-testid="clip-offline">
        {stretched && <p className="ui-hint" data-testid="insp-clip-offline-blocked">Remove the stretch of this clip before processing it offline.</p>}
        <div className="clip-offline-add">
          <Select label="Process" value={adding} options={OP_OPTIONS} disabled={busy || stretched} testId="insp-clip-offline-type" onChange={(t) => setAdding(t as OfflineOpType)} />
          <div className="clip-offline-add-actions">
            <Button data-testid="insp-clip-offline-add" disabled={busy || stretched} title="Add this process to the end of the list; Apply renders it" onClick={() => edit(appendStep(history, crypto.randomUUID(), defaultOp(adding, rate)))}>Add process</Button>
          </div>
        </div>
        {history.map(stepRow)}
        <div className="clip-offline-footer">
          <Button data-testid="insp-clip-offline-apply" disabled={busy || stretched || !changed} title="Render the original audio of this clip through the switched-on processes as new audio; undo brings the clip back" onClick={() => void run(history)}>Apply processes</Button>
          <Button data-testid="insp-clip-offline-reset" disabled={busy || (now.length === 0 && !changed)} title="Remove all processes: play the original audio again (no render)" onClick={() => (now.length === 0 ? setDraft(null) : void run([]))}>Reset</Button>
        </div>
        {busy && <span role="status" className="muted small">Processing… (Activity shows progress and Cancel)</span>}
        {message && <span role="status" className="muted small" data-testid="insp-clip-offline-summary">{message}</span>}
        {problem && <p role="alert" className="ui-hint ui-tone-error" data-testid="insp-clip-offline-problem">{problem}</p>}
      </div>
    </InspectorGroup>
  )
}
