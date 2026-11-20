/**
 * Pure helpers extracted from main/render.ts (ARCH-complexity-main-render-ts).
 * No FFmpeg, disk, or Electron — covering tests load this module alone.
 */

/** Mix-tree partial encodes + sum groups for N events (ceil/32 tree used by describeBatch). */
export function mixTreeCounts(eventCount: number): { partials: number; sums: number } {
  const partials = Math.ceil(eventCount / 32)
  let level = partials
  let sums = 0
  while (level > 1) {
    const groups = Math.ceil(level / 32)
    sums += level % 32 === 1 ? groups - 1 : groups
    level = groups
  }
  return { partials, sums }
}

/** Frames that go into the file (full montage when no cut). */
export function batchOutFrames(montageFrames: number, cut: { f0: number; f1: number } | undefined): number {
  return cut ? cut.f1 - cut.f0 : montageFrames
}

/** Final encode mode for one describeBatch output (same rules as before extraction). */
export type BatchFinalMode = 'copy' | 'single' | 'reencode'

export function batchFinalMode(opts: {
  pictureCached: boolean
  sceneCount: number
  hasOverlays: boolean
  hasCut: boolean
  hasParts: boolean
}): BatchFinalMode {
  if (opts.pictureCached) return 'copy'
  if (opts.sceneCount === 1) return 'single'
  if (opts.hasOverlays || opts.hasCut || opts.hasParts) return 'reencode'
  return 'copy'
}

/** Whether describeBatch should plan a picture-stream file for this output. */
export function pictureStreamPlanWorthy(opts: {
  keepsPicture: boolean
  sceneCount: number
  hasOverlays: boolean
  hasCut: boolean
}): boolean {
  return opts.keepsPicture && (opts.sceneCount === 1 || opts.hasOverlays || opts.hasCut)
}

/** Picture-stream cache on for this renderBatch run (3514na guards). */
export function renderPictureStreamOn(opts: {
  keepsPicture: boolean
  onTiming: boolean
  referenceOut: boolean
  protectedWithoutPrivate: boolean
}): boolean {
  return opts.keepsPicture && !opts.onTiming && !opts.referenceOut && !opts.protectedWithoutPrivate
}

/** Cached vs new for a planned picture-stream name (null name → new, never a false remux). */
export function pictureCacheStatus(name: string | null, have: boolean): 'cached' | 'new' {
  return name && have ? 'cached' : 'new'
}

/** Versions of one picture are only for single-scene montages without equal parts. */
export function versionsAllowed(versionCount: number, split: boolean, sceneCount: number): boolean {
  return !versionCount || (!split && sceneCount === 1)
}

/**
 * A single full-frame matching clip may skip the intermediate segments and encode once from the source.
 * Not with equal parts, versions, cuts, JPEG 2000, layer media, resume, benchmark timing hooks or lane modulation.
 */
export function mayRenderDirect(o: {
  sceneCount: number
  split: boolean
  versions: number
  cut: boolean
  j2k: boolean
  skipMain: boolean
  layerMedia: boolean
  timing: boolean
  referenceOut: boolean
  laneMod: number
}): boolean {
  return o.sceneCount === 1 && !o.split && !o.versions && !o.cut && !o.j2k && !o.skipMain && !o.layerMedia && !o.timing && !o.referenceOut && !o.laneMod
}
