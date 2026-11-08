import { useState } from 'react'
import type { MidiClip } from '../../../../shared/music/midi'
import { PITCH_CLASS_NAMES, SCALES, arpeggiate, chordPitches, diatonicChordPads, parseDegrees, type ArpPattern, type ScaleName, type Voicing } from '../../../../shared/music/scales'
import { arpeggioCommand, insertChordCommand, progressionCommand, scaleLockCommand } from '../../store/musicEdits'

export interface ScaleLock { root: number; scale: ScaleName }
const SCALE_NAMES = Object.keys(SCALES) as ScaleName[]
const LABEL: Record<ScaleName, string> = { major: 'Major', naturalMinor: 'Natural minor', harmonicMinor: 'Harmonic minor', dorian: 'Dorian', phrygian: 'Phrygian', lydian: 'Lydian', mixolydian: 'Mixolydian', majorPentatonic: 'Major pentatonic', minorPentatonic: 'Minor pentatonic', blues: 'Blues', chromatic: 'Chromatic' }
const num = (v: string, lo: number, hi: number, fallback: number): number => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : fallback }
const uid = (): string => crypto.randomUUID()

/** DAW-D7: key/scale tools for the piano roll. Scale lock folds selected (or all) notes into the key as one undo step.
 * Chord pads insert diatonic chords (per key, with inversion and voicing) as one undo step at a chosen start tick.
 * Audition/playback of pads is not part of this panel (needs the D8 scheduler). The lock toggle is passed up to the piano roll for note entry. */
