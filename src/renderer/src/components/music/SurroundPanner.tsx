import { useEffect, useRef, useState } from 'react'
import type { MusicSection, MusicTrack } from '../../../../shared/music/model'
import {
  DEFAULT_SURROUND_PAN, SURROUND_PAN_FORMATS, SURROUND_PAN_RANGES, parseSurroundPan, surroundPannerLayout,
  type SurroundPan, type SurroundPanFormat
} from '../../../../shared/music/surroundPan'
import { musicCommand } from '../../store/musicEdits'
import { Select, Slider } from '../../ui'
import { labsFlagEnabled } from '../LabsSettingsSection'

/**
 * Surround panner (R12b) for the track Inspector, and the master format choice for the Song section. Dark: both show only when
 * the Labs flag `labs.surroundPanner` is on. The pad is a top view (front up, the listener in the middle): the dot's angle is the
 * azimuth and its distance from the middle is cos(elevation), so a source overhead sits in the middle. Speaker dots come from
 * `surroundPannerLayout` (heights on the inner ring). Every edit is ONE undo step: drags and slider moves keep a draft and commit
 * on release (pointer up / key up).
 */
export const SURROUND_LABS_ID = 'labs.surroundPanner'

/** True while the Labs flag is on (follows Settings changes without a reload). */
export function useSurroundFlag(): boolean {
  const [on, setOn] = useState(() => labsFlagEnabled(SURROUND_LABS_ID))
  useEffect(() => {
    const sync = (): void => setOn(labsFlagEnabled(SURROUND_LABS_ID))
    window.addEventListener('montage-labs-changed', sync)
    return () => window.removeEventListener('montage-labs-changed', sync)
  }, [])
  return on
}

const report = (err: string | null): void => {
  if (err) window.alert(err)
}

const FORMAT_LABEL: Record<SurroundPanFormat | 'stereo', string> = { stereo: 'Stereo', lcr: 'LCR', '5.1': '5.1', '7.1': '7.1', '7.1.4': '7.1.4' }

/** Song section: the master format (stereo or a surround layout). */
export function MasterFormatField({ section }: { section: MusicSection }): React.JSX.Element | null {
  const on = useSurroundFlag()
  if (!on) return null
  const value = section.master.format ?? 'stereo'
  return (
    <Select<SurroundPanFormat | 'stereo'>
      label="Master format"
      testId="insp-master-format"
      title="Speaker layout of the mix into the master. Surround is folded to stereo for playback and export in this version."
      value={value}
      options={(['stereo', ...SURROUND_PAN_FORMATS] as const).map((f) => ({ value: f, label: FORMAT_LABEL[f] }))}
      onChange={(f) => report(musicCommand({ op: 'setMasterFormat', format: f === 'stereo' ? null : f }))}
    />
  )
}

const storedPan = (t: MusicTrack): SurroundPan => {
  try { return t.surroundPan !== undefined ? parseSurroundPan(t.surroundPan) : { ...DEFAULT_SURROUND_PAN } } catch { return { ...DEFAULT_SURROUND_PAN } }
}

const PAD = 168
const C = PAD / 2
const R = PAD / 2 - 14
const DEG = Math.PI / 180
/** Pad position of a direction (azimuth positive = left, front = up) at elevation `el`. */
const at = (az: number, el: number): { x: number; y: number } => ({ x: C - R * Math.cos(el * DEG) * Math.sin(az * DEG), y: C - R * Math.cos(el * DEG) * Math.cos(az * DEG) })
const wrapAz = (a: number): number => {
  const x = ((a + 180) % 360 + 360) % 360 - 180
  return x === -180 ? 180 : x
}

