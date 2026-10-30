import { memo, useEffect, useMemo, useRef, useState } from 'react'
import { formatTime, type Clip, type Lane, type Timeline } from '../../../shared/timeline'
import type { AudioTrack } from '../../../shared/types'

interface Props {
  timeline: Timeline
  audio: AudioTrack[]
  /** Scene overview row (Advanced Mode). */
  scenes?: { id: string; label: string; start: number; duration: number; layout: string }[]
  selectedScenes?: string[]
  onSelectScenes?: (ids: string[]) => void
  /** Offered for automatic layouts: new layouts for the selected scenes only. */
  onRegenerateScenes?: (ids: string[]) => void
}

const KIND_COLOR: Record<string, string> = { image: '--photo', gif: '--gif', video: '--video' }

/** Visible part of a clip on a lane (lanes running ahead are shifted by their offset). */
interface Span {
  from: number
  to: number
  holdFrom: number
  clip: Clip
}

function laneSpans(clips: Clip[], offset: number, end: number): Span[] {
  const out: Span[] = []
  for (const c of clips) {
    const from = Math.max(c.start - offset, 0)
    const to = Math.min(c.start + c.duration - offset, end)
    if (to <= from) continue
    out.push({ from, to, holdFrom: Math.max(c.start + c.duration - c.hold - offset, from), clip: c })
  }
  return out
}

/**
 * One canvas per lane: thousands of clips draw in a few milliseconds and cost no DOM nodes.
 * Clips narrower than a pixel merge visually; hovering shows the clip under the pointer.
 */
