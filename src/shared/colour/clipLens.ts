/**
 * Clip-level LensSpec attachment (COLOUR-lens / SF-11).
 * Declaration merge keeps Owns inside colour/; old projects omit `lens` → no warp.
 */

import type { Arrangement } from '../montage/model'
import type { Timeline } from '../timeline'
import {
  cleanLensSpec,
  identityLens,
  isIdentityLens,
  lensCacheKey,
  lensSpecForSave,
  type LensSpec
} from './lensProfile'

export type WithLens = { lens?: LensSpec }

declare module '../montage/model' {
  interface ClipInstance {
    /** Optical lens correction (SF-11). Absent = identity (no warp). */
    lens?: LensSpec
  }
}

declare module '../timeline' {
  interface Clip {
    /** Copied from ClipInstance for export/preview parity (COLOUR-lens). */
    lens?: LensSpec
  }
}

export function lensOf(raw: WithLens | null | undefined): LensSpec {
  if (!raw || raw.lens == null) return identityLens()
  return cleanLensSpec(raw.lens)
}

export function hasLens(raw: WithLens | null | undefined): boolean {
  return !isIdentityLens(lensOf(raw))
}

export function setClipLens(c: WithLens, spec: LensSpec | null | undefined): void {
  if (spec == null) {
    delete c.lens
    return
  }
  const saved = lensSpecForSave(cleanLensSpec(spec))
  if (saved) c.lens = saved
  else delete c.lens
}

/** Copy lens from arrangement clips onto timeline clips (after sceneTimeline). */
export function attachLensToTimeline(a: Arrangement, sceneIndex: number, timeline: Timeline): void {
  const scene = a.scenes[sceneIndex]
  if (!scene) return
  for (const panel of scene.panels) {
    const lane = timeline.lanes.find((l) => l.panel === panel.index)
    if (!lane) continue
    const src = panel.mirrorOf === null ? panel : (scene.panels.find((q) => q.index === panel.mirrorOf) ?? panel)
    const n = Math.min(lane.clips.length, src.clips.length)
    for (let i = 0; i < n; i++) {
      const spec = lensOf(src.clips[i])
      if (isIdentityLens(spec)) delete lane.clips[i]!.lens
      else lane.clips[i]!.lens = spec
    }
  }
}

export function lensKeyPart(spec: LensSpec | null | undefined): string {
  return lensCacheKey(spec)
}
