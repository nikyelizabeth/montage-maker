import { applyPatches, current, enablePatches, produceWithPatches, type Draft, type Patch } from 'immer'
import { useSyncExternalStore } from 'react'
import { regenerateScenes } from '../../../shared/montage/auto'
import { reshuffle, resolvedFor, storePicks, usesPicks, type ReshuffleScope } from '../../../shared/montage/effects'
import { generateArrangement, recipeHash } from '../../../shared/montage/generate'
import { clampPanels } from '../../../shared/montage/layouts'
import { renderDefaults } from '../../../shared/montage/renderDefaults'
import { normalizePanels, newSeed } from '../../../shared/project'
import { DEFAULT_RENDER_SETTINGS, type Project, type RenderSettings } from '../../../shared/types'
import type { DomainRecord } from '../../../shared/library'
import type { HistoryLocation, HistorySnapshot, HistoryStepInfo } from '../../../shared/history'
import { adoptExportDraft, switchExportDraft } from './exportRequest'
import { editView, isEditableOther, rewritePatchPaths } from './sequenceView'
import { MAIN_SEQUENCE_ID } from '../../../shared/montage/model'

enablePatches()

/** One undoable change. Patches reference the (frozen) state, so big arrays aren't copied. */
interface Step {
  id: number
  label: string
  patches: Patch[]
  inverse: Patch[]
  /** Consecutive edits with the same key merge into one step (typing, dragging, scan pages). */
  key?: string
  /** Set by section-owned edits (`music`): the step touches only that section's data, so it can be undone on its own. */
  scope?: StepScope
  at: number
  weight: number
  /** The sequence that was active when the step was made; undo/redo switch back to it. Patches are canonical. */
  sequence: string
  /** Studio/scene/track/clip the step touched; restored after a history jump (session-only). */
  location?: HistoryLocation
}

export type StepScope = 'music'
export type { HistoryLocation, HistorySnapshot, HistoryStepInfo }

export interface ProjectState {
  /** What editors read. Equals `canonical` today; TL-sequence-tabs will publish the active sequence's view here. */
  project: Project
  /** The real saved project (primary sequence in `arrangement`). Save, autosave, replication and markSaved use this. */
  canonical: Project
  /** Renderer-only: the sequence the editors work on (MAIN_SEQUENCE_ID = the primary one). Never saved. */
  activeSequence: string
  filePath: string | null
  /** The name an unsaved project was given (suggested when it is first saved); null: "Untitled". */
  name: string | null
  /**
   * The project's own password (its wrapped key), or null. Kept outside the undo history so undo
   * can never bring back an unprotected state that would then be autosaved in the clear.
   */
  protection: DomainRecord | null
  /** False until the autosaved session (or a new project) has been loaded. */
  ready: boolean
  dirty: boolean
  undoLabel: string | null
  redoLabel: string | null
  /** Bumped by every change; lets callers tell edits apart cheaply. */
  revision: number
}

export interface EditOptions {
  /** Merge with the previous step when it has the same key and came within `COALESCE_MS` (or always for `sticky`). */
  coalesce?: string
  sticky?: boolean
  /** Bookkeeping that shouldn't be undoable (missing-file flags). */
  record?: boolean
  /** With `record: false`: doesn't make the project unsaved. */
  silent?: boolean
  /**
   * DAW-E4a2: with `record: false`: keep the stored steps instead of dropping them. Only for a change every stored step
   * stays valid against: the save refresh of plugin settings, whose music steps are whole-section replaces (`musicCommand`).
   */
  keepHistory?: boolean
  /** Marks the step as belonging to a section; merging only happens within the same scope. */
  scope?: StepScope
  /** Where this edit happened; when omitted, the registered location provider may fill it. */
  location?: HistoryLocation
}

const MAX_STEPS = 200
/** Rough cap on what the history keeps alive: patch count plus replaced array lengths. */
const MAX_WEIGHT = 2_000_000
const COALESCE_MS = 1200

export function emptyProject(settingsRender: RenderSettings): Project {
  const render = renderDefaults(settingsRender)
  const base = { media: [], audio: [], render, panels: normalizePanels([], render.layout), seed: newSeed() }
  return { version: 4, ...base, arrangement: generateArrangement(base) }
}