export function ScalePadPanel({ clip, ids, serial, lock, onLock, onError }: { clip: MidiClip; ids: readonly string[]; serial: number; lock: ScaleLock | null; onLock: (l: ScaleLock | null) => void; onError: (m: string) => void }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const [root, setRoot] = useState(lock?.root ?? 0), [scale, setScale] = useState<ScaleName>(lock?.scale ?? 'major')
  const [inversion, setInversion] = useState(0), [voicing, setVoicing] = useState<Voicing>('close')
  const [start, setStart] = useState(0), [length, setLength] = useState(480), [status, setStatus] = useState('')
  const [progression, setProgression] = useState('I V vi IV')
  const [arpPattern, setArpPattern] = useState<ArpPattern>('up'), [arpRate, setArpRate] = useState(120), [arpGate, setArpGate] = useState(80), [arpOctaves, setArpOctaves] = useState(1), [arpSteps, setArpSteps] = useState(8)
  const selectedNotes = clip.notes.filter(n => ids.includes(n.id))
  let pads: ReturnType<typeof diatonicChordPads> | null = null
  try { pads = diatonicChordPads(root, scale) } catch { pads = null }
  const scope = ids.length ? ids : undefined
  const report = (error: string | null, ok: string): void => { if (error) { setStatus(''); onError(error) } else { onError(''); setStatus(ok) } }
  const lockNotes = (): void => report(scaleLockCommand(clip, root, scale, scope, serial), `Locked ${scope ? scope.length + ' selected' : 'all'} notes to ${PITCH_CLASS_NAMES[root]} ${LABEL[scale].toLowerCase()} (one undo step).`)
  const playPad = (degree: number): void => {
    const pad = pads?.find(p => p.degree === degree)
    if (!pad) return
    let pitches: number[]
    try { pitches = chordPitches(60 + pad.root, pad.type, { inversion, voicing }) } catch (e) { onError(e instanceof Error ? e.message : 'Chord refused'); return }
    report(insertChordCommand(clip, pitches, { tick: start, duration: length, idPrefix: uid() }, serial), `Inserted ${pad.name} (${pitches.length} notes, one undo step).`)
  }
  const insertProgression = (): void => {
    let degrees: number[]
    try { degrees = parseDegrees(progression) } catch (e) { onError(e instanceof Error ? e.message : 'Progression refused'); return }
    report(progressionCommand(clip, root, scale, degrees, { tick: start, chordTicks: length, idPrefix: uid(), inversion, voicing }, serial), `Inserted ${degrees.length} chords from ${progression.trim()} (one undo step).`)
  }
  const insertArpeggio = (): void => {
    if (!selectedNotes.length) { onError('Select notes or a chord first'); return }
    const pitches = [...new Set(selectedNotes.map(n => n.pitch))]
    const tick = Math.min(...selectedNotes.map(n => n.tick))
    report(arpeggioCommand(clip, pitches, { tick, idPrefix: uid(), pattern: arpPattern, stepTicks: arpRate, gatePercent: arpGate, octaves: arpOctaves, steps: arpSteps }, serial), `Inserted ${arpSteps}-step arpeggio from the selected notes (one undo step).`)
  }
  const arpPreview = selectedNotes.length ? arpeggiate([...new Set(selectedNotes.map(n => n.pitch))], { pattern: arpPattern, stepTicks: arpRate, gatePercent: arpGate, octaves: arpOctaves, steps: arpSteps }).length : 0
  if (!open) return <button onClick={() => setOpen(true)} data-testid="midi-scale-open">Scale and chords…</button>
  return <fieldset className="scale-pad" data-testid="midi-scale-panel"><legend>Scale and chords</legend>
    <label>Key<select value={root} data-testid="midi-scale-root" onChange={e => { const r = Number(e.target.value); setRoot(r); if (lock) onLock({ root: r, scale }) }}>{PITCH_CLASS_NAMES.map((n, i) => <option key={n} value={i}>{n}</option>)}</select></label>
    <label>Scale<select value={scale} data-testid="midi-scale-name" onChange={e => { const s = e.target.value as ScaleName; setScale(s); if (lock) onLock({ root, scale: s }) }}>{SCALE_NAMES.map(s => <option key={s} value={s}>{LABEL[s]}</option>)}</select></label>
    <label><input type="checkbox" checked={!!lock} data-testid="midi-scale-lock-input" onChange={e => onLock(e.target.checked ? { root, scale } : null)} /> Scale lock for note entry</label>
    <button onClick={lockNotes} disabled={!clip.notes.length} data-testid="midi-scale-lock-apply">Lock {scope ? 'selected' : 'all'} notes to scale (one undo step)</button>
    {pads ? <>
      <div role="group" aria-label="Chord pads" className="chord-pads">{pads.map(p => <button key={p.degree} onClick={() => playPad(p.degree)} data-testid="midi-chord-pad" aria-label={`Insert chord ${p.name}, degree ${p.degree}`}>{p.name}</button>)}</div>
      <label>Inversion<select value={inversion} data-testid="midi-chord-inversion" onChange={e => setInversion(Number(e.target.value))}>{[0, 1, 2].map(i => <option key={i} value={i}>{i === 0 ? 'Root position' : `Inversion ${i}`}</option>)}</select></label>
      <label>Voicing<select value={voicing} data-testid="midi-chord-voicing" onChange={e => setVoicing(e.target.value as Voicing)}><option value="close">Close</option><option value="open">Open</option><option value="drop2">Drop 2</option></select></label>
      <label>Start tick<input type="number" min={0} max={clip.lengthTicks} value={start} data-testid="midi-chord-start" onChange={e => setStart(num(e.target.value, 0, clip.lengthTicks, 0))} /></label>
      <label>Length ticks<input type="number" min={1} max={clip.lengthTicks} value={length} data-testid="midi-chord-length" onChange={e => setLength(num(e.target.value, 1, clip.lengthTicks, 480))} /></label>
      <label>Progression (degrees, e.g. I V vi IV)<input type="text" value={progression} data-testid="midi-progression-input" onChange={e => setProgression(e.target.value)} /></label>
      <button onClick={insertProgression} disabled={!progression.trim()} data-testid="midi-progression-insert">Insert progression (each chord uses Length ticks; one undo step)</button>
    </> : <p className="muted small">Chord pads and progressions need a seven-note scale (major, minor or a mode).</p>}
    <fieldset className="arp-controls" data-testid="midi-arp-panel"><legend>Arpeggio from selected notes</legend>
      <label>Pattern<select value={arpPattern} data-testid="midi-arp-pattern" onChange={e => setArpPattern(e.target.value as ArpPattern)}><option value="up">Up</option><option value="down">Down</option><option value="upDown">Up and down</option><option value="order">Selection order</option></select></label>
      <label>Rate<select value={arpRate} data-testid="midi-arp-rate" onChange={e => setArpRate(Number(e.target.value))}><option value={240}>1/8</option><option value={120}>1/16</option><option value={60}>1/32</option></select></label>
      <label>Gate %<input type="number" min={1} max={100} value={arpGate} data-testid="midi-arp-gate" onChange={e => setArpGate(num(e.target.value, 1, 100, 80))} /></label>
      <label>Octaves<input type="number" min={1} max={4} value={arpOctaves} data-testid="midi-arp-octaves" onChange={e => setArpOctaves(num(e.target.value, 1, 4, 1))} /></label>
      <label>Steps<input type="number" min={1} max={64} value={arpSteps} data-testid="midi-arp-steps" onChange={e => setArpSteps(num(e.target.value, 1, 64, 8))} /></label>
      <button onClick={insertArpeggio} disabled={!selectedNotes.length} data-testid="midi-arp-insert">Insert arpeggio ({arpPreview} notes; one undo step)</button>
      {!selectedNotes.length && <p className="muted small">Select a chord or notes in the grid first.</p>}
    </fieldset>
    <p role="status" className="muted small" data-testid="midi-scale-status">{status || `Pads use the key ${PITCH_CLASS_NAMES[root]} ${LABEL[scale].toLowerCase()}. Chords are written into the clip; they are not auditioned here.`}</p>
    <button onClick={() => { setOpen(false) }} data-testid="midi-scale-close">Close</button>
  </fieldset>
}