const LaneCanvas = memo(function LaneCanvas({ spans, span, mirror }: { spans: Span[]; span: number; mirror: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [width, setWidth] = useState(0)
  const [tip, setTip] = useState('')

  useEffect(() => {
    const el = ref.current!
    const ro = new ResizeObserver(() => setWidth(el.clientWidth))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    const el = ref.current
    if (!el || !width) return
    const dpr = window.devicePixelRatio || 1
    const h = el.clientHeight
    el.width = Math.round(width * dpr)
    el.height = Math.round(h * dpr)
    const ctx = el.getContext('2d')!
    ctx.scale(dpr, dpr)
    ctx.clearRect(0, 0, width, h)
    const css = getComputedStyle(el)
    const colors: Record<string, string> = {}
    for (const [k, v] of Object.entries(KIND_COLOR)) colors[k] = css.getPropertyValue(v).trim() || '#888'
    const scale = width / span
    const gap = spans.length * 2 < width ? 1 : 0
    for (const s of spans) {
      const x = s.from * scale
      const w = Math.max(1, (s.to - s.from) * scale - gap)
      ctx.globalAlpha = mirror ? 0.6 : 1
      ctx.fillStyle = s.clip.item ? colors[s.clip.item.kind] : '#000'
      ctx.fillRect(x, 2, w, h - 4)
      if (s.clip.hold > 0 && s.holdFrom < s.to) {
        ctx.fillStyle = 'rgba(0,0,0,0.35)'
        ctx.fillRect(s.holdFrom * scale, 2, Math.max(1, (s.to - s.holdFrom) * scale - gap), h - 4)
      }
    }
    ctx.globalAlpha = 1
  }, [spans, span, width, mirror])

  const onMove = (e: React.MouseEvent<HTMLCanvasElement>): void => {
    const rect = e.currentTarget.getBoundingClientRect()
    const t = ((e.clientX - rect.left) / rect.width) * span
    let lo = 0
    let hi = spans.length - 1
    while (lo <= hi) {
      const mid = (lo + hi) >> 1
      if (spans[mid].to <= t) lo = mid + 1
      else if (spans[mid].from > t) hi = mid - 1
      else {
        const s = spans[mid]
        const c = s.clip
        setTip(
          `${c.item?.name ?? 'black'}\n${formatTime(s.from)} · ${(s.to - s.from).toFixed(1)}s${c.hold ? ` (frozen ${c.hold.toFixed(1)}s)` : ''} · ${c.filter}`
        )
        return
      }
    }
    setTip('')
  }

  return <canvas ref={ref} className="lane-canvas" title={tip} onMouseMove={onMove} />
})

export function TimelineView({ timeline, audio, scenes, selectedScenes = [], onSelectScenes, onRegenerateScenes }: Props): React.JSX.Element {
  const span = Math.max(timeline.videoDuration, timeline.audioDuration, 1)
  const pct = (s: number): string => `${(s / span) * 100}%`
  const tickStep = [5, 10, 15, 30, 60, 120, 300, 600, 1200, 3600].find((s) => span / s <= 12) ?? 7200
  const ticks = Array.from({ length: Math.floor(span / tickStep) + 1 }, (_, i) => i * tickStep)
  const end = timeline.videoDuration
  const laneSpanList = useMemo(() => {
    const byPanel = new Map(timeline.lanes.map((l) => [l.panel, l]))
    return timeline.lanes.map((lane: Lane) => {
      const source = lane.mirrorOf !== null ? byPanel.get(lane.mirrorOf)! : lane
      return laneSpans(source.clips, lane.offset, timeline.videoDuration)
    })
  }, [timeline])

  let audioStart = 0
  return (
    <footer className="timeline">
      {scenes && (
        <div className="lane scene-strip">
          <div className="lane-label">
            Scenes
            {onRegenerateScenes && selectedScenes.length > 0 && (
              <button
                className="link"
                title={`Pick a new layout for the ${selectedScenes.length === 1 ? 'selected scene' : `${selectedScenes.length} selected scenes`}, keeping their media and timing`}
                onClick={() => onRegenerateScenes(selectedScenes)}
              >
                New layout
              </button>
            )}
          </div>
          <div className="lane-track">
            {scenes.map((s) => {
              const on = selectedScenes.includes(s.id)
              return (
                <button
                  key={s.id}
                  className={`clip scene ${on ? 'selected' : ''}`}
                  style={{ left: pct(s.start), width: pct(s.duration) }}
                  title={`${s.label} · ${s.layout} · ${formatTime(s.duration)}${onSelectScenes ? '\nClick to select; Ctrl or Shift adds to the selection' : ''}`}
                  aria-pressed={on}
                  onClick={(e) => {
                    if (!onSelectScenes) return
                    const add = e.ctrlKey || e.metaKey || e.shiftKey
                    onSelectScenes(add ? (on ? selectedScenes.filter((x) => x !== s.id) : [...selectedScenes, s.id]) : on && selectedScenes.length === 1 ? [] : [s.id])
                  }}
                >
                  <span>
                    {s.label} · {s.layout}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      )}
      <div className="ruler">
        {ticks.map((t) => (
          <span key={t} style={{ left: pct(t) }}>
            {formatTime(t)}
          </span>
        ))}
      </div>
      <div className="lanes">
        {timeline.lanes.map((lane, i) => (
          <div className="lane" key={lane.panel}>
            <div className="lane-label" title={lane.offset ? `Runs ${lane.offset.toFixed(1)}s ahead` : undefined}>
              P{lane.panel + 1}
              {lane.mirrorOf !== null && <span className="muted"> ={lane.mirrorOf + 1}</span>}
              {lane.flip !== 'none' && <span className="muted"> ⇋</span>}
            </div>
            <div className="lane-track">
              <LaneCanvas spans={laneSpanList[i]} span={span} mirror={lane.mirrorOf !== null} />
            </div>
          </div>
        ))}
      </div>
      <div className="lane">
        <div className="lane-label">Music</div>
        <div className="lane-track">
          {audio.length <= 200
            ? audio.map((t) => {
                const left = audioStart
                audioStart += t.duration
                return (
                  <div key={t.id} className="clip audio" style={{ left: pct(left), width: pct(t.duration) }} title={t.name}>
                    <span>{t.name}</span>
                  </div>
                )
              })
            : (
              <div className="clip audio" style={{ left: 0, width: pct(timeline.audioDuration) }}>
                <span>{audio.length.toLocaleString()} songs</span>
              </div>
            )}
          {end > 0 && timeline.audioDuration > end && <div className="cut" style={{ left: pct(end) }} title="Video ends here" />}
        </div>
      </div>
    </footer>
  )
}
