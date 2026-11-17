/**
 * Accent-matched brand colours (UX-accent-matched-branding-and-avatar, SPEC section 4).
 * Pure and renderer/main independent. Only the two gradient stop colours change; shapes, angle and offsets never do.
 * Login, lock, exports, splash and app icons never call this (they always use BRAND).
 */
import { BRAND } from './designTokens'
import {
  ACCENT_COLORS,
  HIGH_CONTRAST_LIGHT_SURFACES,
  HIGH_CONTRAST_SURFACES,
  SKIN_SURFACES,
  type AccentName,
  type ThemeSkin,
  brandText,
  contrast,
  luminance,
  mix,
  skinAccentColors,
  skinBase
} from './appearance'

export interface BrandGradient {
  /** Stop colours, #rrggbb. `default` returns the house brand pair; `solid` has a === b. */
  a: string
  b: string
  mode: 'gradient' | 'solid' | 'default'
}

interface Oklch {
  L: number
  C: number
  /** Degrees, 0..360. */
  h: number
}

const lin = (v: number): number => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4))
const unlin = (v: number): number => (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055)

function hexToOklch(hex: string): Oklch {
  const r = lin(parseInt(hex.slice(1, 3), 16) / 255)
  const g = lin(parseInt(hex.slice(3, 5), 16) / 255)
  const b = lin(parseInt(hex.slice(5, 7), 16) / 255)
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  return { L, C: Math.hypot(A, B), h: ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360 }
}

/** Linear sRGB of an OKLCH colour (may be outside 0..1). */
function oklchToLinear(c: Oklch): [number, number, number] {
  const A = c.C * Math.cos((c.h * Math.PI) / 180)
  const B = c.C * Math.sin((c.h * Math.PI) / 180)
  const l = Math.pow(c.L + 0.3963377774 * A + 0.2158037573 * B, 3)
  const m = Math.pow(c.L - 0.1055613458 * A - 0.0638541728 * B, 3)
  const s = Math.pow(c.L - 0.0894841775 * A - 1.291485548 * B, 3)
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s]
}

const inGamut = (rgb: readonly number[]): boolean => rgb.every((v) => v >= -1e-4 && v <= 1 + 1e-4)

/** OKLCH to #rrggbb; chroma is reduced (bisection) until the colour fits sRGB. */
function oklchToHex(c: Oklch): string {
  let k = { ...c, L: Math.min(1, Math.max(0, c.L)) }
  if (!inGamut(oklchToLinear(k))) {
    let lo = 0
    let hi = k.C
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2
      if (inGamut(oklchToLinear({ ...k, C: mid }))) lo = mid
      else hi = mid
    }
    k = { ...k, C: lo }
  }
  const out = oklchToLinear(k).map((v) => Math.round(Math.min(1, Math.max(0, unlin(Math.min(1, Math.max(0, v))))) * 255))
  return `#${out.map((n) => n.toString(16).padStart(2, '0')).join('')}`
}

const defaultBrand = (): BrandGradient => ({ a: BRAND.pink, b: BRAND.violet, mode: 'default' })

/** Surfaces the brand sits on for a skin, with or without high contrast. */
const brandSurfaces = (skin: ThemeSkin, highContrast: boolean): { bg: string; panel: string } =>
  highContrast ? (skinBase(skin) === 'light' ? HIGH_CONTRAST_LIGHT_SURFACES : HIGH_CONTRAST_SURFACES) : SKIN_SURFACES[skin]

/** Shortest signed hue difference b - a in degrees (-180..180). */
const hueDelta = (a: number, b: number): number => ((((b - a) % 360) + 540) % 360) - 180

const A0 = hexToOklch(BRAND.pink)
const B0 = hexToOklch(BRAND.violet)
const DELTA_H = hueDelta(A0.h, B0.h)
const NUDGE_STEP = 0.02
const NUDGE_MAX = 12

/** Moves one stop's lightness (0.02 steps, at most 12) until it reads as text on both surfaces; null when it cannot. */
function nudgeStop(stop: Oklch, surfaces: readonly string[], skinIsLight: boolean): string | null {
  const dir = skinIsLight ? -1 : 1
  for (let i = 0; i <= NUDGE_MAX; i++) {
    const hex = oklchToHex({ ...stop, L: stop.L + dir * i * NUDGE_STEP })
    if (surfaces.every((s) => contrast(hex, s) >= 4.5)) return hex
  }
  return null
}

/**
 * Brand gradient stops derived from the accent for one skin (SPEC 4.2-4.4).
 * `accent` is a named accent or a custom #rrggbb. Greys, near-black/white and anything that fails the contrast gate give the
 * default brand; high contrast gives one solid colour (never a gradient).
 */
export function deriveBrandGradient(accent: AccentName | { custom: string }, skin: ThemeSkin, highContrast = false): BrandGradient {
  const custom = typeof accent === 'object'
  const fill = custom ? accent.custom.toLowerCase() : skinAccentColors(skin, accent).accent
  if (!/^#[0-9a-f]{6}$/.test(fill)) return defaultBrand()
  const { bg, panel } = brandSurfaces(skin, highContrast)

  if (highContrast) {
    if (contrast(fill, bg) >= 4.5 && contrast(fill, panel) >= 3) return { a: fill, b: fill, mode: 'solid' }
    const own = brandText(skin).pink
    const ink = contrast(BRAND.pink, bg) >= 4.5 ? BRAND.pink : own
    return { a: ink, b: ink, mode: 'solid' }
  }

  // Graphite keeps the house brand unless the user chose a chromatic custom colour.
  if (!custom && accent === 'graphite') return defaultBrand()

  let src = fill
  const y = luminance(src)
  if (y < 0.08) for (let t = 0.05; t <= 1 && luminance(src) < 0.12; t += 0.05) src = mix(fill, '#ffffff', t)
  else if (y > 0.85) for (let t = 0.05; t <= 1 && luminance(src) > 0.75; t += 0.05) src = mix(fill, '#000000', t)
  if (luminance(src) < 0.08 || luminance(src) > 0.85) return defaultBrand()

  const As = hexToOklch(src)
  let chromaA = A0.C
  let chromaB = B0.C
  if (As.C < 0.04) {
    // Near grey: hue is unreliable. Keep the master lightness with a boosted chroma, or give up.
    if (As.C < 0.01) return defaultBrand()
    chromaA = Math.min(A0.C, Math.max(0.08, As.C * 3))
    chromaB = Math.min(B0.C, Math.max(0.08, As.C * 3))
    if (chromaA < 0.04) return defaultBrand()
  }

  const isLight = skinBase(skin) === 'light'
  const a = nudgeStop({ L: A0.L, C: chromaA, h: As.h }, [bg, panel], isLight)
  const b = nudgeStop({ L: B0.L, C: chromaB, h: (As.h + DELTA_H + 360) % 360 }, [bg, panel], isLight)
  if (!a || !b) return defaultBrand()
  // Mark stroke and AI border: at least one stop 3:1 against both surfaces (implied by the 4.5:1 text gate, kept explicit).
  if (![a, b].some((s) => contrast(s, bg) >= 3 && contrast(s, panel) >= 3)) return defaultBrand()
  return { a, b, mode: 'gradient' }
}

/** True for a named accent whose theme colours exist (guards unknown stored names in callers). */
export const hasNamedAccent = (accent: string): accent is AccentName => accent in ACCENT_COLORS.dark
