/**
 * Lift / gamma / gain colour wheels for GradeSpec (COLOUR-C1).
 * Each wheel: per-channel offsets (−1..1) + master (−1..1). Identity = all zeros.
 * Display-referred; no vendor brand names.
 */

export type WheelChannels = {
  r: number
  g: number
  b: number
  master: number
}

export type GradeWheels = {
  lift: WheelChannels
  gamma: WheelChannels
  gain: WheelChannels
}

export const IDENTITY_WHEEL: Readonly<WheelChannels> = Object.freeze({ r: 0, g: 0, b: 0, master: 0 })

export const IDENTITY_WHEELS: Readonly<GradeWheels> = Object.freeze({
  lift: IDENTITY_WHEEL,
  gamma: IDENTITY_WHEEL,
  gain: IDENTITY_WHEEL
})

const clamp = (n: number, min: number, max: number): number => Math.min(max, Math.max(min, n))
const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v)

function cleanNum(v: unknown, fallback = 0): number {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v) : NaN
  if (!Number.isFinite(n)) return fallback
  return clamp(n, -1, 1)
}

export function cleanWheelChannels(raw: unknown): WheelChannels {
  const o = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
  return {
    r: cleanNum(o.r),
    g: cleanNum(o.g),
    b: cleanNum(o.b),
    master: cleanNum(o.master)
  }
}

export function cleanGradeWheels(raw: unknown): GradeWheels {
  const o = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
  return {
    lift: cleanWheelChannels(o.lift),
    gamma: cleanWheelChannels(o.gamma),
    gain: cleanWheelChannels(o.gain)
  }
}

export function identityWheels(): GradeWheels {
  return {
    lift: { r: 0, g: 0, b: 0, master: 0 },
    gamma: { r: 0, g: 0, b: 0, master: 0 },
    gain: { r: 0, g: 0, b: 0, master: 0 }
  }
}

export function isIdentityWheel(w: WheelChannels): boolean {
  return w.r === 0 && w.g === 0 && w.b === 0 && w.master === 0
}

export function isIdentityWheels(w: GradeWheels): boolean {
  return isIdentityWheel(w.lift) && isIdentityWheel(w.gamma) && isIdentityWheel(w.gain)
}

export function scaleWheelChannels(w: WheelChannels, intensity: number): WheelChannels {
  const t = clamp01(intensity)
  if (t >= 1) return { ...w }
  if (t <= 0) return { r: 0, g: 0, b: 0, master: 0 }
  return { r: w.r * t, g: w.g * t, b: w.b * t, master: w.master * t }
}

export function scaleGradeWheels(w: GradeWheels, intensity: number): GradeWheels {
  return {
    lift: scaleWheelChannels(w.lift, intensity),
    gamma: scaleWheelChannels(w.gamma, intensity),
    gain: scaleWheelChannels(w.gain, intensity)
  }
}

/**
 * Classic lift-gamma-gain on one channel (offsets from identity).
 * lift: shadow bias toward the wheel colour; gain: highlight multiply; gamma: mid power.
 */
function applyLggChannel(v: number, lift: number, gamma: number, gain: number): number {
  const L = clamp(lift, -1, 1)
  const G = 1 + clamp(gain, -1, 1)
  const power = 1 / Math.max(0.05, 1 + clamp(gamma, -0.95, 1))
  // Lift toward white in shadows when positive; toward black when negative.
  const lifted = v + L * (1 - v)
  const gained = lifted * G
  return clamp01(Math.pow(clamp01(gained), power))
}

/** Apply lift/gamma/gain wheels (master + RGB) to a display-referred sample. */
export function applyWheelsRgb01(r: number, g: number, b: number, wheels: GradeWheels): [number, number, number] {
  if (isIdentityWheels(wheels)) return [clamp01(r), clamp01(g), clamp01(b)]
  const liftR = wheels.lift.master + wheels.lift.r
  const liftG = wheels.lift.master + wheels.lift.g
  const liftB = wheels.lift.master + wheels.lift.b
  const gammaR = wheels.gamma.master + wheels.gamma.r
  const gammaG = wheels.gamma.master + wheels.gamma.g
  const gammaB = wheels.gamma.master + wheels.gamma.b
  const gainR = wheels.gain.master + wheels.gain.r
  const gainG = wheels.gain.master + wheels.gain.g
  const gainB = wheels.gain.master + wheels.gain.b
  return [
    applyLggChannel(r, liftR, gammaR, gainR),
    applyLggChannel(g, liftG, gammaG, gainG),
    applyLggChannel(b, liftB, gammaB, gainB)
  ]
}
