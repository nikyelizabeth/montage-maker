/**
 * Pure edit helpers for the Live workspace (LIVE-scenes-sources-ui cp2). Every helper returns a new set and
 * never a set that `validateLiveSceneSet` would refuse: an edit that would break a limit returns the input
 * unchanged plus a short reason, so the UI shows the reason instead of saving something invalid.
 */
import {
  LIVE_MAX_FILTERS,
  cleanLiveFilterStack,
  defaultParams,
  resolveLiveFilterOp,
  type LiveFilterOpId,
  type LiveFilterStep
} from './filters'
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
  // Browser sources never carry a URL until the user authorizes (LIVE-browser); ignore a stray ref.
  const src: LiveSource = {
    id: nextId('src', set.sources.map((s) => s.id)),
    kind,
    label: label.trim() || kind,
    ...(ref && kind !== 'browser' ? { ref } : {})
  }
  return accept(set, { ...set, sources: [...set.sources, src] })
}

/** Attach an already-authorized URL to a browser source (main has validated). */
export function setBrowserSourceUrl(set: LiveSceneSet, sourceId: string, url: string): EditResult {
  const src = set.sources.find((s) => s.id === sourceId)
  if (!src) return keep(set, 'Source not found')
  if (src.kind !== 'browser') return keep(set, 'Only browser sources can hold an authorized URL.')
  const u = url.trim()
  if (!u) return keep(set, 'Type a web address to authorize.')
  return accept(set, {
    ...set,
    sources: set.sources.map((s) => (s.id === sourceId ? { ...s, ref: u, browserUrl: u } : s))
  })
}

/** Remove a source from the set and every scene (used by browser revoke). */
export function removeSource(set: LiveSceneSet, sourceId: string): EditResult {
  if (!set.sources.some((s) => s.id === sourceId)) return keep(set, 'Source not found')
  return accept(set, {
    sources: set.sources.filter((s) => s.id !== sourceId),
    scenes: set.scenes.map((sc) => ({ ...sc, sources: sc.sources.filter((x) => x !== sourceId) }))
  })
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

const withFilters = (set: LiveSceneSet, sourceId: string, filters: LiveFilterStep[]): LiveSceneSet => ({
  ...set,
  sources: set.sources.map((s) => {
    if (s.id !== sourceId) return s
    if (filters.length === 0) {
      const { filters: _drop, ...rest } = s
      return rest
    }
    return { ...s, filters }
  })
})

/** Replace the whole filter stack (cleaned). Refuses unknown / offline-only ops. */
export function setSourceFilters(set: LiveSceneSet, sourceId: string, filters: LiveFilterStep[]): EditResult {
  if (!set.sources.some((s) => s.id === sourceId)) return keep(set, 'Source not found')
  const cleaned = cleanLiveFilterStack(filters)
  if (cleaned.length > LIVE_MAX_FILTERS) return keep(set, `At most ${LIVE_MAX_FILTERS} filters`)
  for (const step of cleaned) {
    const r = resolveLiveFilterOp(step.opId)
    if (!r.ok) return keep(set, r.reason)
  }
  return accept(set, withFilters(set, sourceId, cleaned))
}

export function addSourceFilter(set: LiveSceneSet, sourceId: string, opId: LiveFilterOpId): EditResult {
  const src = set.sources.find((s) => s.id === sourceId)
  if (!src) return keep(set, 'Source not found')
  const r = resolveLiveFilterOp(opId)
  if (!r.ok) return keep(set, r.reason)
  const cur = cleanLiveFilterStack(src.filters)
  if (cur.length >= LIVE_MAX_FILTERS) return keep(set, `At most ${LIVE_MAX_FILTERS} filters`)
  const step: LiveFilterStep = {
    id: nextId('flt', cur.map((f) => f.id)),
    opId,
    params: defaultParams(opId)
  }
  return setSourceFilters(set, sourceId, [...cur, step])
}

export function removeSourceFilter(set: LiveSceneSet, sourceId: string, filterId: string): EditResult {
  const src = set.sources.find((s) => s.id === sourceId)
  if (!src) return keep(set, 'Source not found')
  return setSourceFilters(
    set,
    sourceId,
    cleanLiveFilterStack(src.filters).filter((f) => f.id !== filterId)
  )
}

export function bypassSourceFilter(set: LiveSceneSet, sourceId: string, filterId: string, bypass: boolean): EditResult {
  const src = set.sources.find((s) => s.id === sourceId)
  if (!src) return keep(set, 'Source not found')
  return setSourceFilters(
    set,
    sourceId,
    cleanLiveFilterStack(src.filters).map((f) => (f.id === filterId ? { ...f, bypass: bypass || undefined } : f))
  )
}

/** Move filter at index `from` to index `to` (0-based). */
export function reorderSourceFilter(set: LiveSceneSet, sourceId: string, from: number, to: number): EditResult {
  const src = set.sources.find((s) => s.id === sourceId)
  if (!src) return keep(set, 'Source not found')
  const cur = cleanLiveFilterStack(src.filters)
  if (from < 0 || from >= cur.length || to < 0 || to >= cur.length) return keep(set, 'Invalid filter order')
  if (from === to) return { set, error: null }
  const next = cur.slice()
  const [row] = next.splice(from, 1)
  next.splice(to, 0, row!)
  return setSourceFilters(set, sourceId, next)
}

export function resetSourceFilters(set: LiveSceneSet, sourceId: string): EditResult {
  return setSourceFilters(set, sourceId, [])
}

export function setSourceFilterParam(
  set: LiveSceneSet,
  sourceId: string,
  filterId: string,
  paramId: string,
  value: number | string
): EditResult {
  const src = set.sources.find((s) => s.id === sourceId)
  if (!src) return keep(set, 'Source not found')
  return setSourceFilters(
    set,
    sourceId,
    cleanLiveFilterStack(src.filters).map((f) =>
      f.id !== filterId ? f : { ...f, params: { ...f.params, [paramId]: value } }
    )
  )
}
