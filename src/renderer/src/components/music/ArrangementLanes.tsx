import { useEffect, useRef, useState } from 'react'
import type { MusicClip, MusicSection } from '../../../../shared/music/model'
import { autoCrossfades, FADE_CURVES, takeLaneRows, type FadeCurve } from '../../../../shared/music/comping'
import { musicCommand, pickTakeCommand } from '../../store/musicEdits'
import { waveformColumns } from '../../../../shared/music/waveform'
import { readEnvelope } from '../../../../shared/music/clipEnvelope'
import { envelopeLine, pointToPixel } from './envelopeView'
import { LevelMeter } from './Strip'
import { Button } from '../../ui/Button'
import { Select, TextField } from '../../ui/Fields'

/**
 * Track lanes of the Music Studio with a waveform on every audio clip (DAW-B7d3d). The lanes show the same WINDOW_SECONDS from 0
 * as the transport ruler, so a clip sits under the ruler position it plays at. Only clips inside that window are drawn (SH3);
 * each waveform comes from the peak cache in main (`audio:playback:peaks`), once per source. Audio can be dropped on the lanes
 * from the Library or from the operating system.
 */
type Peaks = { blockFrames: number; data: Int16Array }
const peakCache = new Map<string, Promise<Peaks | null>>()

function peaksOf(ref: string, mediaId: string, channels: number, sampleRate: number): Promise<Peaks | null> {
  const key = `${sampleRate}|${mediaId}|${ref}`
  let p = peakCache.get(key)
  if (!p) {
    p = (window.api.audio.playback.peaks(ref, mediaId, Math.min(8, Math.max(1, channels)), sampleRate) as Promise<{ ok?: boolean; blockFrames?: number; data?: unknown } | undefined>).then(
      (r) => (r && r.ok !== false && typeof r.blockFrames === 'number' && r.data ? { blockFrames: r.blockFrames, data: r.data instanceof Int16Array ? r.data : new Int16Array(r.data as ArrayLike<number>) } : null),
      () => null
    )
    peakCache.set(key, p)
  }
  return p
}

export function ClipWave({ clip, source, sampleRate }: { clip: MusicClip; source: { ref: string; channels: number; id: string } | undefined; sampleRate: number }): React.JSX.Element {
  const box = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [peaks, setPeaks] = useState<Peaks | null>(null)
  const [width, setWidth] = useState(0)
  const [height, setHeight] = useState(48)

  const env = readEnvelope(clip.gainEnv, clip.length)

  useEffect(() => {
    let alive = true
    setPeaks(null)
    if (source) void peaksOf(source.ref, source.id, source.channels, sampleRate).then((p) => alive && setPeaks(p))
    return () => {
      alive = false
    }
  }, [source?.ref, source?.id, source?.channels, sampleRate])

  useEffect(() => {
    const el = box.current
    if (!el) return
    // the waveform follows the lane height (DAW-UI-polish cp1): redraw at the clip's real pixel height
    const measure = (): void => {
      setWidth(Math.round(el.clientWidth))
      if (el.clientHeight >= 8) setHeight(Math.round(el.clientHeight))
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    const c = canvas.current
    if (!c || !peaks || width < 1) return
    const h = c.height
    const ctx = c.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, c.width, h)
    ctx.fillStyle = '#9ad' // design-check-allow: waveform ink drawn on canvas
    const cols = waveformColumns(peaks.data, peaks.blockFrames, clip.sourceStart, clip.length, width)
    const mid = h / 2
    cols.forEach((col, x) => {
      const top = mid - col.max * mid
      const bottom = mid - col.min * mid
      ctx.fillRect(x, top, 1, Math.max(1, bottom - top))
    })
  }, [peaks, width, height, clip.sourceStart, clip.length])

  return (
    <div ref={box} className="music-clip-wave" data-testid="clip-wave" data-state={!source ? 'missing' : peaks ? 'ready' : 'loading'}>
      <canvas ref={canvas} width={Math.max(1, width)} height={height} data-height={height} />
      {env && width > 0 && (
        <svg className="clip-env" data-testid="clip-envelope" data-points={env.length} width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
          <polyline className="clip-env-line" points={envelopeLine(env, clip.length, { width, height }).map((q) => `${q.x.toFixed(1)},${q.y.toFixed(1)}`).join(' ')} />
          {env.map((p, i) => {
            const q = pointToPixel(p, clip.length, { width, height })
            return <circle key={i} className="clip-env-point" cx={q.x} cy={q.y} r={3} />
          })}
        </svg>
      )}
    </div>
  )
}

