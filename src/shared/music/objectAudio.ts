/**
 * IMM-objects: optional object and bed authoring for a music project (see docs/spec/immersive-objects.md).
 *
 * One stored coordinate system: polar (azimuth / elevation / distance / size), the same convention as `surroundPan.ts`
 * (0 degrees = front, positive = left, elevation 0 = ear level). The "XYZ" the panner UI shows is a view computed by
 * `polarToXyz` / `xyzToPolar`; it is never stored.
 *
 * The gain law is NOT a second kernel: an object's matrix is `surroundPanMatrix` (constant power) for its direction and
 * size (size maps to the panner's spread), times a distance gain and the object's own gain. Pure TS, no I/O.
 */
import { SURROUND_PAN_RANGES, surroundPanApplies, surroundPanMatrix, type SurroundPanFormat, type SurroundPanMatrix } from './surroundPan'
import type { BusFormatId } from './busFormat'

export class ObjectAudioError extends Error {}

export const OBJECT_CAPS = { objects: 128, beds: 32, nameLength: 80 } as const

export const OBJECT_RANGES = {
  azimuth: SURROUND_PAN_RANGES.azimuth,
  elevation: SURROUND_PAN_RANGES.elevation,
  distance: { min: 0.1, max: 100 },
  size: { min: 0, max: 1 },
  gainDb: { min: -96, max: 12 },
} as const

export type ObjectParam = 'azimuth' | 'elevation' | 'distance' | 'size' | 'gainDb'
const OBJECT_PARAMS = ['azimuth', 'elevation', 'distance', 'size', 'gainDb'] as const satisfies readonly ObjectParam[]

/** A point source. `trackId` names the (mono or stereo) music track that feeds it. */
export interface MusicObject {
  id: string
  name: string
  trackId: string
  azimuth: number
  elevation: number
  /** 1 = reference distance (no attenuation); beyond 1 the level falls as 1/distance. */
  distance: number
  /** 0 = a point, 1 = spread evenly (the panner's spread). */
  size: number
  gainDb: number
  [unknown: string]: unknown
}

/** A fixed-layout source (a channel-bed track played into the master through its own layout). */
export interface MusicBed {
  id: string
  name: string
  trackId: string
  layout: SurroundPanFormat
  [unknown: string]: unknown
}

export interface ObjectAudioSection {
  objects: MusicObject[]
  beds: MusicBed[]
  [unknown: string]: unknown
}

export const DEFAULT_OBJECT: Readonly<Pick<MusicObject, ObjectParam>> = Object.freeze({ azimuth: 0, elevation: 0, distance: 1, size: 0, gainDb: 0 })

const ID_RE = /^[A-Za-z0-9_-]{1,64}$/
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

function num(o: Record<string, unknown>, p: ObjectParam, where: string): number {
  const v = o[p]
  if (v === undefined) return DEFAULT_OBJECT[p]
  const r = OBJECT_RANGES[p]
  if (typeof v !== 'number' || !Number.isFinite(v) || v < r.min || v > r.max) throw new ObjectAudioError(`${where}: ${p} must be a number in ${r.min}..${r.max}`)
  return v
}

function text(o: Record<string, unknown>, key: string, where: string): string {
  const v = o[key]
  if (typeof v !== 'string' || v.length === 0 || v.length > OBJECT_CAPS.nameLength) throw new ObjectAudioError(`${where}: ${key} must be text of 1..${OBJECT_CAPS.nameLength} characters`)
  return v
}

function id(o: Record<string, unknown>, where: string): string {
  const v = o.id
  if (typeof v !== 'string' || !ID_RE.test(v)) throw new ObjectAudioError(`${where}: id must be 1..64 letters, digits, - or _`)
  return v
}

