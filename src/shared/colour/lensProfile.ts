/**
 * SF-11 lens correction profile + clip LensSpec (COLOUR-lens).
 * Owned/synthetic + user-import only — no Lensfun in the product binary (manager 1.6.19).
 * Artistic look `chromatic` / `vignette` FilterNames stay separate; this is optical correction.
 *
 * Model matches FFmpeg `lenscorrection` (k1/k2 radial) so preview CPU warp and export share one
 * coefficient set. TCA = per-channel k1 offsets; vignette correction uses FFmpeg vignette backward.
 */

export const LENS_SPEC_VERSION = 1 as const

/** Radial + TCA + vignette correction coefficients (identity = all zeros). */
export interface LensCoeffs {
  /** Principal point X as fraction of width (0..1; 0.5 = centre). */
  cx: number
  /** Principal point Y as fraction of height (0..1; 0.5 = centre). */
  cy: number
  /** Radial distortion k1 (FFmpeg lenscorrection; barrel typically negative when correcting). */
  k1: number
  /** Radial distortion k2. */
  k2: number
  /** Extra k1 applied to the red channel only (TCA / CA correction). */
  caRed: number
  /** Extra k1 applied to the blue channel only. */
  caBlue: number
  /** Vignette correction amount 0..1 (0 = none; uses FFmpeg vignette mode=backward). */
  vignette: number
}

export const IDENTITY_LENS_COEFFS: Readonly<LensCoeffs> = Object.freeze({
  cx: 0.5,
  cy: 0.5,
  k1: 0,
  k2: 0,
  caRed: 0,
  caBlue: 0,
  vignette: 0
})

/**
 * Builtin or user-imported profile metadata. Builtin ids live in builtinLensProfiles.ts;
 * user imports carry provenance and inline coeffs (never Lensfun DB rows in 1.6.19).
 */
export interface LensProfile {
  id: string
  label: string
  /** e.g. "phone", "action-cam", "manual", "user" */
  kind: 'phone' | 'action-cam' | 'manual' | 'user' | 'synthetic'
  coeffs: LensCoeffs
  /** Licence / attribution line for DEPENDENCIES and the attribution file. */
  licence: string
  /** Short provenance (e.g. "Mirage synthetic 2026-11-20"). */
  provenance: string
}

/** Clip-level lens correction (absent / identity = no warp). */
export interface LensSpec {
  version: typeof LENS_SPEC_VERSION
  /** Builtin or previously imported profile id; empty when purely manual. */
  profileId: string
  /** Effective coeffs (profile bake × strength, or manual). */
  coeffs: LensCoeffs
  /** Overall strength 0..1 applied to k1/k2/ca/vignette (centre stays). */
  strength: number
}

export const IDENTITY_LENS: Readonly<LensSpec> = Object.freeze({
  version: LENS_SPEC_VERSION,
  profileId: '',
  coeffs: { ...IDENTITY_LENS_COEFFS },
  strength: 1
})

const clamp = (n: number, min: number, max: number): number => Math.min(max, Math.max(min, n))

function cleanNumber(v: unknown, min: number, max: number, fallback: number): number {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v) : NaN
  if (!Number.isFinite(n)) return fallback
  return clamp(n, min, max)
}

export function cleanLensCoeffs(raw: unknown): LensCoeffs {
  const o = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
  return {
    cx: cleanNumber(o.cx, 0, 1, 0.5),
    cy: cleanNumber(o.cy, 0, 1, 0.5),
    k1: cleanNumber(o.k1, -2, 2, 0),
    k2: cleanNumber(o.k2, -2, 2, 0),
    caRed: cleanNumber(o.caRed, -1, 1, 0),
    caBlue: cleanNumber(o.caBlue, -1, 1, 0),
    vignette: cleanNumber(o.vignette, 0, 1, 0)
  }
}

/** Scale distortion/TCA/vignette by strength; keep optical centre. */
export function scaleLensCoeffs(c: LensCoeffs, strength: number): LensCoeffs {
  const s = clamp(strength, 0, 1)
  if (s >= 1) return { ...c }
  if (s <= 0) return { ...IDENTITY_LENS_COEFFS, cx: c.cx, cy: c.cy }
  return {
    cx: c.cx,
    cy: c.cy,
    k1: c.k1 * s,
    k2: c.k2 * s,
    caRed: c.caRed * s,
    caBlue: c.caBlue * s,
    vignette: c.vignette * s
  }
}

export function isIdentityLensCoeffs(c: LensCoeffs): boolean {
  return (
    c.k1 === 0 &&
    c.k2 === 0 &&
    c.caRed === 0 &&
    c.caBlue === 0 &&
    c.vignette === 0
  )
}

