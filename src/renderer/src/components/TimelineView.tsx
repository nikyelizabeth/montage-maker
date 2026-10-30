import { formatTime, type Lane, type Timeline } from '../../../shared/timeline'
import type { AudioTrack } from '../../../shared/types'

interface Props {
  timeline: Timeline
  audio: AudioTrack[]
}

export function TimelineView({ timeline, audio }: Props): React.JSX.Element {
  const span = Math.max(timeline.videoDuration, timeline.audioDuration, 1)
  const pct = (s: number): string => `${(s / span) * 100}%`
  const tickStep = [5, 10, 15, 30, 60, 120, 300, 600].find((s) => span / s <= 12) ?? 1200
  const ticks = Array.from({ length: Math.floor(span / tickStep) + 1 }, (_, i) => i * tickStep)
  const end = timeline.videoDuration
  const byPanel = new Map(timeline.lanes.map((l) => [l.panel, l]))

  const laneClips = (lane: Lane): React.JSX.Element[] => {
    const source = lane.mirrorOf !== null ? byPanel.get(lane.mirrorOf)! : lane
    return source.clips.flatMap((c, i) => {
      const from = Math.max(c.start - lane.offset, 0)
      const to = Math.min(c.start + c.duration - lane.offset, end)
      if (to <= from) return []
      const holdFrom = Math.max(c.start + c.duration - c.hold - lane.offset, from)
      return [
        <div
          key={i}
          className={`clip ${c.item ? c.item.kind : 'black'} filter-${c.filter}`}
          style={{ left: pct(from), width: pct(to - from) }}
          title={`${c.item?.name ?? 'black'}\n${formatTime(from)} · ${(to - from).toFixed(1)}s${c.hold ? ` (frozen ${c.hold.toFixed(1)}s)` : ''} · ${c.filter}`}
        >
          {c.hold > 0 && holdFrom < to && (
            <div className="hold" style={{ left: `${((holdFrom - from) / (to - from)) * 100}%` }} />
          )}
        </div>
      ]
    })
  }

  let audioStart = 0
  return (
    <footer className="timeline">
      <div className="ruler">
        {ticks.map((t) => (
          <span key={t} style={{ left: pct(t) }}>
            {formatTime(t)}
          </span>
        ))}
      </div>
      <div className="lanes">
        {timeline.lanes.map((lane) => (
          <div className="lane" key={lane.panel}>
            <div className="lane-label" title={lane.offset ? `Runs ${lane.offset.toFixed(1)}s ahead` : undefined}>
              P{lane.panel + 1}
              {lane.mirrorOf !== null && <span className="muted"> ={lane.mirrorOf + 1}</span>}
              {lane.flip !== 'none' && <span className="muted"> ⇋</span>}
            </div>
            <div className={`lane-track ${lane.mirrorOf !== null ? 'mirror' : ''}`}>{laneClips(lane)}</div>
          </div>
        ))}
      </div>
      <div className="lane">
        <div className="lane-label">Music</div>
        <div className="lane-track">
          {audio.map((t) => {
            const left = audioStart
            audioStart += t.duration
            return (
              <div key={t.id} className="clip audio" style={{ left: pct(left), width: pct(t.duration) }} title={t.name}>
                <span>{t.name}</span>
              </div>
            )
          })}
          {end > 0 && timeline.audioDuration > end && (
            <div className="cut" style={{ left: pct(end) }} title="Video ends here" />
          )}
        </div>
      </div>
    </footer>
  )
}
