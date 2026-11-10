// Populated qa:ui surface list (QA-populated-demo-projects-for-ui-review).
// Visual evidence for UIREVIEW / mockup comparisons; ids become baseline row stems:
//   populated-<id>-<theme>-<size>@<scalePct>.png

/** Every theme (nightly set): Mirage, Studio, Hardware, Light, Gray, Pink, High contrast (+ hc-light). */
export const POPULATED_THEMES = [
  { id: 'mirage', skin: 'mirage', contrast: false },
  { id: 'studio', skin: 'studio', contrast: false },
  { id: 'hardware', skin: 'hardware', contrast: false },
  { id: 'light', skin: 'light', contrast: false },
  { id: 'gray', skin: 'gray', contrast: false },
  { id: 'pink', skin: 'pink', contrast: false },
  { id: 'hc', skin: 'mirage', contrast: true },
  { id: 'hc-light', skin: 'light', contrast: true }
]

/** Required size@scale combos for populated evidence. */
export const POPULATED_COMBOS = [
  { size: '1366x768', scale: 1, tag: '1366x768@100' },
  { size: '1920x1080', scale: 1.25, tag: '1920x1080@125' }
]

/**
 * Surfaces shot against the demo fixtures.
 * `project`: which demo project to open (null = Home profile / recents only).
 * `go`: page expression returning true when the surface is showing.
 */
export const POPULATED_SURFACES = [
  { id: 'home', project: null, music: false, go: 'home' },
  { id: 'video-step1', project: 'video', music: false, go: 'video-step', step: 1 },
  { id: 'video-step2', project: 'video', music: false, go: 'video-step', step: 2 },
  { id: 'video-step3', project: 'video', music: false, go: 'video-step', step: 3 },
  { id: 'video-step4', project: 'video', music: false, go: 'video-step', step: 4 },
  { id: 'video-step5', project: 'video', music: false, go: 'video-step', step: 5 },
  { id: 'music-arrange', project: 'song', music: true, go: 'music-view', mode: 'arrange' },
  { id: 'music-mix', project: 'song', music: true, go: 'music-view', mode: 'mix' },
  { id: 'music-edit', project: 'song', music: true, go: 'music-view', mode: 'edit' },
  { id: 'music-video', project: 'combined', music: true, go: 'music-video' }
]

/** Baseline id for one surface × theme × combo. */
export function populatedBaselineId(surfaceId, themeId, comboTag) {
  return `populated-${surfaceId}-${themeId}-${comboTag}`
}

/** Planned visual row count (themes × surfaces × combos). */
export function populatedVisualCount() {
  return POPULATED_THEMES.length * POPULATED_SURFACES.length * POPULATED_COMBOS.length
}
