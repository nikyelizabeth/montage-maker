import { normalizePanels } from '../project'
import { buildTimeline, rng, shuffle, type Clip, type Lane, type Timeline } from '../timeline'
import type { AutoLayout, MediaItem, PanelConfig, Project } from '../types'
import { musicTimeline, syncMusic } from './audio'
import { autoArrangement } from './auto'
import { backgroundOnlyMedia } from './background'
import { clipId, hashString, panelId, sceneId } from './ids'
import { clampPanels, fixedLayout } from './layouts'
import { isOutputKey, type Arrangement, type ClipInstance, type Recipe, type Scene, type ScenePanel } from './model'
import { laneOpacity } from './panelOpacity'
import { laneZ } from './panelLook'
import { laneEdges } from './panelEdges'
import { laneBg } from './panelBackground'
import { keepCards, keepOrder } from './scenes'
import { cloneAspectFocus } from './aspectReframe'
import { visualKeyframes } from './kfVisual'
import { cleanRamp } from './speed'
import { anyPictureSolo, effectiveLaneOpacity } from './trackState'

/**
 * Hash of everything generation reads. Output-only settings, file paths, names and per-item
 * filters are left out: changing them never needs a new arrangement.
 */
export function recipeHash(r: Recipe): string {
  // Unset newer settings and a switched-off auto layout leave the hash as older versions made it.
  const settings = Object.entries(r.render)
    .filter(([k, v]) => !isOutputKey(k as keyof Recipe['render']) && v != null && !(k === 'autoLayout' && !(v as AutoLayout).enabled))
    .sort(([a], [b]) => a.localeCompare(b))
  const auto = r.render.autoLayout
  const count = Math.max(r.render.layout, auto?.enabled ? clampPanels(auto.maxPanels) : 0)
  const panels = normalizePanels(r.panels, count)
    .slice(0, count)
    .map(({ fit: _f, focusX: _x, focusY: _y, gain: _g, mute: _m, solo: _s, eq: _e, name: _n, ...rest }) => rest)
  const parts: string[] = [
    JSON.stringify(settings),
    JSON.stringify(panels),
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

/**
 * Builds an arrangement from the recipe: one scene from the original timeline generator for a
 * fixed layout, or a scene sequence for automatic layouts.
 */
export function generateArrangement(r: Recipe & { arrangement?: Arrangement }, opts: GenerateOptions = {}): Arrangement {
  const b = opts.batch ?? 0
  const media = b > 0 && r.render.shuffleEachRender ? shuffle(r.media, rng(r.seed + b)) : r.media
  const a: Arrangement = r.render.autoLayout?.enabled
    ? { ...autoArrangement(media, r, r.seed + b), generatedFrom: recipeHash(r), edited: false }
    : fromTimeline(buildTimeline(media, r.audio, r.panels, r.render, r.seed + b), r, recipeHash(r))
  // Edited music, overlays, texts and title cards belong to the montage, not to the shuffle: they survive regenerating.
  const music = r.arrangement?.music
  const layers = r.arrangement?.layers
  const texts = r.arrangement?.texts
  // So do effect settings of scenes and panels (by id) and saved effect picks.
  const fx = r.arrangement?.fx
  const stretchFill = r.arrangement?.stretchFill
  const markers = r.arrangement?.markers
  const lyrics = r.arrangement?.lyrics
  const musicLocked = r.arrangement?.musicLocked
  const musicSyncLock = r.arrangement?.musicSyncLock
  const musicHidden = r.arrangement?.musicHidden
  const musicColor = r.arrangement?.musicColor
  const kept = keepCards(
    {
      ...a,
      ...(music ? { music: syncMusic(music, r.audio) } : {}),
      ...(layers?.length ? { layers } : {}),
      ...(texts?.length ? { texts } : {}),
      ...(fx ? { fx } : {}),
      ...(stretchFill ? { stretchFill } : {}),
      ...(markers?.length ? { markers } : {}),
      ...(r.arrangement?.multicam?.length ? { multicam: r.arrangement.multicam } : {}),
      ...(lyrics?.length ? { lyrics } : {}),
      ...(musicLocked ? { musicLocked: true } : {}),
      ...(musicSyncLock ? { musicSyncLock: true } : {}),
      ...(musicHidden ? { musicHidden: true } : {}),
      ...(musicColor ? { musicColor } : {})
    },
    r.arrangement
  )
  return r.arrangement ? keepScopes(kept, r.arrangement) : kept
}

/** Scene and panel effect settings, panel links, lane lock and track-state flags carried over by id. */
function keepScopes(a: Arrangement, old: Arrangement): Arrangement {
  const keepPanel = (p: { effects?: unknown; link?: unknown; locked?: boolean; syncLock?: boolean; hidden?: boolean; color?: string }): boolean =>
    !!(p.effects || p.link || p.locked || p.syncLock || p.hidden || p.color)
  const scenes = new Map(old.scenes.filter((s) => s.effects || s.panels.some(keepPanel)).map((s) => [s.id, s]))
  if (!scenes.size) return a
  return {
    ...a,
    scenes: a.scenes.map((s) => {
      const o = scenes.get(s.id)
      if (!o) return s
      const panels = new Map(o.panels.map((p) => [p.id, p]))
      return {
        ...s,
        ...(o.effects ? { effects: o.effects } : {}),
        panels: s.panels.map((p) => {
          const q = panels.get(p.id)
          if (!q || !keepPanel(q)) return p
          return {
            ...p,
            ...(q.effects ? { effects: q.effects } : {}),
            ...(q.link ? { link: q.link } : {}),
            ...(q.locked ? { locked: true } : {}),
            ...(q.syncLock ? { syncLock: true } : {}),
            ...(q.hidden ? { hidden: true } : {}),
            ...(q.color ? { color: q.color } : {})
          }
        })
      }
    })
  }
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
    layout: fixedLayout(r.render),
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

/** Optional clip properties, copied only when set. */
const clipExtras = (c: ClipInstance): Pick<Clip, 'in' | 'flip' | 'crop' | 'aspectFocus' | 'transition' | 'look' | 'dynamic' | 'kf' | 'speed' | 'ramp' | 'conform' | 'reverse' | 'freeze' | 'boomerang' | 'muteAudio' | 'disabled' | 'generator'> => ({
  ...(visualKeyframes(c.kf) ? { kf: visualKeyframes(c.kf) } : {}),
  ...(c.speed && c.speed !== 1 ? { speed: c.speed } : {}),
  ...(c.conform && c.speed && c.speed !== 1 ? { conform: true } : {}),
  ...(cleanRamp(c.ramp) && !c.freeze ? { ramp: cleanRamp(c.ramp)! } : {}),
  ...(c.reverse ? { reverse: true } : {}),
  ...(c.freeze ? { freeze: true } : {}),
  ...(c.boomerang && c.boomerang > 0 && !c.freeze && !c.reverse && !cleanRamp(c.ramp) ? { boomerang: c.boomerang } : {}),
  ...(c.muteAudio ? { muteAudio: true } : {}),
  ...(c.disabled ? { disabled: true } : {}),
  // Generators only when the clip is not disabled (disabled → black filler).
  ...(!c.disabled && c.generator ? { generator: c.generator } : {}),
  ...(c.in ? { in: c.in } : {}),
  ...(c.flip && c.flip !== 'none' ? { flip: c.flip } : {}),
  ...(c.crop ? { crop: c.crop } : {}),
  ...(c.aspectFocus ? { aspectFocus: cloneAspectFocus(c.aspectFocus)! } : {}),
  ...(c.transition ? { transition: c.transition } : {}),
  ...(c.look?.length ? { look: c.look } : {}),
  ...(c.dynamic ? { dynamic: c.dynamic } : {})
})

/** Library item for a clip's picture; disabled clips keep `sourceId` on the instance but export/preview as black. */
const clipItem = (c: ClipInstance, byId: Map<string, MediaItem>): MediaItem | null =>
  c.disabled || !c.sourceId ? null : (byId.get(c.sourceId) ?? null)

/**
 * The timeline the renderer encodes for one scene. Clips whose item has left the library become
 * black fillers. Optional `panels` (project PanelConfig list) applies mute / picture-solo to lane
 * opacity the same way Preview should (callers that omit it still honour `ScenePanel.hidden` /
 * opacity via `laneOpacity`).
 */
export function sceneTimeline(
  a: Arrangement,
  media: MediaItem[] | Map<string, MediaItem>,
  sceneIndex = 0,
  panels?: Array<PanelConfig | null | undefined>
): Timeline {
  const byId = media instanceof Map ? media : new Map(media.map((m) => [m.id, m]))
  const scene = a.scenes[sceneIndex]
  const anySolo = panels ? anyPictureSolo(panels) : false
  const lanes: Lane[] = (scene?.panels ?? []).map((p) => {
    const cfg = panels?.[p.index] ?? null
    const opacity = panels ? effectiveLaneOpacity(p, cfg, anySolo) : p.hidden ? { opacity: 0 as const } : laneOpacity(p)
    return {
      panel: p.index,
      mirrorOf: p.mirrorOf,
      flip: p.flip,
      offset: p.offset,
      length: p.length,
      clips: p.clips.map(
        (c): Clip => ({
          item: clipItem(c, byId),
          start: c.start,
          duration: c.duration,
          hold: c.hold,
          filter: c.filter,
          ...clipExtras(c)
        })
      ),
      itemCount: p.itemCount,
      passLength: p.passLength,
      ...opacity,
      ...laneZ(p),
      ...laneEdges(p),
      ...laneBg(p)
    }
  })
  return {
    lanes,
    mediaDuration: a.mediaDuration,
    audioDuration: a.audioDuration,
    videoDuration: scene?.duration ?? 0,
    unusedCount: a.unusedCount
  }
}

/**
 * The whole montage as one timeline, for overviews: with several scenes, lane i holds panel i of
 * every scene back to back (empty where a scene has fewer panels).
 */
export function montageTimeline(a: Arrangement, media: MediaItem[] | Map<string, MediaItem>, autoCrossfade = 0): Timeline {
  if (a.scenes.length <= 1) {
    const one = sceneTimeline(a, media, 0)
    if (one.lanes.every((l, i) => l.panel === i)) return one
    // A deleted panel: lane i stays panel i (empty where the panel was).
    const n = Math.max(...one.lanes.map((l) => l.panel + 1))
    const empty = (i: number): Lane => ({ panel: i, mirrorOf: null, flip: 'none', offset: 0, length: 0, clips: [], itemCount: 0, passLength: 0 })
    return { ...one, lanes: Array.from({ length: n }, (_, i) => one.lanes.find((l) => l.panel === i) ?? empty(i)) }
  }
  const byId = media instanceof Map ? media : new Map(media.map((m) => [m.id, m]))
  // Lane i is panel number i: a scene with a deleted panel leaves that lane empty there.
  const n = Math.max(...a.scenes.map((s) => Math.max(s.panels.length, ...s.panels.map((p) => p.index + 1))))
  const lanes: Lane[] = Array.from({ length: n }, (_, i) => ({
    panel: i,
    mirrorOf: null,
    flip: 'none',
    offset: 0,
    length: a.duration,
    clips: [],
    itemCount: 0,
    passLength: 0
  }))
  const counted = lanes.map(() => new Set<string>())
  for (const scene of a.scenes) {
    scene.panels.forEach((p) => {
      const i = p.index
      const src = p.mirrorOf === null ? p : (scene.panels.find((q) => q.index === p.mirrorOf) ?? p)
      for (const c of src.clips) {
        const from = c.start - p.offset
        const to = Math.min(c.start + c.duration - p.offset, scene.duration)
        if (to <= Math.max(0, from)) continue
        const start = scene.start + Math.max(0, from)
        lanes[i].clips.push({
          item: clipItem(c, byId),
          start,
          duration: scene.start + to - start,
          hold: Math.min(c.hold, scene.start + to - start),
          filter: c.filter,
          ...clipExtras(c)
        })
        if (c.sourceId && !c.disabled) counted[i].add(c.sourceId)
      }
    })
  }
  lanes.forEach((l, i) => {
    l.itemCount = counted[i].size
    l.passLength = l.clips.reduce((s, c) => s + c.duration, 0)
  })
  // Hand-edited music is as long as its clips, not its tracks.
  let audioDuration = a.audioDuration
  if (a.music) {
    const tl = musicTimeline(a.music, autoCrossfade)
    audioDuration = a.music.reduce((n, c, i) => Math.max(n, tl[i].start + c.duration), 0)
  }
  return { lanes, mediaDuration: a.mediaDuration, audioDuration, videoDuration: a.duration, unusedCount: a.unusedCount }
}

/**
 * The project for one render with some files left out. An untouched arrangement is rebuilt
 * without them (as before); a hand-edited one keeps its timing and shows black in their place.
 */
export function withoutFiles(p: Project, drop: Set<string>): Project {
  if (!drop.size) return p
  const media = p.media.filter((m) => !drop.has(m.path))
  const audio = p.audio.filter((a) => !drop.has(a.path))
  // Background files left out show the base colour (their items no longer resolve to a file).
  const bgOnly = backgroundOnlyMedia(p)
  const extra = p.layerMedia?.filter((m) => !(drop.has(m.path) && bgOnly.has(m.id)))
  const layerMedia = extra && extra.length !== p.layerMedia!.length ? (extra.length ? { layerMedia: extra } : { layerMedia: undefined }) : {}
  if (p.arrangement.edited) return { ...p, media, audio, ...layerMedia }
  const next = { ...p, media, audio, ...layerMedia }
  return { ...next, arrangement: generateArrangement(next) }
}

/** True when the arrangement no longer matches the recipe and hasn't been edited by hand. */
export function needsRegenerate(a: Arrangement, r: Recipe): boolean {
  return !a.edited && a.generatedFrom !== recipeHash(r)
}
