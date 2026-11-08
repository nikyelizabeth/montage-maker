import { useEffect, useRef, useState } from 'react'
import type { MusicInstrument, MusicSource } from '../../../../shared/music/model'
import { setZoneSlices, sliceZoneEqual, sliceZoneOnset, type EditResult } from '../../../../shared/music/samplerEdit'
import { MAX_SLICES, sliceAuditionWindow, sliceRanges } from '../../../../shared/music/sampleSlices'
import { waveformColumns } from '../../../../shared/music/waveform'
import { mediaUrl } from '../../util'
import { Button } from '../../ui/Button'

/**
 * DAW-D13b2 cp1: slice markers of one sampler zone. The waveform is the whole sample; markers are sample positions at the file's own
 * rate (stored with `setZoneSlices`). Equal-count slicing and the onset control call the shared commands; a marker drag or a nudge is
 * one undoable `setInstrument` (the parent commits the result). Onset slicing is disabled with the shared reason when there is no
 * analysis. The waveform comes from the same peaks path as the arrangement clips (`audio:playback:peaks`): protected samples decrypt in
 * memory and their peaks stay in the encrypted waves cache, so nothing is written as plaintext.
 */

type Peaks = { blockFrames: number; data: Int16Array; totalFrames: number }
type WaveState = 'loading' | 'ready' | 'unavailable'
const peakCache = new Map<string, Promise<Peaks | null>>()

function peaksOf(source: MusicSource, sampleRate: number): Promise<Peaks | null> {
  const key = `${sampleRate}|${source.id}|${source.ref}`
  let p = peakCache.get(key)
  if (!p) {
    const channels = Math.min(8, Math.max(1, source.channels))
    p = (window.api.audio.playback.peaks(source.ref, source.id, channels, sampleRate) as Promise<{ ok?: boolean; blockFrames?: number; totalFrames?: number; data?: unknown } | undefined>).then(
      (r) => (r && r.ok !== false && typeof r.blockFrames === 'number' && typeof r.totalFrames === 'number' && r.data
        ? { blockFrames: r.blockFrames, totalFrames: r.totalFrames, data: r.data instanceof Int16Array ? r.data : new Int16Array(r.data as ArrayLike<number>) }
        : null),
      () => null
    )
    peakCache.set(key, p)
  }
  return p
}

export interface SliceEditorProps {
  inst: MusicInstrument
  index: number
  source: MusicSource | undefined
  /** The zone's current markers (sanitised, sorted, sample positions). */
  points: number[]
  /** The section sample rate (the peaks are made at this rate). */
  sampleRate: number
  commit: (r: EditResult) => void
}