export function cleanLensSpec(raw: unknown): LensSpec {
  const o = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
  const strength = cleanNumber(o.strength, 0, 1, 1)
  const coeffs = cleanLensCoeffs(o.coeffs)
  const profileId = typeof o.profileId === 'string' ? o.profileId.slice(0, 128) : ''
  return {
    version: LENS_SPEC_VERSION,
    profileId,
    coeffs,
    strength
  }
}

export function identityLens(): LensSpec {
  return {
    version: LENS_SPEC_VERSION,
    profileId: '',
    coeffs: { ...IDENTITY_LENS_COEFFS },
    strength: 1
  }
}

export function isIdentityLens(spec: LensSpec | null | undefined): boolean {
  if (!spec) return true
  const s = cleanLensSpec(spec)
  if (s.strength <= 0) return true
  return isIdentityLensCoeffs(scaleLensCoeffs(s.coeffs, s.strength))
}

/** Omit identity on save so old projects stay field-free. */
export function lensSpecForSave(spec: LensSpec | null | undefined): LensSpec | undefined {
  if (!spec || isIdentityLens(spec)) return undefined
  const s = cleanLensSpec(spec)
  return {
    version: LENS_SPEC_VERSION,
    profileId: s.profileId,
    coeffs: { ...s.coeffs },
    strength: s.strength
  }
}

/** Effective coeffs after strength (for warp / FFmpeg). */
export function effectiveLensCoeffs(spec: LensSpec | null | undefined): LensCoeffs {
  if (!spec || isIdentityLens(spec)) return { ...IDENTITY_LENS_COEFFS }
  const s = cleanLensSpec(spec)
  return scaleLensCoeffs(s.coeffs, s.strength)
}

/** Segment-cache key part (empty when identity). */
export function lensCacheKey(spec: LensSpec | null | undefined): string {
  if (!spec || isIdentityLens(spec)) return ''
  const s = cleanLensSpec(spec)
  const c = scaleLensCoeffs(s.coeffs, s.strength)
  return `lens1:${s.profileId}:${c.cx.toFixed(4)}:${c.cy.toFixed(4)}:${c.k1.toFixed(5)}:${c.k2.toFixed(5)}:${c.caRed.toFixed(5)}:${c.caBlue.toFixed(5)}:${c.vignette.toFixed(4)}`
}

/**
 * Parse a user-made JSON profile (Mirage schema). Hostile input → null.
 * Expected shape: { id?, label?, kind?, coeffs, licence?, provenance? }
 */
export function parseUserLensProfile(raw: unknown): LensProfile | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>
  if (o.coeffs == null && (o.k1 != null || o.k2 != null)) {
    // Flat coeffs object allowed.
    const coeffs = cleanLensCoeffs(o)
    if (isIdentityLensCoeffs(coeffs)) return null
    const id = typeof o.id === 'string' && o.id ? o.id.slice(0, 64) : `user-${Date.now().toString(36)}`
    return {
      id,
      label: typeof o.label === 'string' && o.label ? o.label.slice(0, 80) : 'Imported lens',
      kind: 'user',
      coeffs,
      licence: typeof o.licence === 'string' ? o.licence.slice(0, 200) : 'User-authored',
      provenance: typeof o.provenance === 'string' ? o.provenance.slice(0, 200) : 'User import'
    }
  }
  if (o.coeffs == null) return null
  const coeffs = cleanLensCoeffs(o.coeffs)
  if (isIdentityLensCoeffs(coeffs)) return null
  const id = typeof o.id === 'string' && o.id ? o.id.slice(0, 64) : `user-${Date.now().toString(36)}`
  const kindRaw = typeof o.kind === 'string' ? o.kind : 'user'
  const kind: LensProfile['kind'] =
    kindRaw === 'phone' || kindRaw === 'action-cam' || kindRaw === 'manual' || kindRaw === 'synthetic'
      ? kindRaw
      : 'user'
  return {
    id,
    label: typeof o.label === 'string' && o.label ? o.label.slice(0, 80) : 'Imported lens',
    kind,
    coeffs,
    licence: typeof o.licence === 'string' ? o.licence.slice(0, 200) : 'User-authored',
    provenance: typeof o.provenance === 'string' ? o.provenance.slice(0, 200) : 'User import'
  }
}

/** Build a LensSpec from a profile + strength. */
export function lensSpecFromProfile(profile: LensProfile, strength = 1): LensSpec {
  return cleanLensSpec({
    version: LENS_SPEC_VERSION,
    profileId: profile.id,
    coeffs: profile.coeffs,
    strength
  })
}