const initialProject = emptyProject(DEFAULT_RENDER_SETTINGS)
let state: ProjectState = {
  project: initialProject,
  canonical: initialProject,
  activeSequence: MAIN_SEQUENCE_ID,
  filePath: null,
  name: null,
  protection: null,
  ready: false,
  dirty: false,
  undoLabel: null,
  redoLabel: null,
  revision: 0
}
let past: Step[] = []
let future: Step[] = []
let nextId = 1
/** Id of the newest step when last saved; undoing or redoing back to it makes the project clean again. */
let savedId = 0
/** Unsaved changes that aren't in the history (restored dirty session, cleared history). */
let looseDirty = false
const listeners = new Set<() => void>()
const deltaListeners = new Set<(state: ProjectState, patches: Patch[] | null) => void>()

const topId = (): number => past.at(-1)?.id ?? 0

function clearHistory(): void {
  looseDirty ||= topId() !== savedId
  past = []
  future = []
  savedId = 0
}

/** The active sequence, falling back to the primary one when it is gone (removed, or undone away). */
function resolveActive(canonical: Project, wanted: string): string {
  return wanted !== MAIN_SEQUENCE_ID && isEditableOther(canonical, wanted) ? wanted : MAIN_SEQUENCE_ID
}

/**
 * `patches` take the previous canonical project to the new one (canonical space, whichever sequence is active);
 * leave them out when `patch.canonical` replaces it wholesale. `state.project` is derived: the active sequence's view.
 */
function emit(patch: Partial<Omit<ProjectState, 'project'>>, patches?: Patch[], boundary = false): void {
  refreshHistorySnap()
  const canonical = patch.canonical ?? state.canonical
  const activeSequence = resolveActive(canonical, patch.activeSequence ?? state.activeSequence)
  state = {
    ...state,
    ...patch,
    canonical,
    activeSequence,
    project: patch.canonical || activeSequence !== state.activeSequence ? editView(canonical, activeSequence) : state.project,
    dirty: looseDirty || topId() !== savedId,
    undoLabel: past.at(-1)?.label ?? null,
    redoLabel: future.at(-1)?.label ?? null,
    revision: state.revision + 1
  }
  if (boundary) documentBoundary() // State/serial are committed before any ordinary subscriber can act.
  for (const l of listeners) l()
  for (const l of deltaListeners) l(state, patch.canonical ? (patches ?? null) : [])
}

function weigh(patches: Patch[]): number {
  let w = 0
  for (const p of patches) w += 1 + (Array.isArray(p.value) ? p.value.length : 0)
  return w
}

function trimHistory(): void {
  let total = past.reduce((n, s) => n + s.weight, 0)
  while (past.length > MAX_STEPS || (total > MAX_WEIGHT && past.length > 1)) total -= past.shift()!.weight
}

/** Keeps panels in step with the layout and regenerates the arrangement when the recipe changed. */
function settle(d: Draft<Project>, primary = true): void {
  const auto = d.render.autoLayout
  const need = Math.max(d.render.layout, auto?.enabled ? clampPanels(auto.maxPanels) : 0)
  if (d.panels.length < need) d.panels = normalizePanels(current(d.panels), need)
  // The recipe generates only the primary sequence; another sequence's arrangement is never regenerated.
  if (!primary || d.arrangement.edited) return
  const now = current(d) as Project
  if (recipeHash(now) !== now.arrangement.generatedFrom) d.arrangement = generateArrangement(now) as Draft<Project['arrangement']>
}

/**
 * Random and cycling effects save what they picked, so nothing reshuffles later. Runs only when
 * the scenes or effect settings changed; the picks join the same undo step.
 */
function settlePicks(prev: Project, next: Project): readonly [Project, Patch[], Patch[]] | null {
  const a = next.arrangement
  if (a.scenes === prev.arrangement.scenes && a.fx === prev.arrangement.fx && next.render === prev.render && next.seed === prev.seed) return null
  if (!usesPicks(next)) return null
  const r = resolvedFor(next, a)
  if (!r.made.length && !r.stale.length) return null
  return produceWithPatches(next, (d) => void storePicks(d.arrangement as Project['arrangement'], r.made, r.stale))
}

