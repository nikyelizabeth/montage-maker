import { useEffect, useRef, useState } from 'react'
import type { MusicSection, MusicTrack } from '../../../../shared/music/model'
import {
  DEFAULT_SURROUND_PAN, SURROUND_PAN_FORMATS, SURROUND_PAN_PARAMS, SURROUND_PAN_RANGES, parseSurroundPan, surroundPanToNorm, surroundPannerLayout,
  type SurroundPan, type SurroundPanFormat, type SurroundPanParam
} from '../../../../shared/music/surroundPan'
import type { AutomationProp } from '../../../../shared/music/automation'
import { laneRelease, laneValue } from '../../store/automationControl'
import { musicCommand } from '../../store/musicEdits'
import { Select, Slider } from '../../ui'
import { labsFlagEnabled } from '../LabsSettingsSection'

/**
 * Surround panner (R12b) for the track Inspector, and the master format choice for the Song section. Dark: both show only when
 * the Labs flag `labs.surroundPanner` is on. The pad is a top view (front up, the listener in the middle): the dot's angle is the
 * azimuth and its distance from the middle is cos(elevation), so a source overhead sits in the middle. Speaker dots come from
 * `surroundPannerLayout` (heights on the inner ring). Every edit is ONE undo step: drags and slider moves keep a draft and commit
 * on release (pointer up / key up / double-click reset); the draft stays on screen until the stored settings match it. While the
 * strip records automation (write / touch / latch, transport running) a move records the surround lane of that parameter
 * instead of changing the static setting, like the mixer's pan.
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

/** Song section: the master format (stereo or a surround layout). Compact width like the NumberFields above it (not full Inspector). */
export function MasterFormatField({ section }: { section: MusicSection }): React.JSX.Element | null {
  const on = useSurroundFlag()
  if (!on) return null
  const value = section.master.format ?? 'stereo'
  return (
    <div data-testid="insp-master-format-wrap" style={{ width: 'fit-content', maxWidth: '100%' }}>
      <Select<SurroundPanFormat | 'stereo'>
        label="Master format"
        testId="insp-master-format"
        title="Speaker layout of the mix into the master. Surround is folded to stereo for playback and export in this version."
        value={value}
        options={(['stereo', ...SURROUND_PAN_FORMATS] as const).map((f) => ({ value: f, label: FORMAT_LABEL[f] }))}
        onChange={(f) => report(musicCommand({ op: 'setMasterFormat', format: f === 'stereo' ? null : f }))}
      />
    </div>
  )
}

const storedPan = (t: MusicTrack): SurroundPan => {
  try { return t.surroundPan !== undefined ? parseSurroundPan(t.surroundPan) : { ...DEFAULT_SURROUND_PAN } } catch { return { ...DEFAULT_SURROUND_PAN } }
}

const PAD = 168
const C = PAD / 2
const R = PAD / 2 - 20 // room for the 11 px speaker label above the front speaker
const DEG = Math.PI / 180
/** Pad position of a direction (azimuth positive = left, front = up) at elevation `el`. */
const at = (az: number, el: number): { x: number; y: number } => ({ x: C - R * Math.cos(el * DEG) * Math.sin(az * DEG), y: C - R * Math.cos(el * DEG) * Math.cos(az * DEG) })
const wrapAz = (a: number): number => {
  const x = ((a + 180) % 360 + 360) % 360 - 180
  return x === -180 ? 180 : x
}

/**
 * The pad's key map: Left/Right turn the azimuth (5°, Shift 1°), Up/Down set the elevation only on a layout with height speakers
 * (elsewhere there is no Elevation slider to show or reset it, so they do nothing), Home = front at ear level. Returns the
 * change, or null for a key the pad does not handle (it then stays with the app's shortcuts).
 */
export function padKeyEdit(key: string, shift: boolean, cur: SurroundPan, hasHeights: boolean): Partial<SurroundPan> | null {
  const step = shift ? 1 : 5
  if (key === 'ArrowLeft') return { azimuth: wrapAz(cur.azimuth + step) }
  if (key === 'ArrowRight') return { azimuth: wrapAz(cur.azimuth - step) }
  if (key === 'ArrowUp' && hasHeights) return { elevation: Math.min(90, cur.elevation + step) }
  if (key === 'ArrowDown' && hasHeights) return { elevation: Math.max(0, cur.elevation - step) }
  if (key === 'Home') return { azimuth: 0, elevation: 0 }
  return null
}

