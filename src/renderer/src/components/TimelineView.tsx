import { formatTime, type Timeline } from '../../../shared/timeline'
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
      <div className="lane">
        <div className="lane-label">Video</div>
        <div className="lane-track">
          {timeline.frames.map((f) => (
            <div
              key={f.index}
              className={`clip ${f.items[0]?.kind} filter-${f.filter}`}
              style={{ left: pct(f.start), width: pct(f.duration) }}
              title={`${f.items.map((i) => i.name).join(', ')}\n${formatTime(f.start)} · ${f.duration.toFixed(1)}s · ${f.filter}`}
            />
          ))}
        </div>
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
          {timeline.videoDuration > 0 && timeline.audioDuration > timeline.videoDuration && (
            <div className="cut" style={{ left: pct(timeline.videoDuration) }} title="Video ends here" />
          )}
        </div>
      </div>
    </footer>
  )
}
