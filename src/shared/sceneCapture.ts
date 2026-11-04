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
function sceneMediaIds(scene: Scene, project?: Project): Set<string> {
  const ids = new Set<string>()
  for (const p of scene.panels) for (const c of p.clips) if (c.sourceId) ids.add(c.sourceId)
  // Background media (the scene's own items and layers, and the project's background rules): every
  // media id named there counts, so a protected background is never missed.
  const found = (v: unknown): void => {
    if (v === undefined || v === null) return
    for (const m of JSON.stringify(v).matchAll(/"sourceId":"([^"]+)"/g)) ids.add(m[1])
  }
  found(scene.bg)
  found(scene.bgLayers)
  if (project) found(project.render?.effects?.background)
  return ids
}

/**
 * Cache key of a scene's picture: everything that decides what the preview draws at its middle.
 * Edits to other scenes, music or unrelated settings leave it unchanged.
 */
function sceneTouches(scene: Scene): (t: { scene?: string; start: number; span?: number; duration?: number }) => boolean {
  const end = scene.start + scene.duration
  return (t) => {
    if (t.scene) return t.scene === scene.id
    const len = t.span ?? t.duration
    return t.start < end && (len === undefined || t.start + len > scene.start)
  }
}

interface KeyMemo {
  refs: unknown[]
  key: string
}
const keyMemo = new WeakMap<Scene, KeyMemo>()
let keyComputations = 0
/** Test hook: how many keys were really computed (not served from the memo). */
export const sceneKeyComputations = (): number => keyComputations

/**
 * Memoised per scene object: the key is recomputed only when the scene or one of the project parts it
 * reads is a different object (the store replaces objects on edit), so a long Storyboard stays cheap.
 */
export function sceneCaptureKey(project: Project, scene: Scene): string {
  const a = project.arrangement
  const refs = [
    project.render,
    project.panels,
    a.fx,
    a.stretchFill,
    a.layers,
    a.texts,
    project.fonts,
    project.media,
    project.layerMedia
  ]
  const hit = keyMemo.get(scene)
  if (hit && hit.refs.length === refs.length && hit.refs.every((r, i) => r === refs[i])) return hit.key
  const key = computeSceneCaptureKey(project, scene)
  keyMemo.set(scene, { refs, key })
  return key
}

function computeSceneCaptureKey(project: Project, scene: Scene): string {
  keyComputations++
  const a = project.arrangement
  const touches = sceneTouches(scene)
  const ids = sceneMediaIds(scene, project)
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
  const ids = sceneMediaIds(scene, project)
  const touches = sceneTouches(scene)
  for (const l of (project.arrangement.layers ?? []).filter(touches)) if (l.sourceId) ids.add(l.sourceId)
  return [...project.media, ...(project.layerMedia ?? [])].some((m) => ids.has(m.id) && isProtectedPath(m.path))
}