/** Validates one object. Missing numeric fields take the default; unknown fields are kept (forward compatibility). */
export function parseMusicObject(value: unknown): MusicObject {
  if (!isObj(value)) throw new ObjectAudioError('object: expected an object')
  const oid = id(value, 'object')
  const where = `object ${oid}`
  const out: MusicObject = {
    ...value,
    id: oid,
    name: text(value, 'name', where),
    trackId: text(value, 'trackId', where),
    azimuth: num(value, 'azimuth', where),
    elevation: num(value, 'elevation', where),
    distance: num(value, 'distance', where),
    size: num(value, 'size', where),
    gainDb: num(value, 'gainDb', where),
  }
  return out
}

export function parseMusicBed(value: unknown): MusicBed {
  if (!isObj(value)) throw new ObjectAudioError('bed: expected an object')
  const bid = id(value, 'bed')
  const where = `bed ${bid}`
  const layout = value.layout
  if (!surroundPanApplies(layout as BusFormatId)) throw new ObjectAudioError(`${where}: layout must be lcr, 5.1, 7.1 or 7.1.4`)
  return { ...value, id: bid, name: text(value, 'name', where), trackId: text(value, 'trackId', where), layout: layout as SurroundPanFormat }
}

/** Validates untrusted object/bed data (project file, IPC). Throws `ObjectAudioError` with a specific reason. */
export function parseObjectAudio(value: unknown): ObjectAudioSection {
  if (!isObj(value)) throw new ObjectAudioError('object audio: expected an object')
  const { objects, beds } = value
  if (objects !== undefined && (!Array.isArray(objects) || objects.length > OBJECT_CAPS.objects)) throw new ObjectAudioError(`object audio: objects must be a list of at most ${OBJECT_CAPS.objects}`)
  if (beds !== undefined && (!Array.isArray(beds) || beds.length > OBJECT_CAPS.beds)) throw new ObjectAudioError(`object audio: beds must be a list of at most ${OBJECT_CAPS.beds}`)
  const o = ((objects ?? []) as unknown[]).map(parseMusicObject)
  const b = ((beds ?? []) as unknown[]).map(parseMusicBed)
  const seen = new Set<string>()
  for (const x of [...o, ...b]) {
    if (seen.has(x.id)) throw new ObjectAudioError(`object audio: id ${x.id} is used twice`)
    seen.add(x.id)
  }
  return { ...value, objects: o, beds: b }
}

/** True when the section holds nothing worth saving (the project then omits the key, so old projects resave unchanged). */
export function isEmptyObjectAudio(s: ObjectAudioSection | undefined): boolean {
  return !s || (s.objects.length === 0 && s.beds.length === 0)
}

// ---------- edits (each returns a new section; the input is never changed) ----------

export function addObject(s: ObjectAudioSection | undefined, obj: unknown): ObjectAudioSection {
  const base = s ?? { objects: [], beds: [] }
  return parseObjectAudio({ ...base, objects: [...base.objects, obj] })
}

export function updateObject(s: ObjectAudioSection, objectId: string, patch: Partial<Pick<MusicObject, ObjectParam | 'name' | 'trackId'>>): ObjectAudioSection {
  if (!s.objects.some((x) => x.id === objectId)) throw new ObjectAudioError('no such object')
  return parseObjectAudio({ ...s, objects: s.objects.map((x) => (x.id === objectId ? { ...x, ...patch, id: x.id } : x)) })
}

export function removeObject(s: ObjectAudioSection, objectId: string): ObjectAudioSection {
  if (!s.objects.some((x) => x.id === objectId)) throw new ObjectAudioError('no such object')
  return { ...s, objects: s.objects.filter((x) => x.id !== objectId) }
}

export function addBed(s: ObjectAudioSection | undefined, bed: unknown): ObjectAudioSection {
  const base = s ?? { objects: [], beds: [] }
  return parseObjectAudio({ ...base, beds: [...base.beds, bed] })
}

export function removeBed(s: ObjectAudioSection, bedId: string): ObjectAudioSection {
  if (!s.beds.some((x) => x.id === bedId)) throw new ObjectAudioError('no such bed')
  return { ...s, beds: s.beds.filter((x) => x.id !== bedId) }
}

// ---------- XYZ view (display and numeric entry only) ----------

