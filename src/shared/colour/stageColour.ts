/**
 * StageColour readers (SA3 policy was types-only). Spec: docs/spec/2026-11-05-colour-policy.md.
 * 1.6.19 edit/preview defaults are display-referred Rec.709/sRGB 8-bit; linear-light is not adopted yet.
 */

import {
  HDR_PREVIEW_ALLOWED,
  type AlphaMode,
  type BitDepth,
  type Chroma,
  type ColourStage,
  type Primaries,
  type StageColour,
  type Transfer,
  type WorkingSpace
} from './policy'

const BIT_DEPTHS: ReadonlySet<BitDepth> = new Set([8, 10, 12, 16, 'float16', 'float32'])
const CHROMAS: ReadonlySet<Chroma> = new Set(['4:2:0', '4:2:2', '4:4:4'])
const TRANSFERS: ReadonlySet<Transfer> = new Set(['sdr', 'pq', 'hlg'])
const PRIMARIES: ReadonlySet<Primaries> = new Set(['rec709', 'p3', 'rec2020'])
const SPACES: ReadonlySet<WorkingSpace> = new Set(['linear-light', 'display-srgb', 'display-rgb8'])
const ALPHAS: ReadonlySet<AlphaMode> = new Set(['premultiplied', 'straight', 'none'])
const STAGES: ReadonlySet<ColourStage> = new Set(['import', 'edit', 'preview', 'playback', 'export'])

/** SDR display-referred edit/preview colour for 1.6.19 (manager decision). */
export function sdrDisplayStageColour(stage: ColourStage = 'edit'): StageColour {
  return {
    stage,
    precision: 8,
    chroma: '4:4:4',
    transfer: 'sdr',
    primaries: 'rec709',
    space: 'display-srgb',
    alpha: 'premultiplied'
  }
}

/** Default StageColour for a pipeline stage before machine detection exists. */
export function defaultStageColour(stage: ColourStage): StageColour {
  switch (stage) {
    case 'import':
      return {
        stage,
        precision: 8,
        chroma: '4:2:0',
        transfer: 'sdr',
        primaries: 'rec709',
        space: 'display-rgb8',
        alpha: 'straight'
      }
    case 'export':
      return {
        stage,
        precision: 8,
        chroma: '4:2:0',
        transfer: 'sdr',
        primaries: 'rec709',
        space: 'display-srgb',
        alpha: 'none'
      }
    case 'preview':
    case 'playback':
    case 'edit':
    default:
      return sdrDisplayStageColour(stage)
  }
}

function pick<T>(raw: unknown, allowed: ReadonlySet<T>, fallback: T): T {
  return allowed.has(raw as T) ? (raw as T) : fallback
}

/**
 * Parse hostile JSON into StageColour, or null if unusable.
 * Missing fields fall back to `base` (defaults to SDR edit).
 */
export function cleanStageColour(raw: unknown, base: StageColour = sdrDisplayStageColour('edit')): StageColour | null {
  if (raw == null || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>
  const stage = pick(o.stage, STAGES, base.stage)
  return {
    stage,
    precision: pick(o.precision, BIT_DEPTHS, base.precision),
    chroma: pick(o.chroma, CHROMAS, base.chroma),
    transfer: pick(o.transfer, TRANSFERS, base.transfer),
    primaries: pick(o.primaries, PRIMARIES, base.primaries),
    space: pick(o.space, SPACES, base.space),
    alpha: pick(o.alpha, ALPHAS, base.alpha)
  }
}

/** Always returns a StageColour (identity/default on garbage). */
export function readStageColour(raw: unknown, fallback: StageColour = sdrDisplayStageColour('edit')): StageColour {
  return cleanStageColour(raw, fallback) ?? fallback
}

/** Whether HDR preview is allowed by policy (today: false). */
export const hdrPreviewAllowed = (): boolean => HDR_PREVIEW_ALLOWED