/** In a view window (D3.4) edits, undo and redo go to the editor as intents; the state mirrors the editor's replica. */
export interface ViewRouter {
  edit(label: string, recipe: (d: Draft<Project>) => void, opts: EditOptions): void
  undo(): void
  redo(): void
  jumpTo?(stepId: number): void
}
let router: ViewRouter | null = null
export function setViewRouter(r: ViewRouter | null): void {
  router = r
}

/** Optional capture of studio/selection when a named step is created (registered from the UI layer). */
let locationProvider: (() => HistoryLocation | undefined) | null = null
export function setHistoryLocationProvider(fn: (() => HistoryLocation | undefined) | null): void {
  locationProvider = fn
}

/** Mirrored history list in a view window (editor keeps `past`/`future` privately). */
let viewHistory: HistorySnapshot | null = null
/** Cached snapshot for `useSyncExternalStore` (must be referentially stable between emits). */
let historySnap: HistorySnapshot = { undo: [], redo: [] }

function infoOf(s: Step): HistoryStepInfo {
  return { id: s.id, label: s.label, at: s.at, ...(s.location ? { location: s.location } : {}) }
}

function refreshHistorySnap(): void {
  historySnap = router && viewHistory
    ? { undo: viewHistory.undo.map((s) => ({ ...s })), redo: viewHistory.redo.map((s) => ({ ...s })) }
    : { undo: past.map(infoOf), redo: future.map(infoOf) }
}

/** True in a pop-out view window (edits go to the editor as intents). */
export const isViewWindow = (): boolean => router !== null

/** View windows only: takes the editor's project as this store's state (no history, nothing replicated onward). */
export function mirror(s: {
  project: Project
  filePath: string | null
  name: string | null
  dirty: boolean
  undoLabel: string | null
  redoLabel: string | null
  ready: boolean
  historyUndo?: HistoryStepInfo[]
  historyRedo?: HistoryStepInfo[]
}): void {
  viewHistory = { undo: s.historyUndo ?? [], redo: s.historyRedo ?? [] }
  refreshHistorySnap()
  state = { ...state, ...s, canonical: s.project, activeSequence: MAIN_SEQUENCE_ID, revision: state.revision + 1 }
  for (const l of listeners) l()
}

/** Named undo/redo steps for the History panel and Edit menu (session-only). Stable between emits. */
export function getHistory(): HistorySnapshot {
  return historySnap
}

export function historyStep(stepId: number): HistoryStepInfo | undefined {
  const h = getHistory()
  return h.undo.find((s) => s.id === stepId) ?? h.redo.find((s) => s.id === stepId)
}

/**
 * Makes `stepId` the tip of the undo stack (document matches the state after that step).
 * Undoes or redoes every step in between as one jump. Returns false when the id is unknown.
 */
export function jumpTo(stepId: number): boolean {
  if (router) {
    router.jumpTo?.(stepId)
    return true
  }
  const pastIdx = past.findIndex((s) => s.id === stepId)
  if (pastIdx >= 0) {
    while (past.length > pastIdx + 1) move(past, future, (s) => s.inverse)
    return true
  }
  const futureIdx = future.findIndex((s) => s.id === stepId)
  if (futureIdx >= 0) {
    const times = future.length - futureIdx
    for (let i = 0; i < times; i++) move(future, past, (s) => s.patches)
    return true
  }
  return false
}

const loadListeners = new Set<(project: Project, filePath: string | null) => void>()
let documentSerial = 0
export interface DocumentBoundary { serial: number; protectionId: string | null }
const boundaryListeners = new Set<(boundary: DocumentBoundary) => void>()
/** Ephemeral editor document lifetime; never persisted, replicated, or used as main-process authorization. */
export const getDocumentSerial = (): number => documentSerial
export function onDocumentBoundary(listener: (boundary: DocumentBoundary) => void): () => void {
  boundaryListeners.add(listener)
  return () => { boundaryListeners.delete(listener) }
}
function documentBoundary(): void {
  const boundary = { serial: documentSerial, protectionId: state.protection?.id ?? null }
  for (const listener of boundaryListeners) listener(boundary)
}
/** Called after a project is loaded (open, new, session restore): the editor closes the previous project's pop-outs. */
export function onLoad(l: (project: Project, filePath: string | null) => void): () => void {
  loadListeners.add(l)
  return () => void loadListeners.delete(l)
}

