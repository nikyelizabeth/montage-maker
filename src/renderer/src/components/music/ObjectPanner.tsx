import { useEffect, useRef, useState } from 'react'
import type { MusicSection, MusicTrack } from '../../../../shared/music/model'
import {
  DEFAULT_OBJECT, OBJECT_CAPS, OBJECT_RANGES, polarToXyz, xyzToPolar, type MusicObject, type ObjectParam
} from '../../../../shared/music/objectAudio'
import type { AutomationProp } from '../../../../shared/music/automation'
import { laneRelease, laneValue } from '../../store/automationControl'
import { musicCommand } from '../../store/musicEdits'
import { Button, Slider, TextField } from '../../ui'
import { labsFlagEnabled } from '../LabsSettingsSection'

/**
 * Object panner (immersive objects, 1.8.8) for the track Inspector. Dark: shows only with the Labs flag `labs.objectAudio`.
 * A track becomes an object (a point source with azimuth, elevation, distance, size and gain); the top view (front up, listener in
 * the middle) and the side view (front right, up up) both drag the same source, and X/Y/Z fields enter it numerically
 * (x right, y front, z up). Arrow keys nudge (5°, Shift 1°; Alt+Up/Down = distance). Like the surround panner every gesture is ONE
 * undo step (a draft is kept and committed on release) and while the strip records automation a move writes the object lane
 * (`objectAzimuth`...) instead of the stored value. Objects play at their stored position in this version where no lane exists.
 */
export const OBJECT_LABS_ID = 'labs.objectAudio'

export function useObjectFlag(): boolean {
  const [on, setOn] = useState(() => labsFlagEnabled(OBJECT_LABS_ID))
  useEffect(() => {
    const sync = (): void => setOn(labsFlagEnabled(OBJECT_LABS_ID))
    window.addEventListener('montage-labs-changed', sync)
    return () => window.removeEventListener('montage-labs-changed', sync)
  }, [])
  return on
}

const report = (err: string | null): void => {
  if (err) window.alert(err)
}

/** Automation lane of each object parameter (shared/music/automation.ts OBJECT_AUTOMATION_PROPS). */
export const OBJECT_LANE_PROP: Record<ObjectParam, AutomationProp> = {
  azimuth: 'objectAzimuth', elevation: 'objectElevation', distance: 'objectDistance', size: 'objectSize', gainDb: 'objectGain'
}

/** Lane value (0..1) of a parameter, linear over its stored range (the native/TS `objectWithLanes` mapping). */
export const objectToNorm = (p: ObjectParam, v: number): number => {
  const r = OBJECT_RANGES[p]
  return Math.max(0, Math.min(1, (v - r.min) / (r.max - r.min)))
}

const PARAMS: readonly ObjectParam[] = ['azimuth', 'elevation', 'distance', 'size', 'gainDb']
type Pos = Pick<MusicObject, ObjectParam>
const posOf = (o: MusicObject): Pos => ({ azimuth: o.azimuth, elevation: o.elevation, distance: o.distance, size: o.size, gainDb: o.gainDb })

const wrapAz = (a: number): number => {
  const x = ((a + 180) % 360 + 360) % 360 - 180
  return x === -180 ? 180 : x
}
const clampTo = (p: ObjectParam, v: number): number => Math.max(OBJECT_RANGES[p].min, Math.min(OBJECT_RANGES[p].max, v))

/** Key map of the pad: Left/Right azimuth, Up/Down elevation, Alt+Up/Down distance, Home front at ear level. null = not handled. */
export function objectKeyEdit(key: string, shift: boolean, alt: boolean, cur: Pos): Partial<Pos> | null {
  const step = shift ? 1 : 5
  if (key === 'ArrowLeft') return { azimuth: wrapAz(cur.azimuth + step) }
  if (key === 'ArrowRight') return { azimuth: wrapAz(cur.azimuth - step) }
  if (key === 'ArrowUp') return alt ? { distance: clampTo('distance', cur.distance * (shift ? 1.02 : 1.1)) } : { elevation: clampTo('elevation', cur.elevation + step) }
  if (key === 'ArrowDown') return alt ? { distance: clampTo('distance', cur.distance / (shift ? 1.02 : 1.1)) } : { elevation: clampTo('elevation', cur.elevation - step) }
  if (key === 'Home') return { azimuth: 0, elevation: 0 }
  return null
}
const GESTURE_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home'])

