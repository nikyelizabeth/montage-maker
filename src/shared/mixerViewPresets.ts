/**
 * Custom mixer views: named snapshots of how the mixer is drawn (strip width, fader height, hidden strips, collapsed folders,
 * folded strips, the meter type and whether the loudness block shows), saved per profile and recalled in one click.
 * VIEW state only: recalling a view never changes a track, a level, the project or an export; hidden strips keep playing.
 * Strip ids that no longer exist in the open project are ignored on recall (pruneView), so a view from another project is safe.
 */
import { clampFaderHeight, pruneView, type MixerView } from './mixerView'
import { METER_MODES, type MeterMode } from './meterBridge'

export const MAX_MIXER_VIEWS = 12
export const MAX_VIEW_NAME = 40
const MAX_IDS = 512

export interface SavedMixerView {
  id: string
  name: string
  view: MixerView
  meterMode: MeterMode
  loudness: boolean
}

const ids = (v: unknown): string[] =>
  Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string' && x.length > 0 && x.length <= 200))].slice(0, MAX_IDS) : []

/** Trimmed, single-line, at most MAX_VIEW_NAME characters; empty gives null. */
export function cleanViewName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const s = raw.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_VIEW_NAME).trim()
  return s.length > 0 ? s : null
}

/** One stored view, validated; anything malformed gives null (never throws). */
export function sanitizeSavedView(v: unknown): SavedMixerView | null {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return null
  const o = v as Record<string, unknown>
  const name = cleanViewName(o['name'])
  const id = typeof o['id'] === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(o['id']) ? o['id'] : null
  const view = typeof o['view'] === 'object' && o['view'] !== null && !Array.isArray(o['view']) ? (o['view'] as Record<string, unknown>) : null
  if (!name || !id || !view) return null
  return {
    id,
    name,
    view: {
      wide: view['wide'] !== false,
      hidden: ids(view['hidden']),
      collapsed: ids(view['collapsed']),
      faderHeight: clampFaderHeight(typeof view['faderHeight'] === 'number' ? view['faderHeight'] : Number.NaN),
      folded: ids(view['folded'])
    },
    meterMode: METER_MODES.some((m) => m.id === o['meterMode']) ? (o['meterMode'] as MeterMode) : 'peakRms',
    loudness: o['loudness'] !== false
  }
}

/** The stored list, validated: malformed entries dropped, duplicate ids and names (case-insensitive) keep the first, capped. */
export function sanitizeSavedViews(v: unknown): SavedMixerView[] {
  if (!Array.isArray(v)) return []
  const out: SavedMixerView[] = []
  for (const x of v) {
    const s = sanitizeSavedView(x)
    if (!s || out.some((o) => o.id === s.id || o.name.toLowerCase() === s.name.toLowerCase())) continue
    out.push(s)
    if (out.length >= MAX_MIXER_VIEWS) break
  }
  return out
}

export type SaveViewResult = { ok: true; views: SavedMixerView[]; saved: SavedMixerView; replaced: boolean } | { ok: false; error: string }

/**
 * Saves the current view under `name`. A view with the same name (case-insensitive) is replaced in place (keeps its id and
 * position); otherwise a new one is appended, refused once MAX_MIXER_VIEWS exist.
 * `protectedProject`: views live in plain profile storage, so from a protected project only the layout is kept (width, fader
 * height, meter type, loudness block) and no strip id of that project is written.
 */
export function saveView(list: readonly SavedMixerView[], rawName: unknown, current: { view: MixerView; meterMode: MeterMode; loudness: boolean }, newId: string, protectedProject = false): SaveViewResult {
  const name = cleanViewName(rawName)
  if (!name) return { ok: false, error: 'Type a name for the view.' }
  const at = list.findIndex((v) => v.name.toLowerCase() === name.toLowerCase())
  if (at < 0 && list.length >= MAX_MIXER_VIEWS) return { ok: false, error: `At most ${MAX_MIXER_VIEWS} views: delete one first.` }
  const view = protectedProject ? { ...current.view, hidden: [], collapsed: [], folded: [] } : current.view
  const saved = sanitizeSavedView({ id: at >= 0 ? list[at]!.id : newId, name, view, meterMode: current.meterMode, loudness: current.loudness })
  if (!saved) return { ok: false, error: 'This view could not be saved.' }
  const views = at >= 0 ? list.map((v, i) => (i === at ? saved : v)) : [...list, saved]
  return { ok: true, views, saved, replaced: at >= 0 }
}

export const deleteView = (list: readonly SavedMixerView[], id: string): SavedMixerView[] => list.filter((v) => v.id !== id)

export function renameView(list: readonly SavedMixerView[], id: string, rawName: unknown): { ok: true; views: SavedMixerView[] } | { ok: false; error: string } {
  const name = cleanViewName(rawName)
  if (!name) return { ok: false, error: 'Type a name for the view.' }
  if (list.some((v) => v.id !== id && v.name.toLowerCase() === name.toLowerCase())) return { ok: false, error: `A view named "${name}" already exists.` }
  if (!list.some((v) => v.id === id)) return { ok: false, error: 'That view no longer exists.' }
  return { ok: true, views: list.map((v) => (v.id === id ? { ...v, name } : v)) }
}

/** The mixer view a saved view gives in the open project (unknown strip ids dropped). */
export const recallView = (saved: SavedMixerView, existingTrackIds: readonly string[]): MixerView => pruneView(saved.view, existingTrackIds)

const sameSet = (a: readonly string[], b: readonly string[]): boolean => a.length === b.length && a.every((x) => b.includes(x))

/** Whether the mixer currently looks exactly like a saved view (marks it as the active one in the menu). */
export function viewMatches(saved: SavedMixerView, current: { view: MixerView; meterMode: MeterMode; loudness: boolean }, existingTrackIds: readonly string[]): boolean {
  const want = recallView(saved, existingTrackIds)
  const have = pruneView(current.view, existingTrackIds)
  return want.wide === have.wide && want.faderHeight === have.faderHeight && sameSet(want.hidden, have.hidden) &&
    sameSet(want.collapsed, have.collapsed) && sameSet(want.folded, have.folded) && saved.meterMode === current.meterMode && saved.loudness === current.loudness
}

/** Ids to toggle in each list to turn `from` into `to` (the view store changes hidden/collapsed/folded one id at a time). */
export function viewToggles(from: MixerView, to: MixerView): { hidden: string[]; collapsed: string[]; folded: string[] } {
  const diff = (a: readonly string[], b: readonly string[]): string[] => [...a.filter((x) => !b.includes(x)), ...b.filter((x) => !a.includes(x))]
  return { hidden: diff(from.hidden, to.hidden), collapsed: diff(from.collapsed, to.collapsed), folded: diff(from.folded, to.folded) }
}
