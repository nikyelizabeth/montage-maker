/**
 * Beat / bar / onset overlay for an analysed sample (R14-beats): a strip across the whole file with onset ticks, beat
 * lines and taller bar-start lines. Click the strip to add a beat (snapped to the chosen unit), drag a beat to move it,
 * select a beat and delete it or make it a bar start. Every edit is one correction sent through `onEdit` (one undo step,
 * owned by the panel). Beats are real buttons, so the keyboard works too: Delete removes, Enter makes a bar start.
 */
import { useRef, useState } from 'react'
import { Button } from '../../ui/Button'
import { Badge } from '../../ui/Display'
import { Select } from '../../ui/Fields'
import { snapSample, type SnapUnit } from '../../../../shared/music/beatSnap'
import { editAddBeat, editBeatsPerBar, editMoveBeat, editRemoveBeat, editSetDownbeat, shownOnsets } from '../../../../shared/music/beatEdits'
import type { EffectiveMusic, MusicCorrection } from '../../../../shared/music/musicAnalysisStore'

/** Beat buttons drawn; a very long file shows the first ones and says so. */
export const BEATS_SHOWN = 400

const SNAP_OPTIONS: { value: SnapUnit; label: string }[] = [
  { value: 'off', label: 'Off' }, { value: 'onset', label: 'Onset' }, { value: 'beat', label: 'Beat' }, { value: 'half-bar', label: 'Half bar' }, { value: 'bar', label: 'Bar' }
]
const BAR_OPTIONS = ['2', '3', '4', '5', '6', '7', '8'].map((v) => ({ value: v, label: v }))
/** Snap reach: clicks farther than this many pixels from a target keep their own position. */
const SNAP_PX = 12
/** FIX-R14 cp4: the strip is never narrower than this many pixels per drawn beat, so 7 px beat buttons never overlap at
 *  any zoom; a long file scrolls sideways inside the strip (the popover itself never grows). */
export const MIN_BEAT_PX = 10
const ZOOM_OPTIONS = ['1', '2', '4', '8'].map((v) => ({ value: v, label: v === '1' ? 'Fit' : `${v}x` }))

