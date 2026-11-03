import type { Scene } from './montage/model'
import { isProtectedPath } from './library'
import type { MediaItem, Project } from './types'

/** Width in px of a Storyboard scene picture. */
export const SCENE_CAPTURE_W = 320

/**
 * Time (montage seconds) at which a scene's picture is taken: the middle of the scene, kept inside its
 * frames. Zero-length or invalid scenes give their start; never NaN.
 */
export function sceneMidTime(scene: Pick<Scene, 'start' | 'duration'>, fps: number): number {
  const start = Number.isFinite(scene.start) ? Math.max(0, scene.start) : 0
  const d = Number.isFinite(scene.duration) ? scene.duration : 0
  if (d <= 0) return start
  const f = fps > 0 ? fps : 30
  const mid = start + d / 2
  // Stay one frame before the end, so the next scene (or the end of the montage) never shows.
  const last = start + Math.max(0, d - 1 / f)
  return Math.max(start, Math.min(mid, last))
}

/** Media ids a scene's clips (and its panels' texts/overlays through layerMedia) use. */
function sceneMediaIds(scene: Scene): Set<string> {
  const ids = new Set<string>()
  for (const p of scene.panels) for (const c of p.clips) if (c.sourceId) ids.add(c.sourceId)
  return ids
}

/**
 * Cache key of a scene's picture: everything that decides what the preview draws at its middle.
 * Edits to other scenes, music or unrelated settings leave it unchanged.
 */
export function sceneCaptureKey(project: Project, scene: Scene): string {
  const a = project.arrangement
  const end = scene.start + scene.duration
  const touches = (t: { scene?: string; start: number; span?: number; duration?: number }): boolean => {
    if (t.scene) return t.scene === scene.id
    const len = t.span ?? t.duration
    return t.start < end && (len === undefined || t.start + len > scene.start)
  }
  const ids = sceneMediaIds(scene)
  const layers = (a.layers ?? []).filter(touches)
  for (const l of layers) if (l.sourceId) ids.add(l.sourceId)
  const texts = (a.texts ?? []).filter(touches)
  const media: MediaItem[] = [...project.media, ...(project.layerMedia ?? [])].filter((m) => ids.has(m.id))
  return JSON.stringify([
    project.render,
    project.panels,
    a.fx ?? null,
    a.stretchFill ?? null,
    project.fonts?.map((f) => f.family) ?? null,
    scene,
    layers,
    texts,
    media
  ])
}

/** True when any media the scene's picture draws lives in a protected folder (held in memory only). */
export function sceneCaptureProtected(project: Project, scene: Scene): boolean {
  const ids = sceneMediaIds(scene)
  for (const l of project.arrangement.layers ?? []) if (l.sourceId && (l.scene ? l.scene === scene.id : true)) ids.add(l.sourceId)
  return [...project.media, ...(project.layerMedia ?? [])].some((m) => ids.has(m.id) && isProtectedPath(m.path))
}
