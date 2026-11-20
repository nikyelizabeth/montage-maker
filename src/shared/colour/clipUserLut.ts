/**
 * Clip-level user LUT binding (COLOUR-K6).
 * Declaration merge keeps Owns inside colour/; old projects omit `userLut` → no change.
 */

import type { Arrangement } from '../montage/model'
import type { Timeline } from '../timeline'
import {
  cleanUserLutRef,
  hasUserLut,
  userLutCacheKey,
  userLutForSave,
  type UserLutRef
} from './userLut'

export type WithUserLut = { userLut?: UserLutRef }

declare module '../montage/model' {
  interface ClipInstance {
    /** Library / built-in LUT apply (COLOUR-K6). Absent = none. */
    userLut?: UserLutRef
  }
}

declare module '../timeline' {
  interface Clip {
    /** Copied from ClipInstance for export/preview (COLOUR-K6). */
    userLut?: UserLutRef
  }
}

export function userLutOf(raw: WithUserLut | null | undefined): UserLutRef {
  return cleanUserLutRef(raw?.userLut)
}

export function clipHasUserLut(raw: WithUserLut | null | undefined): boolean {
  return hasUserLut(raw?.userLut)
}

export function setClipUserLut(c: WithUserLut, ref: UserLutRef | null | undefined): void {
  const saved = userLutForSave(ref)
  if (saved) c.userLut = saved
  else delete c.userLut
}

/** Copy userLut from arrangement clips onto timeline clips (after sceneTimeline). */
export function attachUserLutsToTimeline(a: Arrangement, sceneIndex: number, timeline: Timeline): void {
  const scene = a.scenes[sceneIndex]
  if (!scene) return
  for (const panel of scene.panels) {
    const lane = timeline.lanes.find((l) => l.panel === panel.index)
    if (!lane) continue
    const src = panel.mirrorOf === null ? panel : (scene.panels.find((q) => q.index === panel.mirrorOf) ?? panel)
    const n = Math.min(lane.clips.length, src.clips.length)
    for (let i = 0; i < n; i++) {
      const ref = userLutOf(src.clips[i])
      if (!ref.id) delete lane.clips[i]!.userLut
      else lane.clips[i]!.userLut = ref
    }
  }
}

export function userLutKeyPart(ref: UserLutRef | null | undefined): string {
  return userLutCacheKey(ref)
}