/**
 * Take lanes and comp editing for recorded takes (DAW-CARRY-3c). Each track with take lanes lists its takes; "Use" picks
 * a take for its whole range as one undoable "Set comp" step. A track with a comp plays it (3436e: compToClips in
 * sectionToGraph, so Play and the mix export both use it); the panel says that the track's own clips are then not played.
 */
export function TakeLanesPanel({ section }: { section: MusicSection }): React.JSX.Element | null {
  const [msg, setMsg] = useState('')
  const trackIds = [...new Set((section.takeLanes ?? []).map((l) => l.trackId))]
  if (trackIds.length === 0) return null
  const sr = section.sampleRate
  return (
    <div className="take-lanes" data-testid="take-lanes">
      {trackIds.map((trackId) => {
        const track = section.tracks.find((t) => t.id === trackId)
        const comp = (section.comps ?? []).find((c) => c.trackId === trackId)
        const rows = takeLaneRows(section, trackId)
        const fades = comp ? autoCrossfades(comp.regions, comp.fadeLength, comp.fadeCurve) : []
        const pick = (takeId: string, start: number, end: number): void => setMsg(pickTakeCommand(trackId, takeId, start, end) ?? '')
        return (
          <section key={trackId} className="take-track" data-testid={`take-track-${trackId}`}>
            <h4>{track?.name ?? trackId} takes</h4>
            {rows.map((row) => (
              <ul key={row.laneId} className="take-lane" data-testid={`take-lane-${row.laneId}`}>
                {row.takes.map((t, i) => {
                  const used = row.regions.some((r) => r.takeId === t.id)
                  return (
                    <li key={t.id} data-testid={`take-${t.id}`} data-used={used ? '1' : '0'}>
                      Take {i + 1} · {(t.start / sr).toFixed(2)} s, {(t.length / sr).toFixed(2)} s long{' '}
                      <Button onClick={() => pick(t.id, t.start, t.start + t.length)} aria-label={`Use take ${i + 1} in the comp`}>
                        Use
                      </Button>
                    </li>
                  )
                })}
              </ul>
            ))}
            <Button
              disabled={!comp}
              data-testid={`comp-clear-${trackId}`}
              onClick={() => setMsg(musicCommand({ op: 'clearComp', trackId }) ?? '')}
              aria-label="Clear the comp so the track plays its own clips again"
            >
              Clear comp
            </Button>
            <TextField
              label="Crossfade (samples)"
              type="number"
              min={0}
              step={1}
              value={String(comp?.fadeLength ?? 0)}
              disabled={!comp}
              data-testid={`comp-fade-${trackId}`}
              onChange={(v) => {
                const first = comp?.regions[0]
                if (comp && first) setMsg(pickTakeCommand(trackId, first.takeId, first.start, first.end, { length: Number(v), curve: comp.fadeCurve }) ?? '')
              }}
            />
            <Select<FadeCurve>
              label="Curve"
              value={comp?.fadeCurve ?? 'linear'}
              disabled={!comp}
              options={FADE_CURVES.map((c) => ({ value: c, label: c === 'equalPower' ? 'Equal power' : 'Linear' }))}
              onChange={(c) => {
                const first = comp?.regions[0]
                if (comp && first) setMsg(pickTakeCommand(trackId, first.takeId, first.start, first.end, { length: comp.fadeLength, curve: c }) ?? '')
              }}
            />
            {comp && (
              <p className="muted small" data-testid={`comp-summary-${trackId}`}>
                {comp.regions.length} comp region(s), {fades.length} crossfade(s)
              </p>
            )}
            {comp && <p className="muted small" data-testid="comp-playback-note">This track plays its comp; the clips on the track are not played while a comp is set.</p>}
          </section>
        )
      })}
      {msg && (
        <p className="warn" role="alert" data-testid="comp-error">
          {msg}
        </p>
      )}
    </div>
  )
}

const toDb = (peak: number): number => (peak > 0.00001 ? 20 * Math.log10(peak) : -Infinity)

/** Output level while the engine plays (the same `audio:meters` the device setup shows). */
export function OutputMeter(): React.JSX.Element {
  const [peak, setPeak] = useState(0)
  useEffect(
    () =>
      window.api.audio.onMeters((m) => {
        setPeak(Number((m as { outputPeak?: number }).outputPeak) || 0)
      }),
    []
  )
  return (
    <label className="mu-audio-meter" data-testid="output-meter" data-peak={peak.toFixed(4)}>
      Output <LevelMeter kind="peak" db={toDb(peak)} label="Output" />
    </label>
  )
}
