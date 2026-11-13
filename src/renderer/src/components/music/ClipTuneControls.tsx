import { useState } from 'react'
import type { MusicClip } from '../../../../shared/music/model'
import { activeTune, settingsOf } from '../../../../shared/music/clipStretch'
import { NEUTRAL_TUNE, PITCH_NAMES, TUNE_SCALES, type PitchTune, type TuneScale } from '../../../../shared/music/pitchCorrect'
import { applyClipStretch } from '../../store/clipStretch'
import { Button } from '../../ui/Button'
import { Select, TextField } from '../../ui/Fields'
import { InspectorGroup } from '../InspectorGroup'

const SCALE_LABEL: Record<TuneScale, string> = { chromatic: 'Chromatic (any note)', major: 'Major', minor: 'Minor' }
const SCALE_OPTIONS = TUNE_SCALES.map((s) => ({ value: s, label: SCALE_LABEL[s] }))
const KEY_OPTIONS = PITCH_NAMES.map((n, i) => ({ value: String(i), label: n }))

/**
 * DAW-E10: basic pitch correction for one audio clip (one voice or instrument at a time). It uses the DAW-E9 render path: the
 * clip's ORIGINAL audio is corrected and rendered into new audio, the original is kept, Apply is one undo step. Formant
 * preservation is not offered by the shipped processor, so there is no control for it (stated in the note).
 */
export function ClipTuneControls({ clip }: { clip: MusicClip }): React.JSX.Element {
  const now = settingsOf(clip)
  const applied: PitchTune = now.tune ?? NEUTRAL_TUNE
  const [scale, setScale] = useState<TuneScale | null>(null)
  const [key, setKey] = useState<string | null>(null)
  const [amount, setAmount] = useState<string | null>(null)
  const [speed, setSpeed] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [problem, setProblem] = useState('')
  const want: PitchTune = { scale: scale ?? applied.scale, key: key === null ? applied.key : Number(key), amount: amount === null ? (now.tune ? applied.amount : 100) : Number(amount), speed: speed === null ? applied.speed : Number(speed) }
  const amountOk = Number.isFinite(want.amount) && want.amount >= 0 && want.amount <= 100
  const speedOk = Number.isFinite(want.speed) && want.speed >= 0 && want.speed <= 100
  const same = (a: PitchTune, b: PitchTune): boolean => a.scale === b.scale && a.key === b.key && a.amount === b.amount && a.speed === b.speed
  const changed = !same(want, applied) && !(want.amount === 0 && !now.tune)

  const run = async (tune: PitchTune | undefined): Promise<void> => {
    if (busy) return
    setBusy(true)
    setProblem('')
    setMessage('')
    const { tune: _drop, ...rest } = now
    const r = await applyClipStretch(clip.id, { ...rest, ...(activeTune(tune) ? { tune: tune! } : {}) })
    setBusy(false)
    if (!r.ok) { setProblem(r.problem); return }
    setScale(null)
    setKey(null)
    setAmount(null)
    setSpeed(null)
    setMessage(tune && activeTune(tune) ? 'Pitch correction applied.' : 'Pitch correction removed.')
  }

  return (
    <InspectorGroup title="Pitch correction" hint="Snap a single voice or instrument to a scale" openFor={['audioClip']}>
      <div className="inspector-fields" data-testid="clip-tune">
        <div className="ui-inspector-row" data-testid="clip-tune-row">
          <Select label="Scale" value={want.scale} options={SCALE_OPTIONS} disabled={busy} testId="insp-clip-tune-scale" onChange={(v) => setScale(v as TuneScale)} />
          <Select label="Key" value={String(want.key)} options={KEY_OPTIONS} disabled={busy || want.scale === 'chromatic'} testId="insp-clip-tune-key" title={want.scale === 'chromatic' ? 'The chromatic scale has no key' : 'The tonic of the scale'} onChange={setKey} />
          <TextField label="Amount (%)" type="number" data-testid="insp-clip-tune-amount" value={amount ?? String(now.tune ? applied.amount : 100)} min={0} max={100} step={1} disabled={busy} error={amountOk ? undefined : '0 to 100'} onChange={setAmount} />
          <TextField label="Speed (0 slow · 100 instant)" type="number" data-testid="insp-clip-tune-speed" value={speed ?? String(applied.speed)} min={0} max={100} step={1} disabled={busy} error={speedOk ? undefined : '0 to 100'} onChange={setSpeed} />
          <div className="inspector-actions">
            <Button data-testid="insp-clip-tune-apply" disabled={busy || !amountOk || !speedOk || !changed} title="Render the original audio of this clip with the pitch correction as new audio; the original file is kept and undo brings the clip back" onClick={() => void run(want)}>
              Apply pitch correction
            </Button>
            <Button data-testid="insp-clip-tune-remove" disabled={busy || !now.tune} title="Remove the pitch correction (stretch and pitch settings stay)" onClick={() => void run(undefined)}>
              Remove correction
            </Button>
          </div>
        </div>
        {busy && <span role="status" className="muted small">Correcting… (Jobs shows progress and Cancel)</span>}
        {message && <span role="status" className="muted small" data-testid="insp-clip-tune-summary">{message}</span>}
        {problem && <p role="alert" className="ui-hint ui-tone-error" data-testid="insp-clip-tune-problem">{problem}</p>}
        <span className="muted small" data-testid="insp-clip-tune-limit">One voice or instrument at a time; formant preservation is not available.</span>
      </div>
    </InspectorGroup>
  )
}
