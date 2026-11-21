/**
 * Pure edit helpers for the Live workspace (LIVE-scenes-sources-ui cp2). Every helper returns a new set and
 * never a set that `validateLiveSceneSet` would refuse: an edit that would break a limit returns the input
 * unchanged plus a short reason, so the UI shows the reason instead of saving something invalid.
 */
import {
  LIVE_MAX_CAMERAS,
  LIVE_MAX_SOURCES,
  clampGainDb,
  clampSyncMs,
  validateLiveSceneSet,
  type LiveLayoutId,
  type LiveScene,
  type LiveSceneSet,
  type LiveSource,
  type LiveSourceKind
} from './scene'

export interface EditResult {
  set: LiveSceneSet
  /** Null when applied, else why nothing changed. */
  error: string | null
}

const keep = (set: LiveSceneSet, error: string): EditResult => ({ set, error })
const accept = (before: LiveSceneSet, next: LiveSceneSet): EditResult => {
  const bad = validateLiveSceneSet(next)
  return bad ? keep(before, bad) : { set: next, error: null }
}

const nextId = (prefix: string, taken: string[]): string => {
  let n = taken.length + 1
  while (taken.includes(`${prefix}${n}`)) n++
  return `${prefix}${n}`
}

export function addSource(set: LiveSceneSet, kind: LiveSourceKind, label: string, ref?: string): EditResult {
  if (set.sources.length >= LIVE_MAX_SOURCES) return keep(set, `At most ${LIVE_MAX_SOURCES} sources`)
  if (kind === 'camera' && set.sources.filter((s) => s.kind === 'camera').length >= LIVE_MAX_CAMERAS)
    return keep(set, `At most ${LIVE_MAX_CAMERAS} cameras`)
  const src: LiveSource = { id: nextId('src', set.sources.map((s) => s.id)), kind, label: label.trim() || kind, ...(ref ? { ref } : {}) }
  return accept(set, { ...set, sources: [...set.sources, src] })
}

export function setSourceAudio(set: LiveSceneSet, sourceId: string, patch: { muted?: boolean; gainDb?: number; syncMs?: number }): LiveSceneSet {
  return {
    ...set,
    sources: set.sources.map((s) =>
      s.id !== sourceId
        ? s
        : {
            ...s,
            ...(patch.muted !== undefined ? { muted: patch.muted } : {}),
            ...(patch.gainDb !== undefined ? { gainDb: clampGainDb(patch.gainDb) } : {}),
            ...(patch.syncMs !== undefined ? { syncMs: clampSyncMs(patch.syncMs) } : {})
          }
    )
  }
}

export function addScene(set: LiveSceneSet, name: string): EditResult {
  const scene: LiveScene = {
    id: nextId('scene', set.scenes.map((s) => s.id)),
    name: name.trim() || `Scene ${set.scenes.length + 1}`,
    layout: { id: 'single' },
    sources: []
  }
  return accept(set, { ...set, scenes: [...set.scenes, scene] })
}

export function renameScene(set: LiveSceneSet, sceneId: string, name: string): LiveSceneSet {
  const n = name.trim()
  if (!n) return set
  return { ...set, scenes: set.scenes.map((s) => (s.id === sceneId ? { ...s, name: n } : s)) }
}

export function removeScene(set: LiveSceneSet, sceneId: string): LiveSceneSet {
  return { ...set, scenes: set.scenes.filter((s) => s.id !== sceneId) }
}

/** Switching to a layout that shows fewer sources trims the scene's source list (kept sources stay in the set). */
export function setSceneLayout(set: LiveSceneSet, sceneId: string, layout: LiveLayoutId): EditResult {
  const cap = layout === 'single' ? 1 : layout === 'grid' ? LIVE_MAX_SOURCES : 2
  return accept(set, {
    ...set,
    scenes: set.scenes.map((s) => (s.id === sceneId ? { ...s, layout: { ...s.layout, id: layout }, sources: s.sources.slice(0, cap) } : s))
  })
}

/** Adds the source to the scene when absent, removes it when present. */
export function toggleSceneSource(set: LiveSceneSet, sceneId: string, sourceId: string): EditResult {
  return accept(set, {
    ...set,
    scenes: set.scenes.map((s) =>
      s.id !== sceneId ? s : { ...s, sources: s.sources.includes(sourceId) ? s.sources.filter((x) => x !== sourceId) : [...s.sources, sourceId] }
    )
  })
}
