import { useEffect, useMemo, useState } from 'react'
import type { MidiClip } from '../../../../shared/music/midi'
import { GROOVE_TEMPLATES, TRANSFORM_GRIDS, transformNotes, type GrooveTemplate, type Transform, type TransformGrid } from '../../../../shared/music/noteTransforms'
import { transformCommand } from '../../store/musicEdits'

type Kind = Transform['type']
const KINDS: readonly [Kind, string][] = [['quantize', 'Quantize'], ['humanize', 'Humanize'], ['swing', 'Swing'], ['groove', 'Groove']]
const num = (v: string, lo: number, hi: number, fallback: number): number => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : fallback }

/** DAW-D6b: preview-then-apply note timing transforms. Preview is pure (transformNotes); Apply is one undoable batch.
 * Selected notes only; all notes when none are selected. Controllers (clip.events) are never moved by these transforms. */
export function NoteTransformPanel({ clip, ids, serial, onPreview, onError }: { clip: MidiClip; ids: readonly string[]; serial: number; onPreview: (c: MidiClip | null) => void; onError: (m: string) => void }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const [kind, setKind] = useState<Kind>('quantize'), [grid, setGrid] = useState<TransformGrid>('1/16'), [strength, setStrength] = useState(100), [amount, setAmount] = useState(50)
  const [template, setTemplate] = useState<GrooveTemplate>('mpc'), [seed, setSeed] = useState(1), [timing, setTiming] = useState(20), [velocity, setVelocity] = useState(10)
  const transform: Transform = kind === 'quantize' ? { type: 'quantize', grid, strength }
    : kind === 'humanize' ? { type: 'humanize', seed, timingTicks: timing, velocity }
    : kind === 'swing' ? { type: 'swing', grid, amount }
    : { type: 'groove', grid, template, strength }
  const scope = ids.length ? ids : undefined
  const key = JSON.stringify(transform) + '|' + (scope?.join(',') ?? '*')
  const result = useMemo(() => {
    if (!open) return null
    try { return { notes: transformNotes(clip.notes, transform, scope), error: '' } } catch (e) { return { notes: null, error: e instanceof Error ? e.message : 'Invalid transform' } }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, clip, key])
  useEffect(() => { onPreview(result?.notes ? { ...clip, notes: result.notes } : null) }, [result]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => onPreview(null), []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setOpen(false) }, [clip.id])
  const close = (): void => { setOpen(false); onPreview(null) }
  const apply = (): void => {
    const error = transformCommand(clip, transform, scope, serial)
    if (error) onError(error); else { onError(''); close() }
  }
  const changed = result?.notes ? result.notes.filter((n, i) => n.tick !== clip.notes[i].tick || n.velocity !== clip.notes[i].velocity).length : 0
  if (!open) return <button onClick={() => setOpen(true)} disabled={!clip.notes.length} data-testid="midi-transform-open">Transform notes…</button>
  return <fieldset className="note-transform" data-testid="midi-transform-panel"><legend>Transform notes</legend>
    <label>Transform<select value={kind} data-testid="midi-transform-kind" onChange={e => setKind(e.target.value as Kind)}>{KINDS.map(([k, label]) => <option key={k} value={k}>{label}</option>)}</select></label>
    {kind !== 'humanize' && <label>Grid<select value={grid} data-testid="midi-transform-grid" onChange={e => setGrid(e.target.value as TransformGrid)}>{(Object.keys(TRANSFORM_GRIDS) as TransformGrid[]).map(g => <option key={g} value={g}>{g}</option>)}</select></label>}
    {(kind === 'quantize' || kind === 'groove') && <label>Strength %<input type="number" min={0} max={100} value={strength} data-testid="midi-transform-strength" onChange={e => setStrength(num(e.target.value, 0, 100, 100))} /></label>}
    {kind === 'swing' && <label>Swing %<input type="number" min={0} max={100} value={amount} data-testid="midi-transform-amount" onChange={e => setAmount(num(e.target.value, 0, 100, 50))} /></label>}
    {kind === 'groove' && <label>Groove<select value={template} data-testid="midi-transform-template" onChange={e => setTemplate(e.target.value as GrooveTemplate)}>{(Object.keys(GROOVE_TEMPLATES) as GrooveTemplate[]).map(g => <option key={g} value={g}>{g}</option>)}</select></label>}
    {kind === 'humanize' && <>
      <label>Seed<input type="number" min={0} max={4294967295} value={seed} data-testid="midi-transform-seed" onChange={e => setSeed(num(e.target.value, 0, 4294967295, 1))} /></label>
      <label>Timing ± ticks<input type="number" min={0} max={240} value={timing} data-testid="midi-transform-timing" onChange={e => setTiming(num(e.target.value, 0, 240, 20))} /></label>
      <label>Velocity ±<input type="number" min={0} max={127} value={velocity} data-testid="midi-transform-velocity" onChange={e => setVelocity(num(e.target.value, 0, 127, 10))} /></label></>}
    <p role="status" className="muted small" data-testid="midi-transform-status">{result?.error || `Preview: ${changed} of ${scope ? ids.length : clip.notes.length} ${scope ? 'selected' : ''} notes change. Applies to ${scope ? 'selected notes' : 'all notes (none selected)'}. Note lengths and controllers are not changed.`}</p>
    <button onClick={apply} disabled={!result?.notes} data-testid="midi-transform-apply">Apply (one undo step)</button> <button onClick={close} data-testid="midi-transform-cancel">Cancel</button>
  </fieldset>
}