export function edit(label: string, recipe: (d: Draft<Project>) => void, opts: EditOptions = {}): void {
  if (router) {
    if (opts.record !== false) router.edit(label, recipe, opts)
    return
  }
  const active = state.activeSequence
  const primary = active === MAIN_SEQUENCE_ID
  let [next, patches, inverse] = produceWithPatches(state.project, (d) => {
    recipe(d)
    settle(d, primary)
  })
  if (!patches.length) return
  const picked = settlePicks(state.project, next)
  if (picked && picked[1].length) {
    next = picked[0]
    patches = patches.concat(picked[1])
    inverse = picked[2].concat(inverse)
  }
  // Patches were made on the view; record and emit them against the real project.
  let canonical: Project = next
  if (!primary) {
    patches = rewritePatchPaths(patches, state.canonical, active)
    inverse = rewritePatchPaths(inverse, state.canonical, active)
    canonical = applyPatches(state.canonical, patches)
  }
  if (opts.record === false) {
    // Stored steps may point into what just changed; keep them valid by dropping them.
    if (!opts.keepHistory && patches.some((p) => p.path[0] !== 'media' && p.path[0] !== 'audio')) clearHistory()
    if (!opts.silent) looseDirty = true
    emit({ canonical }, patches)
    return
  }
  const now = Date.now()
  const last = past.at(-1)
  const location = opts.location ?? locationProvider?.()
  if (opts.coalesce && last?.key === opts.coalesce && last.sequence === active && last.scope === opts.scope && (opts.sticky || now - last.at < COALESCE_MS) && !future.length) {
    last.patches = last.patches.concat(patches)
    last.inverse = inverse.concat(last.inverse)
    last.at = now
    last.weight += weigh(patches) + weigh(inverse)
    if (location) last.location = location
    if (last.id === savedId) last.id = nextId++
  } else {
    past.push({
      id: nextId++,
      label,
      patches,
      inverse,
      key: opts.coalesce,
      ...(opts.scope ? { scope: opts.scope } : {}),
      ...(location ? { location } : {}),
      at: now,
      weight: weigh(patches) + weigh(inverse),
      sequence: active
    })
  }
  future = []
  trimHistory()
  emit({ canonical }, patches)
}

function move(from: Step[], to: Step[], pick: (s: Step) => Patch[]): void {
  const step = from.pop()
  if (!step) return
  try {
    const applied = pick(step)
    const canonical = applyPatches(state.canonical, applied)
    to.push(step)
    // Undo/redo shows where the change happened.
    emit({ canonical, activeSequence: step.sequence }, applied)
  } catch {
    // A patch no longer applies (shouldn't happen); start a clean history rather than corrupt the project.
    clearHistory()
    emit({})
  }
}

/**
 * Takes back the newest step when it has key `key` (a drag or framing session cancelled with Esc),
 * leaving nothing in the history. Returns whether there was such a step.
 */
export function cancelStep(key: string): boolean {
  if (router) return false
  const last = past.at(-1)
  if (!last || last.key !== key || future.length) return false
  past.pop()
  try {
    emit({ canonical: applyPatches(state.canonical, last.inverse) }, last.inverse)
  } catch {
    clearHistory()
    emit({})
  }
  return true
}

export const undo = (): void => (router ? router.undo() : move(past, future, (s) => s.inverse))

/** The label of the newest step that belongs to `scope` (the toolbar's "Undo (Music)"), or null. */
export function scopedUndoLabel(scope: StepScope): string | null {
  for (let i = past.length - 1; i >= 0; i--) if (past[i].scope === scope) return past[i].label
  return null
}

/**
 * Undoes the newest step of `scope` even when later steps belong to another section. Safe because a scoped
 * step touches only its own section's data and other edits never touch it (workspace-lifecycle rule 4). The
 * skipped steps stay in order; the project counts as changed since the newest step isn't the saved one.
 * Returns whether a step was undone. Does nothing in a view window.
 */
