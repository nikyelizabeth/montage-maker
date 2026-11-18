import { useEffect, useRef, useState } from 'react'
import type { MusicClip, MusicSection } from '../../../../shared/music/model'
import { readMusic } from '../../../../shared/music/model'
import { autoCrossfades, FADE_CURVES, pickRangeFor, stepTake, takeLaneRows, type FadeCurve, type PickRange } from '../../../../shared/music/comping'
import { TakePickRangeSelect, useTakePickRanges } from './takePickRange'
import { musicCommand, pickTakeCommand, unpickRangeCommand } from '../../store/musicEdits'
import { getState } from '../../store/project'
import { waveformColumns } from '../../../../shared/music/waveform'
import { readEnvelope, type EnvPoint } from '../../../../shared/music/clipEnvelope'
import { envelopeLine, pointToPixel, xToSample, yToDb } from './envelopeView'
import { addPoint, createEnvelope, deletePoint, envelopeOk, movePoint } from './envelopeEdit'
import { arrangementClipsUsingMedia, arrangementRememberSourcePeaks } from './ArrangementHandlers'
import { Button } from '../../ui/Button'
import { Select, TextField } from '../../ui/Fields'

/**
 * Track lanes of the Music Studio with a waveform on every audio clip (DAW-B7d3d). The lanes show the same WINDOW_SECONDS from 0
 * as the transport ruler, so a clip sits under the ruler position it plays at. Only clips inside that window are drawn (SH3);
 * each waveform comes from the peak cache in main (`audio:playback:peaks`), once per source. When Labs snap-to-transients
 * is on, the same peaks fill the shared transient cache (no second IPC). Audio can be dropped on the lanes from the Library
 * or from the operating system.
 */
type Peaks = { blockFrames: number; data: Int16Array }
const peakCache = new Map<string, Promise<Peaks | null>>()
/** DAW-CARRY-5b: sources kept in memory (editor and Arrangement pop-out); the least recently used one is dropped beyond it. */
const PEAK_CACHE_MAX = 96

/** Also read by the Music Video energy curve (components/musicVideo/MusicVideoAssists), so one peaks fetch serves both. */
export function peaksOf(ref: string, mediaId: string, channels: number, sampleRate: number): Promise<Peaks | null> {
  const key = `${sampleRate}|${mediaId}|${ref}`
  let p = peakCache.get(key)
  if (p) {
    peakCache.delete(key)
    peakCache.set(key, p)
  } else {
    if (peakCache.size >= PEAK_CACHE_MAX) peakCache.delete(peakCache.keys().next().value!)
    p = (window.api.audio.playback.peaks(ref, mediaId, Math.min(8, Math.max(1, channels)), sampleRate) as Promise<{ ok?: boolean; blockFrames?: number; data?: unknown } | undefined>).then(
      (r) => (r && r.ok !== false && typeof r.blockFrames === 'number' && r.data ? { blockFrames: r.blockFrames, data: r.data instanceof Int16Array ? r.data : new Int16Array(r.data as ArrayLike<number>) } : null),
      () => null
    )
    peakCache.set(key, p)
  }
  return p
}

/** The root's data-theme ("light" / "dark"), re-read when the theme, skin or contrast changes so canvases redraw their ink. */
function useDocumentTheme(): string {
  const read = (): string => document.documentElement.dataset.theme ?? ''
  const [theme, setTheme] = useState(read)
  useEffect(() => {
    const mo = new MutationObserver(() => setTheme(read()))
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-skin', 'data-contrast'] })
    return () => mo.disconnect()
  }, [])
  return theme
}

