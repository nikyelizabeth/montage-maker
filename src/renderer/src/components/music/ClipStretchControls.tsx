import { useRef, useState } from 'react'
import type { MusicClip } from '../../../../shared/music/model'
import { settingsOf, type StretchSettings } from '../../../../shared/music/clipStretch'
import { MAX_RATIO, MAX_SEMITONES, MIN_RATIO, QUALITY_INFO, STRETCH_QUALITIES, type StretchQuality } from '../../../../shared/music/stretchDsp'
import { applyClipStretch } from '../../store/clipStretch'
import { Button } from '../../ui/Button'
import { Select, TextField } from '../../ui/Fields'
import { InspectorGroup } from '../InspectorGroup'

const QUALITY_OPTIONS = STRETCH_QUALITIES.map((q) => ({ value: q, label: `${QUALITY_INFO[q].label} · ${QUALITY_INFO[q].cost}` }))

/** DAW-E9: Stretch & pitch for one audio clip (the work and the one-undo command are in store/clipStretch.ts). */
export function ClipStretchControls({ clip }: { clip: MusicClip }): React.JSX.Element {
  const now = settingsOf(clip)
  const [ratio, setRatio] = useState<string | null>(null)
  const [semis, setSemis] = useState<string | null>(null)
  const [quality, setQuality] = useState<StretchQuality | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [problem, setProblem] = useState('')
  const running = useRef(false)
  const want: StretchSettings = { ratio: ratio === null ? now.ratio : Number(ratio), semitones: semis === null ? now.semitones : Number(semis), quality: quality ?? now.quality, ...(now.warp ? { warp: now.warp } : {}) }
  const ratioOk = Number.isFinite(want.ratio) && want.ratio >= MIN_RATIO && want.ratio <= MAX_RATIO
  const semisOk = Number.isFinite(want.semitones) && Math.abs(want.semitones) <= MAX_SEMITONES
  const changed = want.ratio !== now.ratio || want.semitones !== now.semitones || want.quality !== now.quality

  const run = async (settings: StretchSettings): Promise<void> => {
    if (running.current) return
    running.current = true
    setBusy(true)
    setProblem('')
    setMessage('')
    const r = await applyClipStretch(clip.id, settings)
    running.current = false
    setBusy(false)
    if (!r.ok) { setProblem(r.problem); return }
    setRatio(null)
    setSemis(null)
    setQuality(null)
    setMessage(r.message)
  }

  // FIX-DAW-E9-review M1/M2: one titled group (shared InspectorGroup heading) with Stretch, Pitch, Quality and the two actions on
  // ONE wrapping row, so the input and Apply are visible together in the short lower panel at 1366x768.
  return (
    <InspectorGroup title="Stretch & pitch" hint="Change the length and pitch of this clip's audio" openFor={['audioClip']}>
      <div className="inspector-fields" data-testid="clip-stretch">
        <div className="ui-inspector-row" data-testid="clip-stretch-row">
          <TextField label="Stretch (× length)" type="number" data-testid="insp-clip-stretch-ratio" value={ratio ?? String(now.ratio)} min={MIN_RATIO} max={MAX_RATIO} step={0.01} disabled={busy} error={ratioOk ? undefined : `${MIN_RATIO} to ${MAX_RATIO}`} onChange={setRatio} />
          <TextField label="Pitch (semitones)" type="number" data-testid="insp-clip-stretch-pitch" value={semis ?? String(now.semitones)} min={-MAX_SEMITONES} max={MAX_SEMITONES} step={0.1} disabled={busy} error={semisOk ? undefined : `−${MAX_SEMITONES} to +${MAX_SEMITONES}`} onChange={setSemis} />
          <Select label="Quality" value={want.quality} options={QUALITY_OPTIONS} disabled={busy} testId="insp-clip-stretch-quality" title="Draft is fastest; High suits chords and full mixes (no formant preservation)" onChange={(q) => setQuality(q)} />
          <div className="inspector-actions">
            <Button data-testid="insp-clip-stretch-apply" disabled={busy || !ratioOk || !semisOk || !changed} title="Render the original audio of this clip with these settings as new audio; the original file is kept and undo brings the clip back" onClick={() => void run(want)}>
              Apply stretch
            </Button>
            <Button data-testid="insp-clip-stretch-reset" disabled={busy || clip.stretch === undefined} title="Remove the stretch and pitch change: play the original audio again (no render)" onClick={() => void run({ ratio: 1, semitones: 0, quality: now.quality })}>
              Remove stretch
            </Button>
          </div>
        </div>
        {now.warp && <span className="muted small">{now.warp.length} warp marker{now.warp.length === 1 ? '' : 's'}</span>}
        {busy && <span role="status" className="muted small">Stretching… (Jobs shows progress and Cancel)</span>}
        {message && <span role="status" className="muted small" data-testid="insp-clip-stretch-summary">{message}</span>}
        {problem && <p role="alert" className="ui-hint ui-tone-error" data-testid="insp-clip-stretch-problem">{problem}</p>}
      </div>
    </InspectorGroup>
  )
}