export function undoScope(scope: StepScope): boolean {
  if (router) return false
  let i = past.length - 1
  while (i >= 0 && past[i].scope !== scope) i--
  if (i < 0) return false
  if (i === past.length - 1) {
    undo()
    return true
  }
  const [step] = past.splice(i, 1)
  try {
    const canonical = applyPatches(state.canonical, step.inverse)
    future.push(step)
    looseDirty = true
    emit({ canonical }, step.inverse)
  } catch {
    clearHistory()
    emit({})
  }
  return true
}
export const redo = (): void => (router ? router.redo() : move(future, past, (s) => s.patches))

/** Replaces the project (open, new, session restore). History starts fresh. */
export function load(project: Project, filePath: string | null, dirty = false, protection: DomainRecord | null = null): void {
  past = []
  future = []
  viewHistory = null
  savedId = 0
  looseDirty = dirty
  // Picks a file doesn't have saved yet are the ones it always showed (they follow from its seed).
  const picked = settlePicks({ ...project, arrangement: { ...project.arrangement, scenes: [] } }, project)
  switchExportDraft(filePath)
  documentSerial++
  emit({ canonical: picked ? picked[0] : project, activeSequence: MAIN_SEQUENCE_ID, filePath, name: null, protection, ready: true }, undefined, true)
  for (const l of loadListeners) l(state.canonical, filePath)
}

/** A new password record (protect, change, recovery) or null (removed). Not an undoable edit. */
export function setProtection(protection: DomainRecord | null, expectedSerial?: number): boolean {
  if (expectedSerial !== undefined && expectedSerial !== documentSerial) return false
  const changed = (state.protection?.id ?? null) !== (protection?.id ?? null)
  if (changed) documentSerial++
  emit({ protection }, undefined, changed)
  return true
}

/** `written` is the project that was saved; if it was edited meanwhile, only the file path is taken. */
export function markSaved(filePath: string, written: Project = state.canonical): void {
  if (written === state.canonical) {
    savedId = topId()
    looseDirty = false
  } else looseDirty = true
  adoptExportDraft(filePath)
  emit({ filePath, name: null })
}

/** An unsaved project's name (not an undoable edit); it is suggested as the file name when first saved. */
export function setName(name: string | null): void {
  emit({ name: name?.trim() || null })
}

/** Switches the sequence the editors work on (not an edit: nothing is saved or undoable). Unknown ids fall back to the primary one. */
export function setActiveSequence(id: string): void {
  if (router) return
  if (resolveActive(state.canonical, id) === state.activeSequence) return
  emit({ activeSequence: id })
}

/** Builds a fresh arrangement from the recipe, discarding hand edits (callers confirm first). */
export function regenerate(label: string, reseed = false): void {
  edit(label, (d) => {
    if (reseed) d.seed = newSeed()
    d.arrangement = generateArrangement(current(d) as Project) as Draft<Project['arrangement']>
  })
}

/** New layouts for some scenes of an automatic arrangement, keeping each scene's media and timing. */
export function regenerateSceneLayouts(ids: string[]): void {
  if (!ids.length) return
  edit(ids.length === 1 ? 'Regenerate scene' : `Regenerate ${ids.length} scenes`, (d) => {
    const p = current(d) as Project
    d.arrangement = regenerateScenes(p, p.arrangement, new Set(ids), newSeed()) as Draft<Project['arrangement']>
  })
}

/** New random and cycle effect picks inside a scope (undoable); manual settings stay. */
export function reshuffleEffects(scope: ReshuffleScope, label = 'Reshuffle effects'): void {
  edit(label, (d) => {
    const p = current(d) as Project
    const r = reshuffle(p.arrangement, p.render, p.seed, scope, newSeed())
    storePicks(d.arrangement as Project['arrangement'], r.made, r.stale)
  })
}

export const getState = (): ProjectState => state

/**
 * Like `subscribe`, but with how the project changed: the patches from the previous project to this one, `[]` when only
 * the file path, name or labels changed, or null when the project was replaced (open, new, restore) and no patches exist.
 */
export function subscribeDelta(l: (state: ProjectState, patches: Patch[] | null) => void): () => void {
  deltaListeners.add(l)
  return () => deltaListeners.delete(l)
}

export function subscribe(l: () => void): () => void {
  listeners.add(l)
  return () => listeners.delete(l)
}

export function useProjectState(): ProjectState {
  return useSyncExternalStore(subscribe, getState)
}