const DEG = Math.PI / 180

/** x = right, y = front, z = up, in the same units as `distance`. */
export function polarToXyz(o: Pick<MusicObject, 'azimuth' | 'elevation' | 'distance'>): { x: number; y: number; z: number } {
  const el = o.elevation * DEG
  const az = o.azimuth * DEG
  const h = Math.cos(el) * o.distance
  return { x: -Math.sin(az) * h, y: Math.cos(az) * h, z: Math.sin(el) * o.distance }
}

/** Inverse of `polarToXyz`, clamped into the stored ranges (a point below the ear plane reads as elevation 0). */
export function xyzToPolar(p: { x: number; y: number; z: number }): Pick<MusicObject, 'azimuth' | 'elevation' | 'distance'> {
  const d = Math.hypot(p.x, p.y, p.z)
  if (!Number.isFinite(d) || d === 0) return { azimuth: 0, elevation: 0, distance: OBJECT_RANGES.distance.min }
  const clamp = (v: number, r: { min: number; max: number }): number => (v < r.min ? r.min : v > r.max ? r.max : v)
  const az = p.x === 0 && p.y === 0 ? 0 : Math.atan2(-p.x, p.y) / DEG
  const el = Math.asin(Math.max(-1, Math.min(1, p.z / d))) / DEG
  return { azimuth: clamp(az, OBJECT_RANGES.azimuth), elevation: clamp(el, OBJECT_RANGES.elevation), distance: clamp(d, OBJECT_RANGES.distance) }
}

// ---------- render ----------

/** Linear gain for a distance (1 = reference, 1/d beyond it, never above 1) times the object's own gain. */
export function objectLevel(o: Pick<MusicObject, 'distance' | 'gainDb'>): number {
  return Math.min(1, 1 / o.distance) * Math.pow(10, o.gainDb / 20)
}

/** The object's source->speaker matrix: the shared constant-power surround law, scaled by `objectLevel`. */
export function objectMatrix(format: SurroundPanFormat, o: MusicObject, sourceCount: 1 | 2): SurroundPanMatrix {
  const m = surroundPanMatrix(format, { azimuth: o.azimuth, elevation: o.elevation, spread: o.size, width: 60, lfe: 0 }, sourceCount)
  const k = objectLevel(o)
  for (let i = 0; i < m.gains.length; i++) m.gains[i] *= k
  return m
}

/** The lanes (normalised 0..1, like surround lanes) replaced into an object's position at one moment. */
export function objectWithLanes(base: MusicObject, lanes: Partial<Record<ObjectParam, number>>): MusicObject {
  const out: MusicObject = { ...base }
  for (const p of OBJECT_PARAMS) {
    const n = lanes[p]
    if (n === undefined) continue
    const r = OBJECT_RANGES[p]
    const c = n < 0 ? 0 : n > 1 ? 1 : Number.isFinite(n) ? n : 0
    out[p] = r.min + (r.max - r.min) * c
  }
  return out
}

export type ObjectRenderPlan =
  | { active: false }
  | { active: true; format: SurroundPanFormat; matrices: Map<string, SurroundPanMatrix> }

/**
 * The stereo gate: no objects, or a mono / stereo / unset master, means no object stage is loaded at all (the existing
 * path stays bit-identical). `channelsOf` gives each feeding track's channel count; unknown tracks are skipped.
 */
export function planObjectRender(masterFormat: BusFormatId | undefined, section: ObjectAudioSection | undefined, channelsOf: (trackId: string) => 1 | 2 | undefined): ObjectRenderPlan {
  if (!section || section.objects.length === 0 || !surroundPanApplies(masterFormat)) return { active: false }
  const matrices = new Map<string, SurroundPanMatrix>()
  for (const o of section.objects) {
    const ch = channelsOf(o.trackId)
    if (ch === undefined) continue
    matrices.set(o.id, objectMatrix(masterFormat, o, ch))
  }
  return matrices.size === 0 ? { active: false } : { active: true, format: masterFormat, matrices }
}
