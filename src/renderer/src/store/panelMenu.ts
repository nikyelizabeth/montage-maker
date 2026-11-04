import { useSyncExternalStore } from 'react'
import type { Arrangement } from '../../../shared/montage/model'
import type { EffectCategory } from '../../../shared/montage/effects'
import { boxAtPoint, CLICK_BOX } from '../../../shared/montage/textPlace'
import { activePreview } from '../preview/active'
import { selectLayer, targetFraction } from './layers'
import { clearPanelEffects } from '../../../shared/montage/panelMenu'
import type { MediaScope } from '../../../shared/montage/panelScope'
import * as store from './project'
import { addTextInPreview } from './texts'

/**
 * Actions of the panel right-click menu that have no store function of their own (the rest call the existing ones:
 * opacity, rename, delete, layout, overlays). Each is one undo step.
 */

/** Clears a panel's own effect settings in its scene (one category, or all); one undo step. */
export function resetPanelEffects(sceneId: string, panelId: string, category: EffectCategory | undefined, panelNo: number): void {
  store.edit(category ? `Clear ${category} of panel ${panelNo}` : `Reset effects of panel ${panelNo}`, (d) => {
    clearPanelEffects(d.arrangement as unknown as Arrangement, sceneId, panelId, category)
  })
}

/** A text over one panel of a scene, in the middle of the panel, from the playhead; selected and open for typing. Returns its id ('' when the panel is gone). */
export function addTextInPanel(sceneId: string, panelIndex: number): string {
  const eng = activePreview()
  if (eng?.getState().playing) eng.pause()
  const p = store.getState().project
  const where = { target: 'panel' as const, scene: sceneId, panel: panelIndex }
  const tf = targetFraction(p, where)
  if (!tf) return ''
  const F = Math.floor((eng?.now() ?? 0) * p.render.fps + 1e-6)
  const box = boxAtPoint(tf.x + tf.w / 2, tf.y + tf.h / 2, tf, CLICK_BOX.panel)
  selectLayer(null)
  return addTextInPreview(where, box, F, tf)
}

// ---- Asking the Preview / Effects section to show something for a panel ----

export type PanelUiKind = 'replace' | 'sceneAdd' | 'addFiles' | 'effects' | 'card'
export interface PanelUiRequest {
  kind: PanelUiKind
  scene: string
  /** Recipe panel number (0-based). */
  index: number
  panel: string
  n: number
  /** When it was asked (a section that opens because of it picks it up if it is this recent). */
  at: number
}

let request: PanelUiRequest | null = null
let asked = 0
const listeners = new Set<() => void>()

/** Asks the Preview card (replace / add files) or the Effects section (panel scope) to open for a panel. */
export function requestPanelUi(kind: PanelUiKind, scene: string, index: number, panel: string): void {
  request = { kind, scene, index, panel, n: ++asked, at: Date.now() }
  for (const l of listeners) l()
}

const subscribe = (l: () => void): (() => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

export function usePanelUiRequest(): PanelUiRequest | null {
  return useSyncExternalStore(subscribe, () => request)
}

// ---- The drop chooser's last choice, kept for the session (G6) ----

let lastDrop: MediaScope | null = null
export const lastDropScope = (): MediaScope | null => lastDrop
export const rememberDropScope = (s: MediaScope): void => {
  lastDrop = s
}

// ---- "Show this panel's media in the Library": the Media list's tab follows ----

export interface MediaTabRequest {
  /** Recipe panel number (0-based). */
  panel: number
  n: number
}
let tabRequest: MediaTabRequest | null = null
let tabAsked = 0
const tabListeners = new Set<() => void>()

/** Asks the Media list to show the items assigned to a panel (its P tab). */
export function requestMediaTab(panel: number): void {
  tabRequest = { panel, n: ++tabAsked }
  for (const l of tabListeners) l()
}

export function useMediaTabRequest(): MediaTabRequest | null {
  return useSyncExternalStore(
    (l) => {
      tabListeners.add(l)
      return () => tabListeners.delete(l)
    },
    () => tabRequest
  )
}
