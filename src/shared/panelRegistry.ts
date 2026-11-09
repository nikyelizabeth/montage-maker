/**
 * Panel registry (UX-extensible-ui-architecture cp4). One descriptor per dockable panel: id, title, default dock region, minimum
 * size, pop-out capability and the studios it belongs to. Pure data derived from the existing workspace tables (`workspace.ts`,
 * `advancedLayout.ts`), so behaviour is unchanged; a new studio calls `registerPanel` instead of editing several switch statements.
 * Saved layouts are keyed per studio and per profile with `layoutKey`.
 */
import { BOTTOM_MIN, CENTER_MIN, SIDE_MIN, type LayoutRegion } from './advancedLayout'
import { PANELS, PANEL_SECTIONS, PANEL_TITLES, VIEW_READY, type PanelId } from './workspace'

export interface PanelDescriptor {
  id: string
  title: string
  dock: LayoutRegion
  minSize: { width: number; height: number }
  /** A window of its own can show this panel. */
  popOut: boolean
  /** Sections that can be popped out on their own. */
  sections: readonly string[]
  /** Studios that offer the panel. */
  studios: readonly string[]
}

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
  pianoRoll: 'bottom'
}

const MUSIC_ONLY: readonly PanelId[] = ['arrangement', 'musicMixer', 'transport', 'pianoRoll']

function minFor(dock: LayoutRegion): { width: number; height: number } {
  if (dock === 'left' || dock === 'right') return { width: SIDE_MIN, height: BOTTOM_MIN }
  if (dock === 'bottom') return { width: CENTER_MIN, height: BOTTOM_MIN }
  return { width: CENTER_MIN, height: BOTTOM_MIN }
}

const REGISTRY = new Map<string, PanelDescriptor>()

for (const id of PANELS) {
  const dock = DEFAULT_DOCK[id]
  REGISTRY.set(id, {
    id,
    title: PANEL_TITLES[id],
    dock,
    minSize: minFor(dock),
    popOut: VIEW_READY.includes(id),
    sections: PANEL_SECTIONS[id],
    studios: MUSIC_ONLY.includes(id) ? ['music', 'combined'] : ['video', 'combined']
  })
}

/** Extension point: add or replace a panel. Returns false (nothing registered) for an empty id/title or a non-positive min size. */
export function registerPanel(d: PanelDescriptor): boolean {
  if (!d.id || !d.title || !(d.minSize.width > 0) || !(d.minSize.height > 0)) return false
  REGISTRY.set(d.id, { ...d, sections: [...d.sections], studios: [...d.studios] })
  return true
}

export const panelById = (id: string): PanelDescriptor | undefined => REGISTRY.get(id)

export const allPanels = (): PanelDescriptor[] => [...REGISTRY.values()]

/** Panels a studio offers, in registration order. */
export const panelsForStudio = (studio: string): PanelDescriptor[] => allPanels().filter((p) => p.studios.includes(studio))

/** Panels that start in a dock region for a studio. */
export const panelsInDock = (studio: string, dock: LayoutRegion): PanelDescriptor[] => panelsForStudio(studio).filter((p) => p.dock === dock)

/** Storage key of a saved layout: one per studio and per profile (profile may be absent = the default profile). */
export const layoutKey = (studio: string, profile?: string | null): string => `${studio}/${profile || 'default'}`