/** Keys whose key up ends a keyboard gesture (pad or slider) and commits it as one undo step. */
const GESTURE_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown'])

/** Pad edge in CSS px: as wide as the Inspector allows and as tall as its scroll area shows, between these bounds (viewBox fixed). */
export const PAD_MAX_PX = PAD
export const PAD_MIN_PX = 120
export function padSizePx(availWidth: number, availHeight: number): number {
  const fit = Math.min(availWidth, availHeight)
  return Number.isFinite(fit) && fit > 0 ? Math.round(Math.max(PAD_MIN_PX, Math.min(PAD_MAX_PX, fit))) : PAD_MAX_PX
}

/** Ancestors that clip vertically (overflow-y other than visible): the smallest of them is the height the pad can be seen in. */
function clippingParents(el: Element | null): HTMLElement[] {
  const out: HTMLElement[] = []
  for (let p = el?.parentElement ?? null; p; p = p.parentElement) if (getComputedStyle(p).overflowY !== 'visible') out.push(p)
  return out
}

/** Automation lane of each panner parameter (shared/music/automation.ts SURROUND_AUTOMATION_PROPS). */
const LANE_PROP: Record<SurroundPanParam, AutomationProp> = {
  azimuth: 'surroundAzimuth', elevation: 'surroundElevation', spread: 'surroundSpread', width: 'surroundWidth', lfe: 'surroundLfe'
}

