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
  /** Short words for assistive technology ("EQ curve", "compressor curve, side only"). */
  label: string
}

const r1 = (v: number): string => String(Math.round(v * 10) / 10)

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
  if (ins.type === 'parametricEq') {
    const p = fullParams(ins.type, ins.params)
    const fs = logFreqs(points)
    const y = (db: number): number => THUMB_H / 2 - (Math.max(-THUMB_EQ_DB, Math.min(THUMB_EQ_DB, db)) / THUMB_EQ_DB) * (THUMB_H / 2)
    const d = fs.map((f, i) => `${i ? 'L' : 'M'}${r1((i / (fs.length - 1)) * THUMB_W)} ${r1(y(peqResponseDb(p, f, rate)))}`).join(' ')
    return { kind: 'eq', d, ref: `M0 ${THUMB_H / 2} L${THUMB_W} ${THUMB_H / 2}`, part, label: `EQ curve${tail}` }
  }
  if (isDynamics(ins.type)) {
    const c = transferCurve(ins.type, ins.params, -60, 0, points)
    const x = (db: number): number => ((db + 60) / 60) * THUMB_W
    const y = (db: number): number => THUMB_H - ((Math.max(-60, Math.min(0, db)) + 60) / 60) * THUMB_H
    const d = c.map((pt, i) => `${i ? 'L' : 'M'}${r1(x(pt.inDb))} ${r1(y(pt.outDb))}`).join(' ')
    const name = ins.type === 'compressor' ? 'Compressor' : ins.type === 'gate' ? 'Gate' : 'Limiter'
    return { kind: 'dynamics', d, ref: `M0 ${THUMB_H} L${THUMB_W} 0`, part, label: `${name} curve${tail}` }
  }
  return null
}