const VIEW = 168
const C = VIEW / 2
const R = VIEW / 2 - 14
const DEG = Math.PI / 180
const round = (v: number, d = 1): number => Math.round(v * 10 ** d) / 10 ** d
/** Distance on the pads: 0..2 reference distances fill the radius, beyond that it stays on the rim. */
const radiusOf = (d: number): number => R * Math.min(1, d / 2)

function XyzField({ label, value, disabled, onCommit, testId }: { label: string; value: number; disabled: boolean; onCommit: (v: number) => void; testId: string }): React.JSX.Element {
  const [draft, setDraft] = useState<string | null>(null)
  const commit = (): void => {
    if (draft === null) return
    const n = Number(draft)
    setDraft(null)
    if (draft.trim() !== '' && Number.isFinite(n)) onCommit(n)
  }
  return (
    <TextField
      label={label} value={draft ?? String(round(value, 2))} disabled={disabled} inputMode="decimal" spellCheck={false} data-testid={testId}
      onChange={setDraft} onBlur={commit}
      onKeyDown={(e) => { if (e.key === 'Enter') commit(); else if (e.key === 'Escape') setDraft(null) }}
    />
  )
}

/** Track Inspector: the object of one track (or a button making it one). Hidden unless the Labs flag is on and the master is surround. */
export function ObjectPanner({ track, section }: { track: MusicTrack; section: MusicSection }): React.JSX.Element | null {
  const on = useObjectFlag()
  const objects = section.objectAudio?.objects ?? []
  const obj = objects.find((o) => o.trackId === track.id)
  const stored = obj ? posOf(obj) : { ...DEFAULT_OBJECT }
  const [draft, setDraftState] = useState<Pos | null>(null)
  const draftRef = useRef<Pos | null>(null)
  const recorded = useRef(new Set<ObjectParam>())
  const pointerId = useRef<number | null>(null)
  const dragging = useRef(false)
  const setDraft = (d: Pos | null): void => {
    draftRef.current = d
    setDraftState(d)
  }
  const storedKey = PARAMS.map((p) => stored[p]).join('|')
  useEffect(() => {
    const d = draftRef.current
    if (d && recorded.current.size === 0 && PARAMS.every((p) => d[p] === stored[p])) setDraft(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs when the stored values change (storedKey)
  }, [storedKey])
  useEffect(() => {
    setDraft(null)
    recorded.current.clear()
  }, [track.id])
  if (!on) return null
  const locked = track.locked === true
  const mono = track.type === 'audio'
  if (!mono) return null
  if (!obj) {
    return (
      <div className="object-panner" data-testid="insp-object-add">
        <Button
          kind="secondary"
          disabled={locked || objects.length >= OBJECT_CAPS.objects}
          title="Make this track a positioned object: it gets an azimuth, elevation, distance, size and gain you can automate."
          onClick={() => report(musicCommand({ op: 'setObjectAudio', objectAudio: { ...(section.objectAudio ?? { beds: [] }), objects: [...objects, { id: `o-${track.id}`.slice(0, 64), name: track.name.slice(0, 80), trackId: track.id }] } }))}
        >Make this track an object</Button>
      </div>
    )
  }
  const pos = draft ?? stored
  const edit = (p: Partial<Pos>): void => {
    if (locked) return
    const next = { ...(draftRef.current ?? stored), ...p }
    for (const k of Object.keys(p) as ObjectParam[]) if (laneValue({ target: obj.id, prop: OBJECT_LANE_PROP[k] }, objectToNorm(k, next[k]))) recorded.current.add(k)
    setDraft(next)
  }
  const releaseLanes = (): Set<ObjectParam> => {
    const rec = recorded.current
    recorded.current = new Set()
    for (const k of rec) laneRelease({ target: obj.id, prop: OBJECT_LANE_PROP[k] })
    return rec
  }
  const commit = (): void => {
    const rec = releaseLanes()
    const d = draftRef.current
    if (!d) return
    const changed: Partial<Pos> = {}
    for (const k of PARAMS) if (!rec.has(k) && d[k] !== stored[k]) changed[k] = d[k]
    if (Object.keys(changed).length === 0) return setDraft(null)
    const next = { ...section.objectAudio!, objects: objects.map((o) => (o.id === obj.id ? { ...o, ...changed } : o)) }
    const err = musicCommand({ op: 'setObjectAudio', objectAudio: next })
    if (err) {
      setDraft(null)
      report(err)
    } else setDraft({ ...stored, ...changed })
  }
  const cancel = (): void => {
    dragging.current = false
    pointerId.current = null
    releaseLanes()
    setDraft(null)
  }
  const remove = (): void => {
    const next = { ...section.objectAudio!, objects: objects.filter((o) => o.id !== obj.id) }
    report(musicCommand({ op: 'setObjectAudio', objectAudio: next }))
  }
  const el = pos.elevation * DEG
  const az = pos.azimuth * DEG
  const rr = radiusOf(pos.distance)
  const top = { x: C - rr * Math.cos(el) * Math.sin(az), y: C - rr * Math.cos(el) * Math.cos(az) }
  const side = { x: C + rr * Math.cos(el) * Math.cos(az), y: C - rr * Math.sin(el) }
  const xyz = polarToXyz(pos)
  const summary = `azimuth ${round(pos.azimuth, 0)}°, elevation ${round(pos.elevation, 0)}°, distance ${round(pos.distance, 2)}`
  const fromTop = (e: React.PointerEvent<SVGSVGElement>): Partial<Pos> => {
    const b = e.currentTarget.getBoundingClientRect()
    const x = (e.clientX - b.left) * (VIEW / b.width) - C
    const y = (e.clientY - b.top) * (VIEW / b.height) - C
    return { azimuth: Math.round(wrapAz(Math.atan2(-x, -y) / DEG)), distance: clampTo('distance', round(Math.max(Math.hypot(x, y), 1) / R * 2 / Math.max(Math.cos(el), 0.05), 2)) }
  }
  const fromSide = (e: React.PointerEvent<SVGSVGElement>): Partial<Pos> => {
    const b = e.currentTarget.getBoundingClientRect()
    const x = (e.clientX - b.left) * (VIEW / b.width) - C
    const y = C - (e.clientY - b.top) * (VIEW / b.height)
    return { elevation: Math.round(clampTo('elevation', Math.atan2(y, Math.abs(x)) / DEG)) }
  }
  const padProps = (from: (e: React.PointerEvent<SVGSVGElement>) => Partial<Pos>, name: string) => ({
    role: 'slider' as const,
    tabIndex: 0,
    'aria-label': `${name} position of ${obj.name}`,
    'aria-valuemin': OBJECT_RANGES.azimuth.min,
    'aria-valuemax': OBJECT_RANGES.azimuth.max,
    'aria-valuenow': round(pos.azimuth, 0),
    'aria-valuetext': summary,
    'aria-disabled': locked || undefined,
    width: 150,
    height: 150,
    viewBox: `0 0 ${VIEW} ${VIEW}`,
    style: { touchAction: 'none', cursor: locked ? 'not-allowed' : 'crosshair', outlineOffset: 2, opacity: locked ? 0.5 : undefined },
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === 'Escape' && (dragging.current || draftRef.current)) { e.preventDefault(); cancel(); return }
      if (e.ctrlKey || e.metaKey) return
      const change = objectKeyEdit(e.key, e.shiftKey, e.altKey, draftRef.current ?? stored)
      if (!change) return
      e.preventDefault()
      edit(change)
    },
    onKeyUp: (e: React.KeyboardEvent) => { if (GESTURE_KEYS.has(e.key)) commit() },
    onPointerDown: (e: React.PointerEvent<SVGSVGElement>) => {
      if (locked) return
      dragging.current = true
      pointerId.current = e.pointerId
      e.currentTarget.setPointerCapture(e.pointerId)
      edit(from(e))
    },
    onPointerMove: (e: React.PointerEvent<SVGSVGElement>) => { if (dragging.current && pointerId.current === e.pointerId) edit(from(e)) },
    onPointerUp: (e: React.PointerEvent<SVGSVGElement>) => {
      if (pointerId.current !== e.pointerId) return
      dragging.current = false
      pointerId.current = null
      commit()
    },
    onPointerCancel: cancel,
    onLostPointerCapture: () => { if (dragging.current) cancel() }
  })
  const setXyz = (axis: 'x' | 'y' | 'z', v: number): void => {
    if (locked) return
    const p = xyzToPolar({ ...xyz, [axis]: v })
    edit(p)
    queueMicrotask(commit)
  }
  const ring = { fill: 'var(--panel-2)', stroke: 'var(--border)', strokeWidth: 1 }
  return (
    <div className="object-panner" data-testid="insp-object" data-locked={locked || undefined} style={{ display: 'grid', gap: 'var(--space-3)', minWidth: 0, maxWidth: '100%' }}>
      <div style={{ display: 'flex', gap: 'var(--space-3)', flexWrap: 'wrap' }}>
        <svg data-testid="insp-object-top" {...padProps(fromTop, 'Top view')}>
          <title>Top view: front is up. Drag to set azimuth and distance. Arrows nudge (Shift: 1°), Alt+Up/Down = distance, Home = front, Esc cancels.</title>
          <circle cx={C} cy={C} r={R} {...ring} />
          <circle cx={C} cy={C} r={R / 2} fill="none" stroke="var(--border)" strokeDasharray="3 3" />
          <circle cx={C} cy={C} r={3} fill="var(--muted)" />
          <line x1={C} y1={C} x2={top.x} y2={top.y} stroke="var(--accent)" />
          <circle data-testid="insp-object-top-source" cx={top.x} cy={top.y} r={7 + pos.size * 6} fill="var(--accent)" fillOpacity={0.85} stroke="var(--text)" strokeWidth={1.5} />
          <text x={C} y={11} fontSize={12} textAnchor="middle" fill="var(--text)">Front</text>
        </svg>
        <svg data-testid="insp-object-side" {...padProps(fromSide, 'Side view')}>
          <title>Side view: front is right, up is up. Drag to set elevation. Same keys as the top view.</title>
          <circle cx={C} cy={C} r={R} {...ring} />
          <line x1={C - R} y1={C} x2={C + R} y2={C} stroke="var(--border)" />
          <circle cx={C} cy={C} r={3} fill="var(--muted)" />
          <circle data-testid="insp-object-side-source" cx={side.x} cy={side.y} r={7 + pos.size * 6} fill="var(--accent)" fillOpacity={0.85} stroke="var(--text)" strokeWidth={1.5} />
          <text x={C} y={11} fontSize={12} textAnchor="middle" fill="var(--text)">Up</text>
        </svg>
      </div>
      <span className="muted" data-testid="insp-object-readout" style={{ overflowWrap: 'anywhere' }}>{obj.name}: {summary}{locked ? ' · locked' : ''}</span>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 'var(--space-2)' }}>
        <XyzField label="X (right)" value={xyz.x} disabled={locked} testId="insp-object-x" onCommit={(v) => setXyz('x', v)} />
        <XyzField label="Y (front)" value={xyz.y} disabled={locked} testId="insp-object-y" onCommit={(v) => setXyz('y', v)} />
        <XyzField label="Z (up)" value={xyz.z} disabled={locked} testId="insp-object-z" onCommit={(v) => setXyz('z', v)} />
      </div>
      <Slider label="Distance" disabled={locked} value={round(pos.distance, 1)} min={OBJECT_RANGES.distance.min} max={10} step={0.1} reset={1} format={(v) => `${v}`} onChange={(v) => edit({ distance: v })} />
      <Slider label="Size" disabled={locked} value={Math.round(pos.size * 100)} min={0} max={100} reset={0} format={(v) => `${v} %`} onChange={(v) => edit({ size: v / 100 })} />
      <Slider label="Object gain" disabled={locked} value={round(pos.gainDb, 1)} min={-60} max={OBJECT_RANGES.gainDb.max} step={0.5} reset={0} format={(v) => `${v} dB`} onChange={(v) => edit({ gainDb: v })} />
      <Button kind="secondary" disabled={locked} title="Stop treating this track as an object (it plays through the normal pan again)." onClick={remove}>Remove object</Button>
    </div>
  )
}
