import { castDraft, current } from 'immer'
import { addToPanel, movePanelItem, rebuildPanel, removeFromPanel, type PanelAdd } from '../../../shared/montage/panelAdd'
import type { Project } from '../../../shared/types'
import * as store from './project'

/** Undo key that merges the steps of one "Add files to panel" (project items now, files from disk as they are read). */
export const panelAddKey = (n: number): string => `panel-add:${n}`

const rebuildIn = (d: Project, panel: number): void => {
  const next = rebuildPanel(current(d) as Project, panel)
  if (next) d.arrangement = castDraft(next)
}

/**
 * Gives files to a panel as one undo step (or part of the step `key`). Without `rebuild` nothing
 * already placed moves; with it the panel's clips are made again from its files.
 */
export function addFilesToPanel(a: PanelAdd & { rebuild: boolean }, key?: string): void {
  store.edit(
    `Add files to panel ${a.panel + 1}`,
    (d) => {
      addToPanel(d as Project, a)
      if (a.rebuild) rebuildIn(d as Project, a.panel)
    },
    key ? { coalesce: key, sticky: true } : {}
  )
}

/** Remakes one panel's clips from its files now (one undo step, or part of step `key`). */
export function rebuildPanelNow(panel: number, key?: string): void {
  store.edit(`Rebuild panel ${panel + 1}`, (d) => rebuildIn(d as Project, panel), key ? { coalesce: key, sticky: true } : {})
}

export function removePanelItems(panel: number, ids: string[]): void {
  store.edit(`Take ${ids.length === 1 ? 'an item' : `${ids.length} items`} out of panel ${panel + 1}`, (d) => void removeFromPanel(d as Project, panel, ids))
}

export function movePanelMedia(panel: number, id: string, dir: -1 | 1): void {
  store.edit(`Reorder panel ${panel + 1}`, (d) => void movePanelItem(d as Project, panel, id, dir))
}
