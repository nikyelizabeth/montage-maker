/**
 * MX-5 stereo width (reference maths). Width is a mid/side scale per channel: 0 = mono (side removed), 1 = unchanged,
 * 2 = side doubled (100 % = unity). The mid component is never changed, so a mono source stays identical at any width
 * and the level of the mid signal is preserved. Polarity (phase invert) is a sign flip on both channels, applied before
 * the width scale. The native audio service (native/audio-service) must reproduce these results sample for sample;
 * test/stereoWidth.test.ts holds the fixtures it is checked against. Not yet part of the project format (see the MX-5 notes).
 */

export const WIDTH_MIN = 0
export const WIDTH_MAX = 2
export const WIDTH_DEFAULT = 1

/** Why a width is not acceptable (null: fine). Out-of-range values are refused, never clamped silently. */
export function widthProblem(width: unknown): string | null {
  if (typeof width !== 'number' || !Number.isFinite(width)) return 'width is not a number'
  if (width < WIDTH_MIN || width > WIDTH_MAX) return `width must be between ${WIDTH_MIN} and ${WIDTH_MAX}`
  return null
}

/** One stereo frame through polarity and width. `invert` flips both channels; `width` scales the side component. */
export function applyStereoWidth(left: number, right: number, width: number, invert = false): [number, number] {
  const sign = invert ? -1 : 1
  const l = sign * left
  const r = sign * right
  const mid = 0.5 * (l + r)
  const side = 0.5 * (l - r) * width
  return [mid + side, mid - side]
}

/** Applies `applyStereoWidth` to two equal-length channel buffers; returns new arrays (inputs are not modified). */
export function widthBuffers(left: Float32Array, right: Float32Array, width: number, invert = false): [Float32Array, Float32Array] {
  if (left.length !== right.length) throw new Error('channel lengths differ')
  const outL = new Float32Array(left.length)
  const outR = new Float32Array(right.length)
  for (let i = 0; i < left.length; i++) {
    const [l, r] = applyStereoWidth(left[i], right[i], width, invert)
    outL[i] = l
    outR[i] = r
  }
  return [outL, outR]
}