export function SampleSlices({ inst, index, source, points, sampleRate, commit }: SliceEditorProps): React.JSX.Element {
  const box = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [wave, setWave] = useState<WaveState>('loading')
  const [peaks, setPeaks] = useState<Peaks | null>(null)
  const [width, setWidth] = useState(0)
  const [count, setCount] = useState(4)
  const [drag, setDrag] = useState<number[] | null>(null)
  const dragRef = useRef<{ at: number; points: number[] } | null>(null)
  // DAW-D13b3: slice audition on a plain <audio> element (the route the sample browser uses): no project edit, no transport, no new engine.
  const audio = useRef<HTMLAudioElement>(null)
  const stopAt = useRef(0)
  const [auditioning, setAuditioning] = useState<number | null>(null)
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => { window.clearTimeout(timer.current); const a = audio.current; if (a) { a.pause(); a.removeAttribute('src'); a.load() } }, [])
  const stopAudition = (): void => { window.clearTimeout(timer.current); const a = audio.current; if (a) a.pause(); setAuditioning(null) }
  const auditionSlice = (i: number, startSec: number, endSec: number): void => {
    const a = audio.current
    if (!a) return
    if (auditioning === i) { stopAudition(); return }
    stopAt.current = endSec
    window.clearTimeout(timer.current)
    // The timer ends the slice on time (timeupdate alone is about 4 Hz); timeupdate stays as the fallback.
    const go = (): void => { a.currentTime = startSec; void a.play().then(() => { setAuditioning(i); timer.current = window.setTimeout(stopAudition, Math.max(0, (endSec - startSec) * 1000)) }, () => setAuditioning(null)) }
    if (a.readyState >= 1) go()
    else { a.addEventListener('loadedmetadata', go, { once: true }); a.load() }
  }

  const total = source ? Math.floor(source.duration * source.sampleRate) : 0
  const shown = drag ?? points
  const onsetResult = source ? sliceZoneOnset(inst, index, undefined, total, source.sampleRate) : null

  useEffect(() => {
    let alive = true
    setPeaks(null)
    setWave(source ? 'loading' : 'unavailable')
    if (source) {
      void peaksOf(source, sampleRate).then((p) => {
        if (!alive) return
        setPeaks(p)
        setWave(p ? 'ready' : 'unavailable')
      })
    }
    return () => { alive = false }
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
    const ctx = c.getContext('2d')
    if (!ctx) return
    const h = c.height
    ctx.clearRect(0, 0, c.width, h)
    ctx.fillStyle = '#9ad' // design-check-allow: waveform ink drawn on canvas
    const cols = waveformColumns(peaks.data, peaks.blockFrames, 0, peaks.totalFrames, width)
    const mid = h / 2
    cols.forEach((col, x) => {
      const top = mid - col.max * mid
      const bottom = mid - col.min * mid
      ctx.fillRect(x, top, 1, Math.max(1, bottom - top))
    })
  }, [peaks, width])

  if (!source) return <p className="muted" data-testid={`slice-missing-${index}`}>This sample is not in the project, so it has no slices. Relink it first.</p>
  if (total < 2) return <p className="muted" data-testid={`slice-missing-${index}`}>This sample has no length to slice.</p>

  const sampleAt = (clientX: number): number => {
    const r = box.current?.getBoundingClientRect()
    if (!r || r.width <= 0) return 0
    return Math.round(Math.min(1, Math.max(0, (clientX - r.left) / r.width)) * total)
  }
  /** Keeps a marker strictly between its neighbours (and inside the sample), so the order and uniqueness never change. */
  const clampAt = (i: number, p: number, list: readonly number[]): number => {
    const lo = i > 0 ? list[i - 1]! + 1 : 1
    const hi = i < list.length - 1 ? list[i + 1]! - 1 : total - 1
    return Math.min(hi, Math.max(lo, p))
  }
  const endDrag = (): void => {
    const d = dragRef.current
    dragRef.current = null
    setDrag(null)
    if (!d) return
    if (d.points.every((p, i) => p === points[i])) return
    commit(setZoneSlices(inst, index, d.points, total))
  }
  const nudge = (i: number, delta: number): void => {
    const p = clampAt(i, points[i]! + delta, points)
    if (p === points[i]) return
    commit(setZoneSlices(inst, index, points.map((v, k) => (k === i ? p : v)), total))
  }
  const sliceCount = Math.min(MAX_SLICES, Math.max(2, Math.round(count) || 2))

  return <div className="sample-slices" data-testid={`slice-editor-${index}`}>
    <div ref={box} className="music-clip-wave slice-wave" data-testid={`slice-wave-${index}`} data-state={wave} style={{ position: 'relative', height: 64 }}>
      <canvas ref={canvas} width={Math.max(1, width)} height={64} />
      {wave === 'loading' && <span className="muted">Loading waveform…</span>}
      {wave === 'unavailable' && <span className="muted" data-testid={`slice-wave-unavailable-${index}`}>Waveform unavailable for this sample. Slicing by count still works.</span>}
      {shown.map((p, i) => (
        <div key={i} role="slider" tabIndex={0} aria-label={`Slice marker ${i + 1} of ${shown.length}`} aria-valuemin={1} aria-valuemax={total - 1} aria-valuenow={p}
          data-testid={`slice-marker-${index}-${i}`}
          onPointerDown={(e) => { try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* synthetic pointer: drag still works through the element */ } const d = { at: i, points: [...points] }; dragRef.current = d; setDrag(d.points) }}
          onPointerMove={(e) => { const d = dragRef.current; if (!d || d.at !== i) return; d.points = points.map((v, k) => (k === i ? clampAt(i, sampleAt(e.clientX), points) : v)); setDrag(d.points) }}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onKeyDown={(e) => {
            const step = Math.max(1, Math.round(total / 1000))
            if (e.key === 'ArrowLeft') { e.preventDefault(); nudge(i, -step) }
            if (e.key === 'ArrowRight') { e.preventDefault(); nudge(i, step) }
          }}
          style={{ position: 'absolute', top: 0, bottom: 0, left: `${(p / total) * 100}%`, width: 6, marginLeft: -3, cursor: 'ew-resize', background: 'transparent', borderLeft: '2px solid currentColor' }} />
      ))}
    </div>
    <div className="arr-toolbar">
      <span className="muted" data-testid={`slice-summary-${index}`}>{points.length === 0 ? 'No slices' : `${points.length + 1} slices`}</span>
      <label>Slices <input type="number" min={2} max={MAX_SLICES} value={count} data-testid={`slice-count-${index}`}
        onChange={(e) => { const n = Number(e.target.value); if (Number.isFinite(n)) setCount(n) }} /></label>
      <button onClick={() => commit(sliceZoneEqual(inst, index, sliceCount, total))} data-testid={`slice-equal-${index}`}>Slice equally</button>
      <button disabled={!onsetResult || !onsetResult.ok} title={onsetResult && !onsetResult.ok ? onsetResult.error : undefined}
        onClick={() => commit(sliceZoneOnset(inst, index, undefined, total, source.sampleRate))} data-testid={`slice-onsets-${index}`}>Slice at onsets</button>
      {onsetResult && !onsetResult.ok && <span className="muted" data-testid={`slice-onsets-reason-${index}`}>{onsetResult.error}</span>}
      {sliceRanges(points, total).map((r, i) => {
        const w = sliceAuditionWindow(r, source.sampleRate)
        return <Button key={i} disabled={!w} aria-pressed={auditioning === i} data-testid={`slice-audition-${index}-${i}`}
          onClick={() => w && auditionSlice(i, w.startSec, w.endSec)}>{auditioning === i ? `Stop ${i + 1}` : `Audition ${i + 1}`}</Button>
      })}
      <audio ref={audio} src={mediaUrl(source.ref)} preload="none" hidden data-testid={`slice-audio-${index}`}
        onTimeUpdate={(e) => { if (auditioning !== null && e.currentTarget.currentTime >= stopAt.current) stopAudition() }}
        onEnded={() => setAuditioning(null)} onPause={() => setAuditioning(null)} />
      <button disabled={points.length === 0} onClick={() => commit(setZoneSlices(inst, index, [], total))} data-testid={`slice-clear-${index}`}>Clear slices</button>
    </div>
  </div>
}
