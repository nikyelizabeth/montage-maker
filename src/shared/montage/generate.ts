import { normalizePanels } from '../project'
import { buildTimeline, rng, shuffle, type Clip, type Lane, type Timeline } from '../timeline'
import type { MediaItem, Project } from '../types'
import { clipId, hashString, panelId, sceneId } from './ids'
import { legacyLayout } from './layouts'
import { isOutputKey, type Arrangement, type Recipe, type Scene, type ScenePanel } from './model'

/**
 * Hash of everything generation reads. Output-only settings, file paths, names and per-item
 * filters are left out: changing them never needs a new arrangement.
 */
export function recipeHash(r: Recipe): string {
  const settings = Object.entries(r.render)
    .filter(([k]) => !isOutputKey(k as keyof Recipe['render']))
    .sort(([a], [b]) => a.localeCompare(b))
  const parts: string[] = [
    JSON.stringify(settings),
    JSON.stringify(normalizePanels(r.panels, r.render.layout).slice(0, r.render.layout)),
    String(r.seed),
    r.audio.map((t) => `${t.id}:${t.duration}`).join(',')
  ]
  for (const m of r.media) {
    parts.push(`${m.id}|${m.kind}|${m.naturalDuration ?? ''}|${m.durationOverride ?? ''}|${m.panels.join('.')}`)
  }
  return hashString(parts.join('\n'))
}

export interface GenerateOptions {
  /** Batch index: later videos of a batch use seed + batch, and shuffle the library if asked. */
  batch?: number
}

/** Builds an arrangement from the recipe with the original timeline generator. */
export function generateArrangement(r: Recipe, opts: GenerateOptions = {}): Arrangement {
  const b = opts.batch ?? 0
  const media = b > 0 && r.render.shuffleEachRender ? shuffle(r.media, rng(r.seed + b)) : r.media
  const t = buildTimeline(media, r.audio, r.panels, r.render, r.seed + b)
  return fromTimeline(t, r, recipeHash(r))
}

function toPanel(lane: Lane): ScenePanel {
  const id = panelId(lane.panel)
  return {
    id,
    index: lane.panel,
    mirrorOf: lane.mirrorOf,
    flip: lane.flip,
    offset: lane.offset,
    length: lane.length,
    clips: lane.clips.map((c, k) => ({
      id: clipId(id, k),
      sourceId: c.item?.id ?? null,
      start: c.start,
      duration: c.duration,
      hold: c.hold,
      filter: c.filter
    })),
    itemCount: lane.itemCount,
    passLength: lane.passLength
  }
}

function fromTimeline(t: Timeline, r: Recipe, hash: string): Arrangement {
  const scene: Scene = {
    id: sceneId(0),
    start: 0,
    duration: t.videoDuration,
    layout: legacyLayout(r.render.layout),
    panels: t.lanes.map(toPanel)
  }
  return {
    scenes: [scene],
    duration: t.videoDuration,
    mediaDuration: t.mediaDuration,
    audioDuration: t.audioDuration,
    unusedCount: t.unusedCount,
    generatedFrom: hash,
    edited: false
  }
}

/**
 * The timeline the renderer encodes for one scene. Clips whose item has left the library become
 * black fillers.
 */
export function sceneTimeline(a: Arrangement, media: MediaItem[] | Map<string, MediaItem>, sceneIndex = 0): Timeline {
  const byId = media instanceof Map ? media : new Map(media.map((m) => [m.id, m]))
  const scene = a.scenes[sceneIndex]
  const lanes: Lane[] = (scene?.panels ?? []).map((p) => ({
    panel: p.index,
    mirrorOf: p.mirrorOf,
    flip: p.flip,
    offset: p.offset,
    length: p.length,
    clips: p.clips.map(
      (c): Clip => ({
        item: c.sourceId ? (byId.get(c.sourceId) ?? null) : null,
        start: c.start,
        duration: c.duration,
        hold: c.hold,
        filter: c.filter
      })
    ),
    itemCount: p.itemCount,
    passLength: p.passLength
  }))
  return {
    lanes,
    mediaDuration: a.mediaDuration,
    audioDuration: a.audioDuration,
    videoDuration: scene?.duration ?? 0,
    unusedCount: a.unusedCount
  }
}

/**
 * The project for one render with some files left out. An untouched arrangement is rebuilt
 * without them (as before); a hand-edited one keeps its timing and shows black in their place.
 */
export function withoutFiles(p: Project, drop: Set<string>): Project {
  if (!drop.size) return p
  const media = p.media.filter((m) => !drop.has(m.path))
  const audio = p.audio.filter((a) => !drop.has(a.path))
  if (p.arrangement.edited) return { ...p, media, audio }
  const next = { ...p, media, audio }
  return { ...next, arrangement: generateArrangement(next) }
}

/** True when the arrangement no longer matches the recipe and hasn't been edited by hand. */
export function needsRegenerate(a: Arrangement, r: Recipe): boolean {
  return !a.edited && a.generatedFrom !== recipeHash(r)
}
