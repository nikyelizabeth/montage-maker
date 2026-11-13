import { useMemo, useState } from 'react'
import { Button } from '../../ui/Button'
import type { MidiClip } from '../../../../shared/music/midi'
import { mpeActive, mpeConfigFromEvents, mpeExpressionLanes, mpeLaneY, type MpeLaneKind } from '../../../../shared/music/mpe'

const LANE_H = 64, KEY_W = 44
const KINDS: { kind: MpeLaneKind; label: string }[] = [{ kind: 'pitchBend', label: 'Bend' }, { kind: 'pressure', label: 'Pressure' }, { kind: 'slide', label: 'Slide' }]

/** Per-note MPE expression lanes under the piano roll. Shown only when the clip carries an MPE zone configuration, so
 * non-MPE clips look and behave exactly as before. Display only: values are edited as saved controller events in the
 * controller list (same guarded writer), nothing is invented or changed here. */
export function MpeExpressionLanes({ clip, scrollX, ticksPerPixel, width, selected }: { clip: MidiClip; scrollX: number; ticksPerPixel: number; width: number; selected: ReadonlySet<string> }): React.JSX.Element | null {
  const [kind, setKind] = useState<MpeLaneKind>('pitchBend')
  const cfg = useMemo(() => mpeConfigFromEvents(clip.events), [clip.events])
  const lanes = useMemo(() => mpeExpressionLanes(clip, cfg), [clip, cfg])
  if (!mpeActive(cfg)) return null
  const noteById = new Map(clip.notes.map(n => [n.id, n]))
  const drawn = lanes.slice(-256)
  return <div className="piano-mpe" data-testid="piano-mpe" role="group" aria-label="MPE expression lanes, one line per note. Read only; edit the saved events in the controller list below.">
    <div className="arr-toolbar">
      {KINDS.map(k => <Button key={k.kind} kind={kind === k.kind ? 'primary' : 'secondary'} aria-pressed={kind === k.kind} data-testid={`mpe-lane-${k.kind}`} onClick={() => setKind(k.kind)}>{k.label}</Button>)}
      <span className="muted small">{lanes.length} MPE {lanes.length === 1 ? 'note' : 'notes'}</span>
    </div>
    <svg className="piano-mpe-lane" data-testid="piano-mpe-lane" role="img" aria-label={`MPE ${kind} lane for ${lanes.length} notes`} viewBox={`0 0 ${Math.max(1, width + KEY_W)} ${LANE_H}`} preserveAspectRatio="none" height={LANE_H}>
      {kind === 'pitchBend' && <line className="piano-mpe-zero" x1={0} x2={width + KEY_W} y1={LANE_H / 2} y2={LANE_H / 2} />}
      {drawn.map(e => {
        const note = noteById.get(e.noteId), pts = e[kind]
        if (!note || pts.length === 0) return null
        const x = (tick: number): number => (note.tick + tick) / ticksPerPixel - scrollX + KEY_W
        const last = pts[pts.length - 1]
        const path = [...pts.map(p => `${x(p.tick)},${mpeLaneY(kind, p.value, LANE_H)}`), `${x(note.duration)},${mpeLaneY(kind, last.value, LANE_H)}`].join(' ')
        return <polyline key={e.noteId} data-note-id={e.noteId} className={`piano-mpe-line${selected.has(e.noteId) ? ' selected' : ''}`} points={path} fill="none" />
      })}
    </svg>
  </div>
}
