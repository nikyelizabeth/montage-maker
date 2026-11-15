/**
 * Strip thumbnails: the small drawing on each built-in insert row of a mixer strip, made from the insert's own parameters
 * (no audio, no engine reading). EQ: the frequency response the engine applies (shared eqCurve maths, same as the editor),
 * 20 Hz..20 kHz on a log axis, +-18 dB. Compressor / gate / limiter: the static transfer curve, -60..0 dB in and out.
 * A mid/side processor carries a "Mid" / "Side" tag, so a strip shows at a glance which part it works on.
 */
import { INSERT_PARAMS, STEREO_MODE_LABELS, fullParams, type MusicInsert } from '../audioInserts'
import { isDynamics, transferCurve } from './dynamicsCurve'
import { logFreqs, peqResponseDb } from './eqCurve'

/** Thumbnail box in SVG user units. */
export const THUMB_W = 48
export const THUMB_H = 20
/** EQ thumbnails show +-THUMB_EQ_DB dB. */
export const THUMB_EQ_DB = 18

export interface StripThumb {
  kind: 'eq' | 'dynamics'
  /** SVG path data inside 0..THUMB_W x 0..THUMB_H (y down). */
  d: string
  /** Zero-dB line (EQ) or the unity diagonal (dynamics), for the reference stroke. */
  ref: string
  /** 'Mid only' / 'Side only' when the insert processes one part of a mid/side pair; null for stereo. */
  part: string | null
  /** Corner for the mid/side tag: bottom-right unless the curve runs through that corner (e.g. an EQ low-pass end). */
  tagCorner: TagCorner
  /** Short words for assistive technology ("EQ curve", "compressor curve, side only"). */
  label: string
}

const r1 = (v: number): string => String(Math.round(v * 10) / 10)

export type TagCorner = 'bottom-right' | 'top-right'
/** Size of the "M" / "S" tag box in thumbnail units (the SVG is drawn 1:1 in CSS pixels). */
export const THUMB_TAG_W = 10
export const THUMB_TAG_H = 11

/**
 * Where the mid/side tag goes so it does not hide the curve: count the curve points under each right-hand corner box and
 * take the one with fewer; a tie keeps bottom-right (the usual place, where compressor and gate curves never end).
 */
export function tagCorner(pts: readonly (readonly [number, number])[]): TagCorner {
  const right = pts.filter(([x]) => x >= THUMB_W - THUMB_TAG_W)
  const bottom = right.filter(([, y]) => y >= THUMB_H - THUMB_TAG_H).length
  const top = right.filter(([, y]) => y <= THUMB_TAG_H).length
  return top < bottom ? 'top-right' : 'bottom-right'
}

/** The stereo mode label of an insert that has one and is not stereo, else null. */
export function stereoPart(ins: Pick<MusicInsert, 'type' | 'params'>): string | null {
  const i = INSERT_PARAMS[ins.type].findIndex((p) => p.key === 'stereoMode')
  if (i < 0) return null
  const v = fullParams(ins.type, ins.params)[i]
  return v === 1 || v === 2 ? STEREO_MODE_LABELS[v] : null
}

/** Thumbnail of a built-in insert, or null for types without one (delay, reverb, modulation, ...). */
export function stripThumb(ins: Pick<MusicInsert, 'type' | 'params'>, rate = 48000, points = 49): StripThumb | null {
  const part = stereoPart(ins)
  const tail = part ? `, ${part.toLowerCase()}` : ''
  const path = (pts: [number, number][]): string => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${r1(x)} ${r1(y)}`).join(' ')
  if (ins.type === 'parametricEq') {
    const p = fullParams(ins.type, ins.params)
    const fs = logFreqs(points)
    const y = (db: number): number => THUMB_H / 2 - (Math.max(-THUMB_EQ_DB, Math.min(THUMB_EQ_DB, db)) / THUMB_EQ_DB) * (THUMB_H / 2)
    const pts = fs.map((f, i): [number, number] => [(i / (fs.length - 1)) * THUMB_W, y(peqResponseDb(p, f, rate))])
    return { kind: 'eq', d: path(pts), ref: `M0 ${THUMB_H / 2} L${THUMB_W} ${THUMB_H / 2}`, part, tagCorner: tagCorner(pts), label: `EQ curve${tail}` }
  }
  if (isDynamics(ins.type)) {
    const c = transferCurve(ins.type, ins.params, -60, 0, points)
    const x = (db: number): number => ((db + 60) / 60) * THUMB_W
    const y = (db: number): number => THUMB_H - ((Math.max(-60, Math.min(0, db)) + 60) / 60) * THUMB_H
    const pts = c.map((pt): [number, number] => [x(pt.inDb), y(pt.outDb)])
    const name = ins.type === 'compressor' ? 'Compressor' : ins.type === 'gate' ? 'Gate' : 'Limiter'
    return { kind: 'dynamics', d: path(pts), ref: `M0 ${THUMB_H} L${THUMB_W} 0`, part, tagCorner: tagCorner(pts), label: `${name} curve${tail}` }
  }
  return null
}
