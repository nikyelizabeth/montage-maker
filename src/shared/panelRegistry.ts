/**
 * Panel registry: the LIVE source of panel facts for AdvancedView, ViewApp and main's popOut (ADR-001, G1 D3(a)).
 * One `PanelRegistration` per dockable panel: title, default region, minimum size, sections and pop-out capability. Built-ins
 * are derived from the existing workspace tables (`workspace.ts`, `advancedLayout.ts`), so behaviour is unchanged; the parity
 * test (`test/panelRegistry.test.ts`) pins popOut per panel id. Built-in entries can't be replaced, and registering a panel
 * never widens what main opens: `parseKey` still only accepts the known `PANELS`.
 */
import { BOTTOM_MIN, CENTER_MIN, ROW1_MIN, SIDE_MIN, type LayoutRegion } from './advancedLayout'
import { createRegistry, type StudioId, type ValidationError } from './studioFramework/registration'
import { validatePanel, type PanelRegistration } from './studioFramework/studio'
import { PANELS, PANEL_SECTIONS, PANEL_TITLES, VIEW_READY, type PanelId } from './workspace'

export type { PanelRegistration }

const DEFAULT_DOCK: Readonly<Record<PanelId, LayoutRegion>> = {
  library: 'left',
  preview: 'center',
  timeline: 'bottom',
  properties: 'right',
  mixer: 'bottom',
  jobs: 'bottom',
  browser: 'left',
  transport: 'bottom',
  arrangement: 'center',
  musicMixer: 'bottom',
  pianoRoll: 'bottom',
  // Floating panel (like mixer): not in the Automatic Advanced dock set; pop-out only via Edit › Undo history…
  history: 'bottom',
  // Floating list (CE-edit-index): Ctrl K / Timeline › Edit index…; pop-out via panel registry
  editIndex: 'bottom'
}

const MUSIC_ONLY: readonly PanelId[] = ['arrangement', 'musicMixer', 'transport', 'pianoRoll']

/** Minimum size per default region. The centre's height is the top-row minimum (ROW1_MIN), not the bottom's (audit §8). */
function minFor(dock: LayoutRegion): { width: number; height: number } {
  if (dock === 'left' || dock === 'right') return { width: SIDE_MIN, height: BOTTOM_MIN }
  if (dock === 'bottom') return { width: CENTER_MIN, height: BOTTOM_MIN }
  return { width: CENTER_MIN, height: ROW1_MIN }
}

const registry = createRegistry<PanelRegistration>(validatePanel)

/** Registers a panel (frozen copy). Empty array = registered; an invalid entry or an existing id is refused. */
export function registerPanel(p: PanelRegistration): ValidationError[] {
  return registry.register({ ...p, sections: Object.freeze([...(p.sections ?? [])]), minSize: Object.freeze({ ...p.minSize }) })
}

for (const id of PANELS) {
  const errs = registerPanel({
    id,
    version: 1,
    availability: { studios: MUSIC_ONLY.includes(id) ? ['music', 'combined'] : ['video', 'combined'] },
    title: PANEL_TITLES[id],
    region: DEFAULT_DOCK[id],
    minSize: minFor(DEFAULT_DOCK[id]),
    sections: PANEL_SECTIONS[id],
    popOut: VIEW_READY.includes(id) ? 'view-ready' : 'docked-only'
  })
  if (errs.length) throw new Error(`built-in panel ${id}: ${errs.map((e) => `${e.field} ${e.problem}`).join('; ')}`)
}

export const panelById = (id: string): PanelRegistration | undefined => registry.get(id)

export const allPanels = (): PanelRegistration[] => registry.list()

/** Re-validates every registered panel (unit test). */
export const validatePanels = (): ValidationError[] => registry.validateAll()

/** Panels a studio offers, in registration order. */
export const panelsForStudio = (studio: StudioId): PanelRegistration[] => registry.list({ studio })

/** Panels that start in a region for a studio. */
export const panelsInDock = (studio: StudioId, dock: LayoutRegion): PanelRegistration[] => panelsForStudio(studio).filter((p) => p.region === dock)

/** A window of its own can show this panel (was `VIEW_READY.includes`). Unknown ids: false. */
export const canPopOut = (id: string): boolean => registry.get(id)?.popOut === 'view-ready'

/** The panel's title (was `PANEL_TITLES[id]`). */
export const panelTitle = (id: PanelId): string => registry.get(id)?.title ?? PANEL_TITLES[id]

/** Sections that can pop out on their own (was `PANEL_SECTIONS[id]`). Unknown ids: none. */
export const panelSections = (id: string): readonly string[] => registry.get(id)?.sections ?? []

/** The built-in panel that owns a section id, in registration order (AdvancedView's section pop-out). */
export const panelOfSection = (section: string): PanelId | undefined =>
  PANELS.find((p) => panelSections(p).includes(section))

/** Storage key of a saved layout: one per studio and per profile (profile may be absent = the default profile). */
export const layoutKey = (studio: string, profile?: string | null): string => `${studio}/${profile || 'default'}`
