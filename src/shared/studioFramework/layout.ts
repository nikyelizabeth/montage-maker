/**
 * Studio framework: workspace regions, layout templates and layout persistence (ADR-001 §3, G1 D4(a)).
 * D4(a): NO saved-format change. `WorkspaceLayout` is an in-memory view; `legacyLayout`/`withLegacyLayout` map it to and from
 * today's `UiPrefs` (`quick`/`advanced` of the active studio, `studios[other]` for the rest). A versioned layout format is G4.
 * Persistence never writes in a decoy or locked session (`mayWrite`, shared/workspace.ts).
 */
import type { EditorMode, ModeLayout, StudioLayout, UiPrefs } from '../types'
import { mayWrite, openableKeys, type LayoutSession, type WindowKey } from '../workspace'
import type { StudioId } from './registration'

export type RegionId = 'left' | 'right' | 'bottom' | 'center' | 'lower' | (string & {})

export interface RegionSpec {
  id: RegionId
  min: number
  max: number
  default: number
  foldable: boolean
  /** Region heading (B2: the region head and its Hide/Show labels). Missing = the default panel's title. */
  title?: string
}

export type LayoutTemplateId = string

export interface LayoutTemplate {
  id: LayoutTemplateId
  regions: readonly RegionSpec[]
  /** Panel ids per region (B2: partial, a template only names the regions it has). */
  defaultPanels: Readonly<Partial<Record<RegionId, readonly string[]>>>
}

export interface RegionState {
  size: number
  hidden: boolean
}

/** In-memory layout of one studio and mode. Adapters map today's `UiPrefs` to it. */
export interface WorkspaceLayout {
  template: LayoutTemplateId
  /** Only the regions the template has (the centre has no saved size today). */
  regions: Readonly<Partial<Record<RegionId, RegionState>>>
  sections: Readonly<Record<string, boolean>>
  /** `panel[:section]` window keys, unchanged. */
  detached: readonly WindowKey[]
}

export interface LayoutPersistence {
  load(studio: StudioId, mode: EditorMode): WorkspaceLayout
  /** Returns the new prefs, or `null` when nothing may be written (decoy/locked session). */
  save(studio: StudioId, mode: EditorMode, l: WorkspaceLayout): UiPrefs | null
}

/** Template id used by the adapter for today's Advanced view grid (left / centre / right / bottom). */
export const ADVANCED_GRID: LayoutTemplateId = 'advanced-grid'

const SIDES = ['left', 'right', 'bottom'] as const

/** The `ModeLayout` a studio has in `ui`: the live one for the active studio, the saved one otherwise (undefined = never visited). */
function modeLayoutOf(ui: UiPrefs, studio: StudioId, mode: EditorMode): { layout: ModeLayout; detached: readonly string[] } | undefined {
  const active = (ui.workspaceMode ?? 'video') === studio
  if (active) return { layout: ui[mode], detached: [] }
  const saved = (ui.studios as Record<string, StudioLayout> | undefined)?.[studio]
  return saved ? { layout: saved[mode], detached: saved.detached ?? [] } : undefined
}

/** Read-only adapter: today's settings shape -> `WorkspaceLayout`. A never-visited studio reads the active layout (as switching does). */
export function legacyLayout(ui: UiPrefs, studio: StudioId, mode: EditorMode): WorkspaceLayout {
  const m = modeLayoutOf(ui, studio, mode) ?? { layout: ui[mode], detached: [] }
  const regions: Partial<Record<RegionId, RegionState>> = {}
  for (const r of SIDES) regions[r] = { size: m.layout[r], hidden: m.layout.hidden[r] }
  return { template: ADVANCED_GRID, regions, sections: { ...m.layout.sections }, detached: openableKeys(m.detached) }
}

/** Write adapter: `WorkspaceLayout` -> today's settings shape. Unknown regions are ignored (the legacy shape has no slot). */
export function withLegacyLayout(ui: UiPrefs, studio: StudioId, mode: EditorMode, l: WorkspaceLayout): UiPrefs {
  const base = modeLayoutOf(ui, studio, mode)?.layout ?? ui[mode]
  const next: ModeLayout = {
    ...base,
    sections: { ...l.sections },
    hidden: { ...base.hidden },
  }
  for (const r of SIDES) {
    const s = l.regions[r]
    if (!s) continue
    next[r] = s.size
    next.hidden[r] = s.hidden
  }
  if ((ui.workspaceMode ?? 'video') === studio) return { ...ui, [mode]: next }
  const studios = { ...(ui.studios ?? {}) } as Record<string, StudioLayout>
  const merged: StudioLayout = { ...(studios[studio] ?? { mode: ui.mode, quick: ui.quick, advanced: ui.advanced }) }
  merged[mode] = next
  const detached = openableKeys(l.detached)
  if (detached.length) merged.detached = detached
  else delete merged.detached
  studios[studio] = merged
  return { ...ui, studios: studios as UiPrefs['studios'] }
}

/** Persistence over a prefs getter/setter. `save` writes nothing (returns null) unless `mayWrite(session())`. */
export function legacyPersistence(get: () => UiPrefs, set: (ui: UiPrefs) => void, session: () => Pick<LayoutSession, 'decoy' | 'locked'>): LayoutPersistence {
  return {
    load: (studio, mode) => legacyLayout(get(), studio, mode),
    save(studio, mode, l) {
      if (!mayWrite(session())) return null
      const next = withLegacyLayout(get(), studio, mode, l)
      set(next)
      return next
    }
  }
}
