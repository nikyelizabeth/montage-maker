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
import { editAddBeat, editBeatsPerBar, editMoveBeat, editRemoveBeat, editSetDownbeat } from '../../../../shared/music/beatEdits'
import type { EffectiveMusic, MusicCorrection } from '../../../../shared/music/musicAnalysisStore'

/** Beat buttons drawn; a very long file shows the first ones and says so. */
export const BEATS_SHOWN = 400

const SNAP_OPTIONS: { value: SnapUnit; label: string }[] = [
  { value: 'off', label: 'Off' }, { value: 'onset', label: 'Onset' }, { value: 'beat', label: 'Beat' }, { value: 'half-bar', label: 'Half bar' }, { value: 'bar', label: 'Bar' }
]
const BAR_OPTIONS = ['2', '3', '4', '5', '6', '7', '8'].map((v) => ({ value: v, label: v }))
/** Snap reach: clicks farther than this many pixels from a target keep their own position. */
const SNAP_PX = 12

export function BeatOverlay({ id, music, onEdit, canUndo, onUndo }: {
  id: string
  music: EffectiveMusic
  onEdit: (c: MusicCorrection) => void
  canUndo: boolean
  onUndo: () => void
}): React.JSX.Element {
  const strip = useRef<HTMLDivElement>(null)
  const [unit, setUnit] = useState<SnapUnit>('beat')
  const [sel, setSel] = useState<number | null>(null)
  const [drag, setDrag] = useState<{ index: number; sample: number } | null>(null)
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
  const selected = sel !== null && sel < music.beats.length ? sel : null

  return (
    <div className="beat-overlay" data-testid={`beat-overlay-${id}`}>
      <div className="arr-toolbar">
        <Select label="Snap" value={unit} options={SNAP_OPTIONS} testId={`beat-snap-${id}`} onChange={setUnit} />
        <Select label="Beats per bar" value={String(music.beatsPerBar)} options={BAR_OPTIONS} testId={`beat-bpb-${id}`}
          onChange={(v) => edit(editBeatsPerBar(music, Number(v)))} />
        <Button disabled={!canUndo} data-testid={`beat-undo-${id}`} onClick={onUndo}>Undo beat edit</Button>
      </div>
      <div className="arr-toolbar">
        <Button disabled={selected === null} data-testid={`beat-bar-start-${id}`} onClick={() => selected !== null && edit(editSetDownbeat(music, selected))}>Set bar start here</Button>
        <Button disabled={selected === null} data-testid={`beat-delete-${id}`} onClick={() => { if (selected !== null) { edit(editRemoveBeat(music, selected)); setSel(null) } }}>Delete beat</Button>
        {music.corrected.beats || music.corrected.downbeats
          ? <span title="Set by you" data-testid={`beat-edited-${id}`}><Badge tone="accent">corrected</Badge></span>
          : lowBarConfidence && <span title={`Bar start confidence ${Math.round(music.downbeatConfidence * 100)} %`} data-testid={`beat-uncertain-${id}`}><Badge tone="neutral">bar starts uncertain</Badge></span>}
      </div>
      <div ref={strip} className="beat-strip" role="group" aria-label="Beats, bars and onsets. Click to add a beat; drag a beat to move it." data-testid={`beat-strip-${id}`}
        onClick={(e) => { if (e.target === e.currentTarget) edit(editAddBeat(music, sampleAt(e.clientX))) }}
        onPointerMove={(e) => { if (drag) setDrag({ index: drag.index, sample: sampleAt(e.clientX) }) }}
        onPointerUp={() => { if (drag) { edit(editMoveBeat(music, drag.index, drag.sample)); setDrag(null) } }}
        onPointerLeave={() => setDrag(null)}>
        {music.onsets.map((s) => <span key={`o${s}`} className="beat-onset" style={{ left: pct(s) }} aria-hidden="true" />)}
        {shown.map((s, i) => {
          const at = drag && drag.index === i ? drag.sample : s
          return (
            <Button key={`b${i}`} kind="ghost" data-testid={`beat-${id}-${i}`} data-bar={downSet.has(s) ? 'true' : 'false'}
              className={`beat-line${downSet.has(s) ? ' is-bar' : ''}`} style={{ left: pct(at) }}
              selected={selected === i} aria-label={`${downSet.has(s) ? 'Bar start' : 'Beat'} at ${(s / music.sampleRate).toFixed(2)} seconds`}
              onClick={(e) => { e.stopPropagation(); setSel(selected === i ? null : i) }}
              onPointerDown={(e) => { e.stopPropagation(); setSel(i); setDrag({ index: i, sample: s }) }}
              onKeyDown={(e) => {
                if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); edit(editRemoveBeat(music, i)); setSel(null) }
                else if (e.key === 'Enter') { e.preventDefault(); edit(editSetDownbeat(music, i)) }
              }} />
          )
        })}
      </div>
      {music.beats.length > BEATS_SHOWN && <span className="muted small">+{music.beats.length - BEATS_SHOWN} more beats not drawn</span>}
      {music.beats.length === 0 && <span className="muted small" data-testid={`beat-none-${id}`}>No beats yet: click the strip to add one.</span>}
    </div>
  )
}
