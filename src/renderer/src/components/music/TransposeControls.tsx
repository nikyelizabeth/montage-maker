/**
 * R14-transpose-b: Transpose inspector group for one audio or MIDI clip.
 * MIDI → transposeMidiCommand (one undo). Audio → planAudioTranspose then applyClipStretch (same DAW-E9 path).
 * Handler for Ctrl K `music.transpose` is registered here so App.tsx stays outside Owns.
 */
import { useEffect, useRef, useState } from 'react'
import type { MidiClip } from '../../../../shared/music/midi'
import { readMusic, type MusicClip } from '../../../../shared/music/model'
import { AUDIO_TRANSPOSE_MAX, MIDI_TRANSPOSE_MAX, planAudioTranspose, transposeMidiCommand } from '../../../../shared/music/transpose'
import { registerCommands } from '../../store/commands'
import { applyClipStretch } from '../../store/clipStretch'
import { musicCommand } from '../../store/musicEdits'
import { useProjectState } from '../../store/project'
import { Button, Checkbox, TextField } from '../../ui'
import { InspectorGroup } from '../InspectorGroup'

/** Ctrl K "Transpose…": open the Transpose group and focus the interval field. */
export function focusTranspose(): string | null {
  const el = document.querySelector<HTMLElement>('[data-testid="insp-transpose-semitones"]')
  if (!el) return 'Select an audio or MIDI clip first. Transpose is in the Clip / MIDI Inspector (and the piano roll).'
  const group = el.closest('details')
  if (group) group.open = true
  el.scrollIntoView({ block: 'nearest' })
  el.focus()
  return null
}

type Props = { audioClip: MusicClip } | { midiClip: MidiClip }

/** Interval stepper, optional fold-by-octaves (MIDI), Apply; refusal reasons inline. */
export function TransposeControls(props: Props): React.JSX.Element {
  const midi = 'midiClip' in props
  const clipId = midi ? props.midiClip.id : props.audioClip.id
  const max = midi ? MIDI_TRANSPOSE_MAX : AUDIO_TRANSPOSE_MAX
  const music = useProjectState().project.music
  const read = readMusic(music)
  const section = read.status === 'ok' ? read.section : undefined
  const [semisText, setSemisText] = useState('0')
  const [fold, setFold] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [problem, setProblem] = useState('')
  const running = useRef(false)

  useEffect(() => registerCommands({ 'music.transpose': { run: () => { const r = focusTranspose(); if (r) window.alert(r) } } }), [])

  const semis = Number(semisText)
  const semisOk = Number.isSafeInteger(semis) && Math.abs(semis) <= max && semis !== 0

  const bump = (delta: number): void => {
    const cur = Number.isSafeInteger(semis) ? semis : 0
    const next = Math.max(-max, Math.min(max, cur + delta))
    setSemisText(String(next))
    setProblem('')
    setMessage('')
  }

  const apply = async (): Promise<void> => {
    if (running.current || !semisOk) return
    running.current = true
    setBusy(true)
    setProblem('')
    setMessage('')
    try {
      if (midi) {
        if (!section?.midi?.clips) { setProblem('This project has no MIDI clips.'); return }
        const cmd = transposeMidiCommand(section.midi.clips, [clipId], semis, fold ? 'fold' : 'refuse')
        const err = musicCommand(cmd)
        if (err) { setProblem(err); return }
        setMessage(semis > 0 ? `Transposed up ${semis} semitone${semis === 1 ? '' : 's'}.` : `Transposed down ${-semis} semitone${semis === -1 ? '' : 's'}.`)
        setSemisText('0')
        return
      }
      if (!section) { setProblem('This project has no editable music section.'); return }
      const planned = planAudioTranspose(section, clipId, semis)
      if (!planned.ok) { setProblem(planned.reason); return }
      const s = planned.plan.stretch
      const r = await applyClipStretch(clipId, {
        ratio: s.ratio,
        semitones: s.semitones,
        quality: s.quality,
        ...(s.warp && s.warp.length > 0 ? { warp: s.warp } : {}),
        ...(s.tune ? { tune: s.tune } : {}),
      })
      if (!r.ok) { setProblem(r.problem); return }
      setMessage(r.message)
      setSemisText('0')
    } catch (e) {
      setProblem(e instanceof Error ? e.message : 'Transpose refused.')
    } finally {
      running.current = false
      setBusy(false)
    }
  }

  // midiNotes is the Inspector kind for a selected MIDI clip (there is no separate midiClip kind).
  return (
    <InspectorGroup title="Transpose" hint="Move this clip up or down by whole semitones" openFor={['audioClip', 'midiNotes']}>
      <div className="inspector-fields" data-testid="clip-transpose">
        <div className="ui-inspector-row" data-testid="clip-transpose-row">
          <div className="inspector-actions" role="group" aria-label="Interval in semitones">
            <Button data-testid="insp-transpose-down" disabled={busy || (Number.isSafeInteger(semis) && semis <= -max)} title={`Down one semitone (limit −${max})`} onClick={() => bump(-1)} aria-label="Down one semitone">
              −
            </Button>
            <TextField
              label="Interval (semitones)"
              type="number"
              data-testid="insp-transpose-semitones"
              value={semisText}
              min={-max}
              max={max}
              step={1}
              disabled={busy}
              error={semisText.trim() === '' || !Number.isSafeInteger(semis) || Math.abs(semis) > max ? `Whole number −${max} to +${max}` : undefined}
              onChange={(t) => { setSemisText(t); setProblem(''); setMessage('') }}
            />
            <Button data-testid="insp-transpose-up" disabled={busy || (Number.isSafeInteger(semis) && semis >= max)} title={`Up one semitone (limit +${max})`} onClick={() => bump(1)} aria-label="Up one semitone">
              +
            </Button>
          </div>
          {midi && (
            <Checkbox
              label="Fold out-of-range notes by octaves"
              checked={fold}
              disabled={busy}
              testId="insp-transpose-fold"
              title="When off, Mirage refuses a transpose that would push any note outside MIDI 0-127"
              onChange={setFold}
            />
          )}
          <div className="inspector-actions">
            <Button data-testid="insp-transpose-apply" disabled={busy || !semisOk} title={midi ? 'Move every note of this MIDI clip by the interval (one undo step)' : 'Add the interval to this clip pitch via Stretch and pitch (one undo step)'} onClick={() => void apply()}>
              Apply
            </Button>
          </div>
        </div>
        {busy && <span role="status" className="muted small">{midi ? 'Transposing…' : 'Transposing… (Activity shows progress and Cancel)'}</span>}
        {message && <span role="status" className="muted small" data-testid="insp-transpose-summary">{message}</span>}
        {problem && <p role="alert" className="ui-hint ui-tone-error" data-testid="insp-transpose-problem">{problem}</p>}
      </div>
    </InspectorGroup>
  )
}
