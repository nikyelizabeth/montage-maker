/**
 * Owned synthetic lens profiles for SF-11 (COLOUR-lens).
 * Coefficients are Mirage-authored approximations for common phone / action-cam looks —
 * not OEM factory packs, not Lensfun DB rows (Lensfun deferred 1.6.21+).
 */

import type { LensProfile } from './lensProfile'

/** Attribution lines for docs/DEPENDENCIES.md and docs/help/video/lens-profiles-ATTRIBUTION.md */
export const LENS_PROFILE_ATTRIBUTION = Object.freeze({
  owner: 'Montage Mirage',
  year: '2026',
  note:
    'Builtin lens profiles are first-party synthetic calibrations for demo/correction UX. They are not manufacturer factory profiles. User-imported JSON profiles remain user-authored. Lensfun (LGPL-3 + CC BY-SA DB) is not linked in 1.6.19.'
})

export const BUILTIN_LENS_PROFILES: readonly LensProfile[] = Object.freeze([
  {
    id: 'mm.phone-wide-mild',
    label: 'Phone wide (mild barrel)',
    kind: 'phone',
    coeffs: {
      cx: 0.5,
      cy: 0.5,
      k1: -0.12,
      k2: 0.02,
      // ca* maps like artistic chromatic strength (−1..1 → ±0.004×width px).
      caRed: -0.35,
      caBlue: 0.4,
      vignette: 0.25
    },
    licence: 'First-party Montage Mirage (synthetic)',
    provenance: 'Mirage synthetic phone-wide 2026-11-20'
  },
  {
    id: 'mm.phone-ultrawide',
    label: 'Phone ultrawide',
    kind: 'phone',
    coeffs: {
      cx: 0.5,
      cy: 0.5,
      k1: -0.22,
      k2: 0.04,
      caRed: -0.45,
      caBlue: 0.5,
      vignette: 0.35
    },
    licence: 'First-party Montage Mirage (synthetic)',
    provenance: 'Mirage synthetic phone-ultrawide 2026-11-20'
  },
  {
    id: 'mm.action-cam-fisheye',
    label: 'Action cam (fisheye-like)',
    kind: 'action-cam',
    coeffs: {
      cx: 0.5,
      cy: 0.5,
      k1: -0.35,
      k2: 0.08,
      caRed: -0.5,
      caBlue: 0.55,
      vignette: 0.2
    },
    licence: 'First-party Montage Mirage (synthetic)',
    provenance: 'Mirage synthetic action-cam 2026-11-20 (not an OEM GoPro pack)'
  }
])

const BY_ID = new Map(BUILTIN_LENS_PROFILES.map((p) => [p.id, p]))

export function builtinLensProfile(id: string): LensProfile | undefined {
  return BY_ID.get(id)
}

export function listBuiltinLensProfiles(): readonly LensProfile[] {
  return BUILTIN_LENS_PROFILES
}