/** Track Inspector: the panner of one track. Shown only on a surround master with the Labs flag on. */
export function SurroundPanner({ track, format }: { track: MusicTrack; format: SurroundPanFormat | undefined }): React.JSX.Element | null {
  const on = useSurroundFlag()
  const stored = storedPan(track)
  const [draft, setDraft] = useState<SurroundPan | null>(null)
  const dragging = useRef(false)
  const pad = useRef<SVGSVGElement>(null)
  if (!on || format === undefined) return null
  const pan = draft ?? stored
  const layout = surroundPannerLayout(format)
  const edit = (p: Partial<SurroundPan>): void => setDraft({ ...pan, ...p })
  const commit = (): void => {
    if (!draft) return
    const changed: Partial<SurroundPan> = {}
    for (const k of Object.keys(draft) as (keyof SurroundPan)[]) if (draft[k] !== stored[k]) changed[k] = draft[k]
    setDraft(null)
    if (Object.keys(changed).length > 0) report(musicCommand({ op: 'setSurroundPan', id: track.id, pan: changed }))
  }
  const azFromPointer = (e: React.PointerEvent): number => {
    const box = pad.current!.getBoundingClientRect()
    const x = (e.clientX - box.left) * (PAD / box.width) - C
    const y = (e.clientY - box.top) * (PAD / box.height) - C
    return Math.round(wrapAz(Math.atan2(-x, -y) / DEG))
  }
  const onKey = (e: React.KeyboardEvent): void => {
    const step = e.shiftKey ? 1 : 5
    if (e.key === 'ArrowLeft') edit({ azimuth: wrapAz(pan.azimuth + step) })
    else if (e.key === 'ArrowRight') edit({ azimuth: wrapAz(pan.azimuth - step) })
    else if (e.key === 'ArrowUp') edit({ elevation: Math.min(90, pan.elevation + step) })
    else if (e.key === 'ArrowDown') edit({ elevation: Math.max(0, pan.elevation - step) })
    else if (e.key === 'Home') edit({ azimuth: 0, elevation: 0 })
    else return
    e.preventDefault()
  }
  const src = at(pan.azimuth, pan.elevation)
  const speakers = [...layout.ear.map((s) => ({ ...s, el: 0 })), ...layout.height.map((s) => ({ ...s, el: layout.heightElevation }))]
  const side = pan.azimuth === 0 ? 'front' : `${Math.abs(pan.azimuth)}° ${pan.azimuth > 0 ? 'left' : 'right'}`
  return (
    <div className="surround-panner" data-testid="insp-surround" onPointerUp={commit} onKeyUp={commit} style={{ display: 'grid', gap: 'var(--space-3)' }}>
      <svg
        ref={pad}
        role="slider"
        tabIndex={0}
        aria-label={`Surround position (${FORMAT_LABEL[format]})`}
        aria-valuemin={-180}
        aria-valuemax={180}
        aria-valuenow={pan.azimuth}
        aria-valuetext={`${side}, elevation ${pan.elevation}°`}
        data-testid="insp-surround-pad"
        width={PAD}
        height={PAD}
        viewBox={`0 0 ${PAD} ${PAD}`}
        style={{ touchAction: 'none', cursor: 'crosshair', outlineOffset: 2 }}
        onKeyDown={onKey}
        onPointerDown={(e) => { dragging.current = true; e.currentTarget.setPointerCapture(e.pointerId); edit({ azimuth: azFromPointer(e) }) }}
        onPointerMove={(e) => { if (dragging.current) edit({ azimuth: azFromPointer(e) }) }}
        onPointerUp={() => { dragging.current = false }}
      >
        <title>Drag to place the track around the listener. Arrow keys move it (Shift: 1°), Up/Down set elevation, Home = front.</title>
        <circle cx={C} cy={C} r={R} fill="var(--panel-2)" stroke="var(--border)" strokeWidth={1} />
        {layout.height.length > 0 && <circle cx={C} cy={C} r={R * Math.cos(layout.heightElevation * DEG)} fill="none" stroke="var(--border)" strokeDasharray="3 3" strokeWidth={1} />}
        <circle cx={C} cy={C} r={3} fill="var(--muted)" />
        {speakers.map((s) => {
          const p = at(s.azimuth, s.el)
          return (
            <g key={s.index} data-testid={`insp-surround-speaker-${s.role}`}>
              <circle cx={p.x} cy={p.y} r={5} fill="var(--panel)" stroke="var(--text)" strokeWidth={1} />
              <text x={p.x} y={p.y - 8} fontSize={9} textAnchor="middle" fill="var(--muted)">{s.role}</text>
            </g>
          )
        })}
        <line x1={C} y1={C} x2={src.x} y2={src.y} stroke="var(--accent)" strokeWidth={1} />
        <circle data-testid="insp-surround-source" cx={src.x} cy={src.y} r={7} fill="var(--accent)" stroke="var(--text)" strokeWidth={1.5} />
      </svg>
      <span className="muted" data-testid="insp-surround-readout">Azimuth {side}{layout.lfe < 0 ? '' : ' · LFE on its own channel'}</span>
      {layout.height.length > 0 && <Slider label="Elevation" value={pan.elevation} min={SURROUND_PAN_RANGES.elevation.min} max={SURROUND_PAN_RANGES.elevation.max} reset={0} format={(v) => `${v}°`} onChange={(v) => edit({ elevation: v })} />}
      <Slider label="Spread" value={Math.round(pan.spread * 100)} min={0} max={100} reset={0} format={(v) => `${v} %`} onChange={(v) => edit({ spread: v / 100 })} />
      <Slider label="Width" value={pan.width} min={SURROUND_PAN_RANGES.width.min} max={SURROUND_PAN_RANGES.width.max} reset={60} format={(v) => `${v}°`} onChange={(v) => edit({ width: v })} />
      {layout.lfe >= 0 && <Slider label="LFE send" value={Math.round(pan.lfe * 100)} min={0} max={100} reset={0} format={(v) => `${v} %`} onChange={(v) => edit({ lfe: v / 100 })} />}
    </div>
  )
}
