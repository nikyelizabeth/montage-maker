import { CHORD_TYPES, PITCH_CLASS_NAMES, isInScale, scaleLockPitch, type ChordType, type ScaleName } from './scales'

/** Pure helpers for the on-screen keyboard extras: wheels, 88-key range bar, scale display/snap, chord readout. */

export type ScaleAssist = 'off' | 'dim' | 'snap'
export const SCALE_ASSISTS: readonly ScaleAssist[] = ['off', 'dim', 'snap']
export const parseScaleAssist = (v: unknown): ScaleAssist => (v === 'dim' || v === 'snap' ? v : 'off')

export const BEND_CENTER = 8192
export const BEND_MAX = 16383
/** Wheel position -1..1 (down..up) to a 14-bit bend value; out-of-range input is clamped, NaN is centre. */
export function bendFromPosition(pos: number): number {
  if (!Number.isFinite(pos)) return BEND_CENTER
  const c = Math.max(-1, Math.min(1, pos))
  return Math.max(0, Math.min(BEND_MAX, Math.round(BEND_CENTER + c * (c < 0 ? BEND_CENTER : BEND_MAX - BEND_CENTER))))
}
/** Mod wheel position 0..1 to CC1 0..127. */
export function modFromPosition(pos: number): number {
  return Number.isFinite(pos) ? Math.max(0, Math.min(127, Math.round(pos * 127))) : 0
}

export const PIANO_LOW = 21 // A0
export const PIANO_HIGH = 108 // C8
/** Visible window [first, first+count) as fractions of the 88-key range, clamped. */
export function rangeWindow(first: number, count: number): { left: number; width: number } {
  const total = PIANO_HIGH - PIANO_LOW + 1
  const lo = Math.max(PIANO_LOW, Math.min(PIANO_HIGH, first))
  const hi = Math.max(PIANO_LOW, Math.min(PIANO_HIGH + 1, first + count))
  return { left: (lo - PIANO_LOW) / total, width: Math.max(0, hi - lo) / total }
}
/** Click fraction (0..1) along the range bar to the octave whose C starts the window nearest that point. */
export function octaveFromRangeFraction(frac: number): number {
  const f = Number.isFinite(frac) ? Math.max(0, Math.min(1, frac)) : 0.5
  const pitch = PIANO_LOW + f * (PIANO_HIGH - PIANO_LOW + 1)
  return Math.max(0, Math.min(8, Math.floor(pitch / 12) - 1))
}

export type KeyScale = { root: number; scale: ScaleName }
export const keyScaleFor = (root: number, mode: 'major' | 'minor'): KeyScale => ({ root, scale: mode === 'minor' ? 'naturalMinor' : 'major' })
export const inKey = (pitch: number, ks: KeyScale): boolean => isInScale(pitch, ks.root, ks.scale)
/** Pitch actually played: snapped to the key only in 'snap' mode. */
export const assistPitch = (pitch: number, assist: ScaleAssist, ks: KeyScale): number => (assist === 'snap' ? scaleLockPitch(pitch, ks.root, ks.scale, 'nearest') : pitch)

/** Name of the held notes as a chord (e.g. "C maj", "A min7"), or null when it is not a known chord. */
export function chordName(pitches: readonly number[]): string | null {
  const pcs = [...new Set(pitches.map(p => ((p % 12) + 12) % 12))].sort((a, b) => a - b)
  if (pcs.length < 3) return null
  const names: Partial<Record<ChordType, string>> = {
    major: 'maj', minor: 'min', diminished: 'dim', augmented: 'aug', sus2: 'sus2', sus4: 'sus4',
    dominant7: '7', major7: 'maj7', minor7: 'min7', halfDiminished7: 'm7b5'
  }
  for (const root of pcs) {
    const rel = pcs.map(p => (p - root + 12) % 12).sort((a, b) => a - b)
    for (const [type, iv] of Object.entries(CHORD_TYPES) as [ChordType, readonly number[]][]) {
      if (iv.length === rel.length && iv.every((v, i) => v === rel[i])) return `${PITCH_CLASS_NAMES[root]} ${names[type] ?? type}`
    }
  }
  return null
}

export const SCALE_ASSIST_LABEL: Record<ScaleAssist, string> = { off: 'Scale off', dim: 'Dim out-of-key', snap: 'Snap to key' }