import { defaultPanel } from '../project'
import type { PanelConfig } from '../types'

/** Panel labels: "Panel 3" or "Panel 3 - Left" (display only; names need not be unique). */
export const PANEL_NAME_MAX = 40

/** Trims, collapses whitespace and caps the length; '' when nothing is left. */
export function cleanPanelName(raw: unknown): string {
  if (typeof raw !== 'string') return ''
  // eslint-disable-next-line no-control-regex
  return raw.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, PANEL_NAME_MAX).trim()
}

/** Sets (or clears, when empty) a panel's name on a project draft, padding the configs if needed. Used by the op and the UI. */
export function setPanelName(d: { panels: PanelConfig[] }, index: number, raw: unknown): void {
  while (d.panels.length <= index) d.panels.push(defaultPanel())
  const name = cleanPanelName(raw)
  if (name) d.panels[index].name = name
  else delete d.panels[index].name
}

/** Full label for a panel index (0-based). Used in inspector, menus and assign dialogs. */
export function panelLabel(index: number, cfg?: { name?: string } | null): string {
  const n = cleanPanelName(cfg?.name)
  return n ? `Panel ${index + 1} - ${n}` : `Panel ${index + 1}`
}

/**
 * Timeline row label for Video and Music Video (one source).
 * Unnamed panels use role names (Main / B-roll / B-roll N); a name the person set keeps `panelLabel`.
 */
export function timelinePanelLabel(index: number, cfg?: { name?: string } | null): string {
  const n = cleanPanelName(cfg?.name)
  if (n) return panelLabel(index, cfg)
  return index <= 0 ? 'Main' : index === 1 ? 'B-roll' : `B-roll ${index}`
}

/** Short label for narrow places: the name when set, else "P3". */
export function panelShort(index: number, cfg?: { name?: string } | null): string {
  const n = cleanPanelName(cfg?.name)
  return n || `P${index + 1}`
}