export function ClipWave({
  clip,
  source,
  sampleRate,
  onEnvelope,
  snap
}: {
  clip: MusicClip
  source: { ref: string; channels: number; id: string } | undefined
  sampleRate: number
  /** MX-3b: commits one envelope gesture (null = remove). Absent = the envelope is drawn but not editable. */
  onEnvelope?: (points: EnvPoint[] | null) => void
  /** Snaps a timeline sample to the arrangement grid. */
  snap?: (timelineSample: number) => number
}): React.JSX.Element {
  const box = useRef<HTMLDivElement>(null)
  const [draft, setDraft] = useState<EnvPoint[] | null>(null)
  const [sel, setSel] = useState<number | null>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [peaks, setPeaks] = useState<Peaks | null>(null)
  const [width, setWidth] = useState(0)
  const [height, setHeight] = useState(48)
  const theme = useDocumentTheme()

  const env = readEnvelope(clip.gainEnv, clip.length)
  const shown = draft ?? env

  /** Pointer position inside the clip as (clip-relative sample snapped to the grid, dB). */
  const relPos = (e: { clientX: number; clientY: number }): { at: number; db: number } | null => {
    const el = box.current
    if (!el || width < 1) return null
    const rect = el.getBoundingClientRect()
    const raw = xToSample(e.clientX - rect.left, clip.length, width)
    const at = snap ? snap(clip.start + raw) - clip.start : raw
    return { at, db: yToDb(e.clientY - rect.top, height) }
  }

  /** Drag point `index` of `base`; the draft shows live, pointer-up commits ONE command. */
  const startDrag = (e: React.PointerEvent, base: EnvPoint[], index: number): void => {
    const target = e.currentTarget as Element
    target.setPointerCapture?.(e.pointerId)
    let latest = base
    setDraft(base)
    const move = (ev: PointerEvent): void => {
      const r = relPos(ev)
      if (!r) return
      latest = movePoint(base, index, r.at, r.db, clip.length, 0)
      setDraft(latest)
    }
    const up = (): void => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      setDraft(null)
      if (onEnvelope && envelopeOk(latest, clip.length)) onEnvelope(latest)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
  }

  useEffect(() => {
    let alive = true
    setPeaks(null)
    if (source) {
      const mediaId = source.id
      void peaksOf(source.ref, mediaId, source.channels, sampleRate).then((p) => {
        if (!alive || !p) return
        setPeaks(p)
        // Reuse this peaks fetch for Labs snap-to-transients (Handlers stay IPC-free).
        const music = readMusic(getState().project.music)
        if (music.status === 'ok') {
          arrangementRememberSourcePeaks(mediaId, p, arrangementClipsUsingMedia(music.section, mediaId))
        }
      })
    }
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
    // Lighter tint of the clip's own track colour (--clip-tint is set on the clip element); in the Light theme the clip body is light,
    // so the ink is a darker shade of the tint instead (FIX-UX-DAW-CARRY-5b-review M3: the waveform was invisible in Light).
    const tint = getComputedStyle(c).getPropertyValue('--clip-tint').trim()
    const light = theme === 'light'
    ctx.fillStyle = tint ? `color-mix(in srgb, ${tint} ${light ? '70%, black' : '38%, black'})` : light ? '#2b5f80' : '#9ad' // design-check-allow: waveform ink drawn on canvas
    const cols = waveformColumns(peaks.data, peaks.blockFrames, clip.sourceStart, clip.length, width)
    const mid = h / 2
    cols.forEach((col, x) => {
      const top = mid - col.max * mid
      const bottom = mid - col.min * mid
      ctx.fillRect(x, top, 1, Math.max(1, bottom - top))
    })
  }, [peaks, width, height, clip.sourceStart, clip.length, theme])

  return (
    <div
      ref={box}
      className="music-clip-wave"
      data-testid="clip-wave"
      onPointerDownCapture={(e) => {
        // Alt+click on a clip without an envelope makes the first two points, flat at the clicked level
        if (!onEnvelope || !e.altKey || env || e.button !== 0) return
        e.stopPropagation()
        const r = relPos(e)
        if (r) onEnvelope(createEnvelope(clip.length, r.db))
      }}
      data-state={!source ? 'missing' : peaks ? 'ready' : 'loading'}>
      <canvas ref={canvas} width={Math.max(1, width)} height={height} data-height={height} />
      {shown && width > 0 && (
        <svg
          className={`clip-env${onEnvelope ? ' editable' : ''}`}
          data-testid="clip-envelope"
          data-points={shown.length}
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          aria-hidden={onEnvelope ? undefined : 'true'}
        >
          <polyline className="clip-env-line" points={envelopeLine(shown, clip.length, { width, height }).map((q) => `${q.x.toFixed(1)},${q.y.toFixed(1)}`).join(' ')} />
          {onEnvelope && (
            <polyline
              className="clip-env-hit"
              data-testid="clip-envelope-hit"
              points={envelopeLine(shown, clip.length, { width, height }).map((q) => `${q.x.toFixed(1)},${q.y.toFixed(1)}`).join(' ')}
              onPointerDown={(e) => {
                e.stopPropagation()
                const r = relPos(e)
                const added = r && env ? addPoint(env, r.at, r.db, clip.length, 0) : null
                if (added) {
                  setSel(added.index)
                  startDrag(e, added.points, added.index)
                }
              }}
              onDoubleClick={(e) => {
                e.stopPropagation()
                onEnvelope(null)
              }}
            />
          )}
          {shown.map((p, i) => {
            const q = pointToPixel(p, clip.length, { width, height })
            return (
              <circle
                key={i}
                className={`clip-env-point${sel === i ? ' selected' : ''}`}
                data-testid="clip-envelope-point"
                cx={q.x}
                cy={q.y}
                r={4}
                tabIndex={onEnvelope ? 0 : undefined}
                onPointerDown={(e) => {
                  if (!onEnvelope || !env) return
                  e.stopPropagation()
                  setSel(i)
                  startDrag(e, env, i)
                }}
                onDoubleClick={(e) => {
                  e.stopPropagation()
                  onEnvelope?.(null)
                }}
                onKeyDown={(e) => {
                  if (onEnvelope && env && (e.key === 'Delete' || e.key === 'Backspace')) {
                    e.preventDefault()
                    e.stopPropagation()
                    setSel(null)
                    onEnvelope(deletePoint(env, i))
                  }
                }}
              />
            )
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
export function TakeLanesPanel({ section, selectedTrack }: { section: MusicSection; selectedTrack: string | null }): React.JSX.Element | null {
  const [msg, setMsg] = useState('')
  const ranges = useTakePickRanges(section)
  const [chosenRange, setChosenRange] = useState<PickRange>('take')
  const pickMode: PickRange = chosenRange !== 'take' && !ranges[chosenRange] ? 'take' : chosenRange
  // FIX-DAW-E10 M1: after a keyboard step/remove on a region row, focus goes back to the row at that index (or the one
  // before it, else Clear comp) once the comp has re-rendered, so Up/Down can be pressed again and Delete never drops to BODY.
  const panelRef = useRef<HTMLDetailsElement>(null)
  const refocus = useRef<{ trackId: string; index: number } | null>(null)
  useEffect(() => {
    const want = refocus.current
    if (!want || !panelRef.current) return
    refocus.current = null
    const q = (id: string): HTMLElement | null => panelRef.current?.querySelector<HTMLElement>(`[data-testid="${id}"]`) ?? null
    const el = q(`comp-region-${want.trackId}-${want.index}`) ?? q(`comp-region-${want.trackId}-${want.index - 1}`) ?? q(`comp-clear-${want.trackId}`)
    if (el && document.activeElement !== el) el.focus()
  })
  // POLISH-DAW-E10: show for the selected track (empty state when it has no take lanes yet).
  if (!selectedTrack) return null
  const trackIds = [...new Set((section.takeLanes ?? []).map((l) => l.trackId))].filter((id) => id === selectedTrack)
  const showEmpty = trackIds.length === 0
  const ids = showEmpty ? [selectedTrack] : trackIds
  const headTrack = section.tracks.find((t) => t.id === selectedTrack)
  const sr = section.sampleRate
  return (
    <details ref={panelRef} className="take-lanes" data-testid="take-lanes" open>
      <summary className="take-lanes-head" data-testid="take-lanes-heading">{headTrack?.name ?? selectedTrack} takes</summary>
      {ids.map((trackId) => {
        const comp = (section.comps ?? []).find((c) => c.trackId === trackId)
        const rows = takeLaneRows(section, trackId)
        const fades = comp ? autoCrossfades(comp.regions, comp.fadeLength, comp.fadeCurve) : []
        const pick = (takeId: string, start: number, end: number): void => setMsg(pickTakeCommand(trackId, takeId, start, end) ?? '')
        const hasTakes = rows.some((r) => r.takes.length > 0)
        return (
          <section key={trackId} className="take-track" data-testid={`take-track-${trackId}`}>
            {!hasTakes ? (
              <p className="take-empty" data-testid="take-lanes-empty">Record on this track to create takes.</p>
            ) : null}
            {rows.map((row) => (
              <ul key={row.laneId} className="take-lane" data-testid={`take-lane-${row.laneId}`}>
                {row.takes.map((t, i) => {
                  const used = row.regions.some((r) => r.takeId === t.id)
                  const span = pickRangeFor(t, pickMode, ranges)
                  const part = pickMode === 'take' ? '' : ` inside the ${pickMode} range`
                  return (
                    <li key={t.id} data-testid={`take-${t.id}`} data-used={used ? '1' : '0'} className={used ? 'is-used' : undefined}>
                      Take {i + 1} · {(t.start / sr).toFixed(2)} s, {(t.length / sr).toFixed(2)} s long{used ? ' · in comp' : ''}{' '}
                      <Button
                        data-testid={`take-use-${t.id}`}
                        disabled={!span}
                        title={span ? undefined : `This take is outside the ${pickMode} range`}
                        onClick={() => { if (span) pick(t.id, span.start, span.end) }}
                        aria-label={`Use take ${i + 1}${part} in the comp${used ? ' (in comp)' : ''}`}
                      >
                        Use
                      </Button>
                    </li>
                  )
                })}
              </ul>
            ))}
            {comp && comp.regions.length > 0 && (
              <ul className="take-regions" data-testid={`comp-regions-${trackId}`} aria-label="Comp regions">
                {comp.regions.map((r, ri) => {
                  const lane = (section.takeLanes ?? []).find((l) => l.trackId === trackId && l.takeIds.includes(r.takeId))
                  const laneIds = lane?.takeIds ?? []
                  const num = laneIds.indexOf(r.takeId) + 1
                  const step = (dir: 1 | -1): void => {
                    const to = stepTake(section.takes ?? [], laneIds, r, dir)
                    if (to !== r.takeId) setMsg(pickTakeCommand(trackId, to, r.start, r.end) ?? '')
                  }
                  return (
                    <li
                      // Keyed by start (not take id) so a take change keeps the same row element and its keyboard focus.
                      key={r.start}
                      tabIndex={0}
                      data-testid={`comp-region-${trackId}-${ri}`}
                      data-take={r.takeId}
                      aria-label={`Comp region ${ri + 1}, take ${num}, ${(r.start / sr).toFixed(2)} to ${(r.end / sr).toFixed(2)} seconds. Up and Down arrows change the take, Delete removes the region.`}
                      onKeyDown={(e) => {
                        if (e.target !== e.currentTarget) return
                        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); refocus.current = { trackId, index: ri }; step(e.key === 'ArrowDown' ? 1 : -1) }
                        else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); refocus.current = { trackId, index: ri }; setMsg(unpickRangeCommand(trackId, r.start, r.end) ?? '') }
                      }}
                    >
                      <span className="take-region-label">Region {ri + 1} · Take {num} · {(r.start / sr).toFixed(2)}–{(r.end / sr).toFixed(2)} s</span>
                      <Button data-testid={`comp-region-prev-${trackId}-${ri}`} aria-label={`Previous take for region ${ri + 1}`} onClick={() => step(-1)}>Previous take</Button>
                      <Button data-testid={`comp-region-next-${trackId}-${ri}`} aria-label={`Next take for region ${ri + 1}`} onClick={() => step(1)}>Next take</Button>
                      <Button data-testid={`comp-region-remove-${trackId}-${ri}`} aria-label={`Remove region ${ri + 1} from the comp`} onClick={() => { refocus.current = { trackId, index: ri }; setMsg(unpickRangeCommand(trackId, r.start, r.end) ?? '') }}>Remove region</Button>
                    </li>
                  )
                })}
              </ul>
            )}
            <div className="take-comp-actions">
              {hasTakes && <TakePickRangeSelect value={pickMode} onChange={setChosenRange} ranges={ranges} trackId={trackId} />}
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
            </div>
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
    </details>
  )
}