export function BeatOverlay({ id, music, onEdit, canUndo, onUndo }: {
  id: string
  music: EffectiveMusic
  onEdit: (c: MusicCorrection) => void
  canUndo: boolean
  onUndo: () => void
}): React.JSX.Element {
  const strip = useRef<HTMLDivElement>(null)
  const [unit, setUnit] = useState<SnapUnit>('beat')
  const [zoom, setZoom] = useState('1')
  // The selection belongs to one beat list: any change of the list (Halve, Double, Reset, Undo, add, delete) drops it,
  // so "Make bar start" / "Delete beat" never act on a beat the user did not pick.
  const beatsKey = music.beats.join(',')
  const [sel, setSel] = useState<{ key: string; index: number } | null>(null)
  const select = (i: number | null, key = beatsKey): void => setSel(i === null ? null : { key, index: i })
  const [drag, setDrag] = useState<{ index: number; sample: number } | null>(null)
  /** The pointer press on a beat: it already selected the beat, so the click that follows must not toggle it off. */
  const press = useRef<{ index: number; wasSelected: boolean; moved: boolean } | null>(null)
  /** A drag that ended over the empty strip must not also add a beat with its click. */
  const dragEnded = useRef(false)
  const len = Math.max(1, music.lengthSamples)
  /** Measured: flat clicks give < 0.15; an accented pattern about 0.25 (manager decision, R14-beats). */
  const lowBarConfidence = music.downbeats.length > 0 && music.downbeatConfidence < 0.15

  const sampleAt = (clientX: number): number => {
    const r = strip.current?.getBoundingClientRect()
    const w = r && r.width > 0 ? r.width : 1
    const raw = Math.round(Math.min(1, Math.max(0, (clientX - (r?.left ?? 0)) / w)) * len)
    const tol = Math.round((SNAP_PX / w) * len)
    return snapSample({ beats: music.beats, downbeats: music.downbeats, onsets: music.onsets, beatsPerBar: music.beatsPerBar }, unit, raw, tol)
  }
  const edit = (c: MusicCorrection | null): void => { if (c) onEdit(c) }
  const pct = (s: number): string => `${(Math.min(len, Math.max(0, s)) / len) * 100}%`
  const downSet = new Set(music.downbeats)
  const shown = music.beats.slice(0, BEATS_SHOWN)
  const selected = sel !== null && sel.key === beatsKey && sel.index < music.beats.length ? sel.index : null
  const endDrag = (): void => {
    if (!drag) return
    const c = editMoveBeat(music, drag.index, drag.sample)
    if (press.current) dragEnded.current = press.current.moved
    // The moved beat keeps its index (moves stay between neighbours) and stays selected in the new list.
    if (c?.beats) select(drag.index, c.beats.join(','))
    edit(c)
    setDrag(null)
  }

  return (
    <div className="beat-overlay" data-testid={`beat-overlay-${id}`}>
      <div className="arr-toolbar">
        <Select label="Snap" value={unit} options={SNAP_OPTIONS} testId={`beat-snap-${id}`} onChange={setUnit} />
        <Select label="Beats per bar" value={String(music.beatsPerBar)} options={BAR_OPTIONS} testId={`beat-bpb-${id}`}
          onChange={(v) => edit(editBeatsPerBar(music, Number(v)))} />
        <Select label="Zoom" value={zoom} options={ZOOM_OPTIONS} testId={`beat-zoom-${id}`} onChange={setZoom} />
        <Button disabled={!canUndo} data-testid={`beat-undo-${id}`} title="Undo the last edit on this beat strip (not project undo)"
          onClick={() => { select(null); onUndo() }}>Undo beat edit</Button>
      </div>
      <div className="arr-toolbar">
        <Button disabled={selected === null} data-testid={`beat-bar-start-${id}`} title="Make the selected beat the start of a bar"
          onClick={() => selected !== null && edit(editSetDownbeat(music, selected))}>Make bar start</Button>
        <Button disabled={selected === null} data-testid={`beat-delete-${id}`} onClick={() => { if (selected !== null) { edit(editRemoveBeat(music, selected)); select(null) } }}>Delete beat</Button>
        {music.corrected.beats || music.corrected.downbeats
          ? <span title="Set by you" data-testid={`beat-edited-${id}`}><Badge tone="accent">corrected</Badge></span>
          : lowBarConfidence && <span title={`Bar start confidence ${Math.round(music.downbeatConfidence * 100)} %`} data-testid={`beat-uncertain-${id}`}><Badge tone="neutral">bar starts uncertain</Badge></span>}
      </div>
      <div className="beat-scroll" data-testid={`beat-scroll-${id}`}>
        <div ref={strip} className="beat-strip" role="group" aria-label="Beats, bars and onsets. Click to add a beat; drag a beat to move it." data-testid={`beat-strip-${id}`}
          style={{ width: `${Number(zoom) * 100}%`, minWidth: `${shown.length * MIN_BEAT_PX}px` }}
          onClick={(e) => {
            if (e.target !== e.currentTarget) return
            if (dragEnded.current) { dragEnded.current = false; return }
            edit(editAddBeat(music, sampleAt(e.clientX)))
          }}
          onPointerDown={(e) => { if (e.target === e.currentTarget) dragEnded.current = false }}
          onPointerMove={(e) => {
            if (!drag) return
            const sample = sampleAt(e.clientX)
            if (sample !== drag.sample && press.current) press.current.moved = true
            setDrag({ index: drag.index, sample })
          }}
          onPointerUp={endDrag}
          onPointerLeave={() => setDrag(null)}>
          {shownOnsets(music.onsets).map((s) => <span key={`o${s}`} className="beat-onset" style={{ left: pct(s) }} aria-hidden="true" />)}
          {shown.map((s, i) => {
            const at = drag && drag.index === i ? drag.sample : s
            return (
              <Button key={`b${i}`} kind="ghost" data-testid={`beat-${id}-${i}`} data-bar={downSet.has(s) ? 'true' : 'false'}
                className={`beat-line${downSet.has(s) ? ' is-bar' : ''}`} style={{ left: pct(at) }}
                selected={selected === i} aria-label={`${downSet.has(s) ? 'Bar start' : 'Beat'} at ${(s / music.sampleRate).toFixed(2)} seconds`}
                onClick={(e) => {
                  e.stopPropagation()
                  const p = press.current
                  press.current = null
                  dragEnded.current = false
                  // A mouse click (detail >= 1) after a press on this beat: the press already selected it; only a plain
                  // click on a beat that was selected before the press toggles it off. Keyboard / programmatic clicks toggle.
                  if (p && p.index === i && e.detail !== 0) { if (p.wasSelected && !p.moved) select(null); return }
                  select(selected === i ? null : i)
                }}
                onPointerDown={(e) => {
                  e.stopPropagation()
                  press.current = { index: i, wasSelected: selected === i, moved: false }
                  try { e.currentTarget.setPointerCapture?.(e.pointerId) } catch { /* no active pointer (synthetic event) */ }
                  select(i)
                  setDrag({ index: i, sample: s })
                }}
                onKeyDown={(e) => {
                  press.current = null
                  if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); edit(editRemoveBeat(music, i)); select(null) }
                  else if (e.key === 'Enter') { e.preventDefault(); edit(editSetDownbeat(music, i)) }
                }} />
            )
          })}
        </div>
      </div>
      {music.beats.length > BEATS_SHOWN && <span className="muted small">+{music.beats.length - BEATS_SHOWN} more beats not drawn</span>}
      {music.beats.length === 0 && <span className="muted small" data-testid={`beat-none-${id}`}>No beats yet: click the strip to add one.</span>}
    </div>
  )
}
