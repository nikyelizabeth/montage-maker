import { useEffect, useRef, useState } from 'react'
import { WINDOW_SECONDS } from '../../../../shared/audioPlayback'
import type { MusicClip, MusicSection } from '../../../../shared/music/model'
import { clipVisible, waveformColumns } from '../../../../shared/music/waveform'
import { importAudioRefs, libraryAudioRefs } from '../../store/musicImport'
import { droppedItems, endDrag } from '../../store/dragPayload'
import { LevelMeter } from './Strip'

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

function ClipWave({ clip, source, sampleRate }: { clip: MusicClip; source: { ref: string; channels: number; id: string } | undefined; sampleRate: number }): React.JSX.Element {
  const box = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [peaks, setPeaks] = useState<Peaks | null>(null)
  const [width, setWidth] = useState(0)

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
    const measure = (): void => setWidth(Math.round(el.clientWidth))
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
    ctx.fillStyle = '#9ad'
    const cols = waveformColumns(peaks.data, peaks.blockFrames, clip.sourceStart, clip.length, width)
    const mid = h / 2
    cols.forEach((col, x) => {
      const top = mid - col.max * mid
      const bottom = mid - col.min * mid
      ctx.fillRect(x, top, 1, Math.max(1, bottom - top))
    })
  }, [peaks, width, clip.sourceStart, clip.length])

  return (
    <div ref={box} className="music-clip-wave" data-testid="clip-wave" data-state={!source ? 'missing' : peaks ? 'ready' : 'loading'}>
      <canvas ref={canvas} width={Math.max(1, width)} height={48} />
    </div>
  )
}

export function ArrangementLanes({ section }: { section: MusicSection }): React.JSX.Element {
  const [over, setOver] = useState(false)
  const [note, setNote] = useState('')
  const windowSamples = WINDOW_SECONDS * section.sampleRate
  const sources = new Map((section.sources ?? []).map((s) => [s.id, s]))

  const onDrop = (e: React.DragEvent): void => {
    setOver(false)
    const pl = droppedItems(e.dataTransfer)
    const refs = pl?.kind === 'assets' ? libraryAudioRefs(pl.ids) : Array.from(e.dataTransfer.files).map((f) => window.api.pathForFile(f)).filter(Boolean)
    if (!pl && !e.dataTransfer.files.length) return
    e.preventDefault()
    endDrag()
    void importAudioRefs(refs).then(setNote)
  }

  return (
    <div
      className={`music-lanes${over ? ' dropping' : ''}`}
      data-testid="music-lanes"
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('Files') || e.dataTransfer.types.includes('application/x-mm-assets')) {
          e.preventDefault()
          setOver(true)
        }
      }}
      onDragLeave={() => setOver(false)}
      onDrop={onDrop}
    >
      {section.tracks.map((t) => (
        <div key={t.id} className="music-lane" data-testid="music-lane">
          <span className="music-lane-name">{t.name}</span>
          <div className="music-lane-clips">
            {(t.clips ?? []).filter((c) => clipVisible(c.start, c.length, windowSamples)).map((c) => {
              const src = c.media.kind === 'music' ? sources.get(c.media.id) : undefined
              return (
                <div key={c.id} className="music-clip" data-testid="music-clip" style={{ left: `${(c.start / windowSamples) * 100}%`, width: `${Math.min(100, (c.length / windowSamples) * 100)}%` }} title={src?.name ?? 'Missing audio'}>
                  <ClipWave clip={c} source={src ? { ref: src.ref, channels: src.channels, id: src.id } : undefined} sampleRate={section.sampleRate} />
                </div>
              )
            })}
          </div>
        </div>
      ))}
      {note && (
        <div className="music-lanes-note" role="status" data-testid="music-lanes-note">
          {note}
        </div>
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
