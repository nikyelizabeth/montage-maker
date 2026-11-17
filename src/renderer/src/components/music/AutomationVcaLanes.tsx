/**
 * VCA level lanes in the arrangement. A VCA is not a track, so its volume lane gets its own rows after the tracks; the lane
 * edits exactly like a track lane (same AutomationLane, one undo step per edit). Playback and export sum the lane into every
 * member's volume lane (`applyVcas`), so nothing here touches the engine.
 */
import type { MusicSection } from '../../../../shared/music/model'
import type { TempoMap } from '../../../../shared/music/timebase'
import { readVcas } from '../../../../shared/music/vca'
import { AutomationLane } from './AutomationLane'

export function AutomationVcaLanes(p: { section: MusicSection; headerW: number; height: number; sr: number; pps: number; width: number; tempo: TempoMap | null; onSeek: (sample: number) => void }): React.JSX.Element | null {
  const vcas = readVcas(p.section)
  if (vcas.length === 0) return null
  const rows = (p.section.automation ?? []).flatMap((c) => {
    const v = c.prop === 'volume' ? vcas.find((x) => x.id === c.target) : undefined
    return v ? [{ c, v }] : []
  })
  if (rows.length === 0) return null
  return (
    <>
      {rows.map(({ c, v }) => {
        const color = v.color ?? 'var(--accent)'
        return (
          <div key={c.id} className="arr-row arr-auto-row arr-vca-auto-row" data-testid="arr-vca-automation-lane" data-vca-id={v.id} data-prop={c.prop} data-applied="true" style={{ height: p.height }}>
            <div className="arr-head arr-auto-head" style={{ width: p.headerW, ['--auto-track' as string]: color }}>
              <span
                className="arr-auto-label"
                data-testid="arr-auto-point-count"
                title={`VCA ${v.name}: level automation · ${c.points.length} point${c.points.length === 1 ? '' : 's'}. Moves every member with its own fader. Double-click the lane to add a point; drag, box-select, right-click for easing, Delete removes.`}
              >
                {v.name} level
                <span className="muted small"> · {c.points.length}</span>
              </span>
            </div>
            <AutomationLane curve={c} trackName={`VCA ${v.name}`} color={color} stickyLeft={p.headerW} sr={p.sr} pps={p.pps} width={p.width} height={p.height} tempo={p.tempo} onSeek={p.onSeek} />
          </div>
        )
      })}
    </>
  )
}