/** Track Inspector: the panner of one track. Shown only on a surround master with the Labs flag on. */
export function SurroundPanner({ track, format }: { track: MusicTrack; format: SurroundPanFormat | undefined }): React.JSX.Element | null {
  const on = useSurroundFlag()
  const stored = storedPan(track)
  const [draft, setDraftState] = useState<SurroundPan | null>(null)
  // The draft is also kept in a ref: key repeats and a double-click reset read it before React re-renders.
  const draftRef = useRef<SurroundPan | null>(null)
  const recorded = useRef(new Set<SurroundPanParam>())
  const dragging = useRef(false)
  const pointerId = useRef<number | null>(null)
  const pad = useRef<SVGSVGElement>(null)
  const box = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState(PAD_MAX_PX)
  const setDraft = (d: SurroundPan | null): void => {
    draftRef.current = d
    setDraftState(d)
  }
  const storedKey = SURROUND_PAN_PARAMS.map((p) => stored[p]).join('|')
  useEffect(() => {
    const d = draftRef.current
    if (d && recorded.current.size === 0 && SURROUND_PAN_PARAMS.every((p) => d[p] === stored[p])) setDraft(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs when the stored values change (storedKey)
  }, [storedKey])
  useEffect(() => {
    setDraft(null)
    recorded.current.clear()
  }, [track.id])
  const shown = on && format !== undefined
  // Size the pad to the space it has: the panel's width and the visible height of the Inspector's scroll area (the 1366x768
  // lower panel is about 150 px tall), so the whole pad can be seen at once.
  useEffect(() => {
    const el = box.current
    if (!shown || !el) return
    const clips = clippingParents(el)
    const measure = (): void => setSize(padSizePx(el.clientWidth, Math.min(Infinity, ...clips.map((c) => c.clientHeight - 16))))
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    for (const c of clips) ro.observe(c)
    return () => ro.disconnect()
  }, [shown])
  if (!shown || format === undefined) return null
  const locked = track.locked === true
  const lockedNote = `${track.name} is locked. Unlock the strip to change it.`
  const pan = draft ?? stored
  const layout = surroundPannerLayout(format)
  const edit = (p: Partial<SurroundPan>): void => {
    if (locked) return // no draft, no lane write, no refusal alert: the control shows it is locked instead
    const next = { ...(draftRef.current ?? stored), ...p }
    for (const k of Object.keys(p) as SurroundPanParam[]) if (laneValue({ target: track.id, prop: LANE_PROP[k] }, surroundPanToNorm(k, next[k]))) recorded.current.add(k)
    setDraft(next)
  }
  const commit = (): void => {
    const rec = recorded.current
    recorded.current = new Set()
    for (const k of rec) laneRelease({ target: track.id, prop: LANE_PROP[k] })
    const d = draftRef.current
    if (!d) return
    const changed: Partial<SurroundPan> = {}
    for (const k of SURROUND_PAN_PARAMS) if (!rec.has(k) && d[k] !== stored[k]) changed[k] = d[k]
    if (Object.keys(changed).length === 0) {
      setDraft(null)
      return
    }
    const err = musicCommand({ op: 'setSurroundPan', id: track.id, pan: changed })
    if (err) {
      setDraft(null)
      report(err)
    } else setDraft({ ...stored, ...changed }) // cleared by the effect once the store shows these values
  }
  /** Drop an ephemeral draft (Esc / pointercancel / lost capture mid-drag): release lanes, no undo step. */
  const cancel = (): void => {
    const wasDragging = dragging.current
    dragging.current = false
    const id = pointerId.current
    pointerId.current = null
    if (wasDragging && id !== null && pad.current?.hasPointerCapture(id)) {
      try { pad.current.releasePointerCapture(id) } catch { /* already released */ }
    }
    const rec = recorded.current
    recorded.current = new Set()
    for (const k of rec) laneRelease({ target: track.id, prop: LANE_PROP[k] })
    setDraft(null)
  }
  const azFromPointer = (e: React.PointerEvent): number => {
    const box = pad.current!.getBoundingClientRect()
    const x = (e.clientX - box.left) * (PAD / box.width) - C
    const y = (e.clientY - box.top) * (PAD / box.height) - C
    return Math.round(wrapAz(Math.atan2(-x, -y) / DEG))
  }
  const hasHeights = layout.height.length > 0
  const onKey = (e: React.KeyboardEvent): void => {
    if (e.key === 'Escape' && (dragging.current || draftRef.current)) {
      e.preventDefault()
      cancel()
      return
    }
    if (e.ctrlKey || e.altKey || e.metaKey) return
    const change = padKeyEdit(e.key, e.shiftKey, draftRef.current ?? stored, hasHeights)
    if (!change) return
    // preventDefault marks the key as handled by this slider: the global shortcut listener then skips it (sliderHandledKey), so
    // arrows on the pad never also move the music playhead. A locked pad still swallows its keys but changes nothing.
    e.preventDefault()
    edit(change)
  }
  const onKeyUp = (e: React.KeyboardEvent): void => {
    // Only a handled key ends the gesture: releasing Shift mid-hold must not split one undo step into two.
    if (GESTURE_KEYS.has(e.key)) commit()
  }
  const endPointer = (e: React.PointerEvent): void => {
    if (pointerId.current !== e.pointerId) return
    dragging.current = false
    pointerId.current = null
  }
  const abortPointer = (e: React.PointerEvent): void => {
    if (!dragging.current && pointerId.current === null) return
    if (pointerId.current !== null && pointerId.current !== e.pointerId) return
    cancel()
  }
  const src = at(pan.azimuth, pan.elevation)
  const speakers = [...layout.ear.map((s) => ({ ...s, el: 0 })), ...layout.height.map((s) => ({ ...s, el: layout.heightElevation }))]
  const side = pan.azimuth === 0 ? 'front' : `${Math.abs(pan.azimuth)}° ${pan.azimuth > 0 ? 'left' : 'right'}`
  // The track's stereo output enters as two inputs, width apart around the azimuth (left input on the left side).
  const inputs = pan.width > 0 ? [{ id: 'l', p: at(wrapAz(pan.azimuth + pan.width / 2), pan.elevation) }, { id: 'r', p: at(wrapAz(pan.azimuth - pan.width / 2), pan.elevation) }] : []
  return (
    <div ref={box} className="surround-panner" data-testid="insp-surround" data-locked={locked || undefined} title={locked ? lockedNote : undefined} onPointerUp={commit} onKeyUp={onKeyUp} onDoubleClick={commit} style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 'var(--space-3)', minWidth: 0, maxWidth: '100%' }}>
      <svg
        ref={pad}
        role="slider"
        tabIndex={0}
        aria-label={`Surround position (${FORMAT_LABEL[format]})`}
        aria-valuemin={-180}
        aria-valuemax={180}
        aria-valuenow={pan.azimuth}
        aria-valuetext={`${side}, elevation ${pan.elevation}°`}
        aria-disabled={locked || undefined}
        data-testid="insp-surround-pad"
        width={size}
        height={size}
        viewBox={`0 0 ${PAD} ${PAD}`}
        style={{ touchAction: 'none', cursor: locked ? 'not-allowed' : 'crosshair', outlineOffset: 2, opacity: locked ? 0.5 : undefined }}
        onKeyDown={onKey}
        onPointerDown={(e) => {
          if (locked) return
          dragging.current = true
          pointerId.current = e.pointerId
          e.currentTarget.setPointerCapture(e.pointerId)
          edit({ azimuth: azFromPointer(e) })
        }}
        onPointerMove={(e) => { if (dragging.current && pointerId.current === e.pointerId) edit({ azimuth: azFromPointer(e) }) }}
        onPointerUp={endPointer}
        onPointerCancel={abortPointer}
        onLostPointerCapture={abortPointer}
      >
        <title>{locked ? lockedNote : `Drag to place the track around the listener. Left/Right move it (Shift: 1°)${hasHeights ? ', Up/Down set elevation' : ''}, Home = front. Esc cancels a drag.`}</title>
        <circle cx={C} cy={C} r={R} fill="var(--panel-2)" stroke="var(--border)" strokeWidth={1} />
        {layout.height.length > 0 && <circle cx={C} cy={C} r={R * Math.cos(layout.heightElevation * DEG)} fill="none" stroke="var(--border)" strokeDasharray="3 3" strokeWidth={1} />}
        <circle cx={C} cy={C} r={3} fill="var(--muted)" />
        {speakers.map((s) => {
          const p = at(s.azimuth, s.el)
          return (
            <g key={s.index} data-testid={`insp-surround-speaker-${s.role}`}>
              <circle cx={p.x} cy={p.y} r={5} fill="var(--panel)" stroke="var(--text)" strokeWidth={1} />
            </g>
          )
        })}
        <line x1={C} y1={C} x2={src.x} y2={src.y} stroke="var(--accent)" strokeWidth={1} />
        {inputs.map((i) => <circle key={i.id} data-testid={`insp-surround-input-${i.id}`} cx={i.p.x} cy={i.p.y} r={3.5} fill="var(--panel)" stroke="var(--accent)" strokeWidth={1.5} />)}
        <circle data-testid="insp-surround-source" cx={src.x} cy={src.y} r={7} fill="var(--accent)" stroke="var(--text)" strokeWidth={1.5} />
        {/* Labels above the source so a front placement never covers "C"; --panel-2 stroke halo keeps them readable on the pad. */}
        {speakers.map((s) => {
          const p = at(s.azimuth, s.el)
          return (
            <text
              key={`label-${s.index}`}
              data-testid={`insp-surround-label-${s.role}`}
              x={p.x}
              y={p.y - 8}
              fontSize={11}
              textAnchor="middle"
              fill="var(--text)"
              stroke="var(--panel-2)"
              strokeWidth={3}
              paintOrder="stroke fill"
            >{s.role}</text>
          )
        })}
      </svg>
      <span className="muted" data-testid="insp-surround-readout" style={{ overflowWrap: 'anywhere', minWidth: 0 }}>Azimuth {side}{layout.lfe < 0 ? '' : ' · LFE on its own channel'}{locked ? ' · locked' : ''}</span>
      {hasHeights && <Slider label="Elevation" disabled={locked} value={pan.elevation} min={SURROUND_PAN_RANGES.elevation.min} max={SURROUND_PAN_RANGES.elevation.max} reset={0} format={(v) => `${v}°`} onChange={(v) => edit({ elevation: v })} />}
      <Slider label="Spread" disabled={locked} value={Math.round(pan.spread * 100)} min={0} max={100} reset={0} format={(v) => `${v} %`} onChange={(v) => edit({ spread: v / 100 })} />
      <Slider label="Width" disabled={locked} value={pan.width} min={SURROUND_PAN_RANGES.width.min} max={SURROUND_PAN_RANGES.width.max} reset={60} format={(v) => `${v}°`} onChange={(v) => edit({ width: v })} />
      {layout.lfe >= 0 && <Slider label="LFE send" disabled={locked} value={Math.round(pan.lfe * 100)} min={0} max={100} reset={0} format={(v) => `${v} %`} onChange={(v) => edit({ lfe: v / 100 })} />}
    </div>
  )
}
