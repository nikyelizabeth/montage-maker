import { castDraft } from 'immer'
import type { AudioTrack, MediaItem, PanelConfig, RenderSettings } from '../../../shared/types'
import * as store from './project'

/**
 * The project edits that panels make (render settings, panel settings, the media and music lists). They go through the
 * store's `edit`, which in a pop-out window is routed to the editor as an intent (D3.4), so the same functions serve
 * the editor and the views.
 */
/** Undo labels for settings changes. */
export const SETTING_LABELS: Record<string, string> = {
  photoDuration: 'photo length',
  gifUseNatural: 'GIF length',
  gifDuration: 'GIF length',
  gifMinDuration: 'GIF minimum length',
  videoUseNatural: 'video length',
  videoDuration: 'video length',
  layout: 'layout',
  template: 'layout',
  autoLayout: 'automatic layout',
  gutter: 'gap',
  background: 'background',
  letterbox: 'bars',
  panelTiming: 'panel timing',
  unevenMode: 'uneven panels',
  videoEnd: 'video end',
  lengthMode: 'video length mode',
  loopAudio: 'music loop',
  audioFadeOut: 'music fade-out',
  filterMode: 'filter',
  alternateFilters: 'alternating filters',
  resolution: 'resolution',
  fps: 'frame rate',
  fitMode: 'framing',
  shuffleEachRender: 'batch shuffle',
  batchCount: 'number of videos',
  quality: 'quality',
  format: 'export format'
}

/** `label` names the undo step (e.g. the export window's goal pick: one step "Export settings"). */
export function editRender(patch: Partial<RenderSettings>, label?: string): void {
  const keys = Object.keys(patch)
  store.edit(label ?? `Change ${keys.length === 1 ? (SETTING_LABELS[keys[0]] ?? keys[0]) : 'settings'}`, (d) => Object.assign(d.render, patch), {
    coalesce: `render:${label ? `${label}:` : ''}${keys.join(',')}`
  })
}

export function editPanel(i: number, patch: Partial<PanelConfig>): void {
  store.edit(`Change panel ${i + 1}`, (d) => Object.assign(d.panels[i], patch), { coalesce: `panel:${i}:${Object.keys(patch).join(',')}` })
}

export function editMedia(label: string, fn: (list: MediaItem[]) => MediaItem[], opts?: store.EditOptions): void {
  const next = fn(store.getState().project.media)
  store.edit(label, (d) => void (d.media = castDraft(next)), opts)
}

export function editAudio(label: string, next: AudioTrack[]): void {
  store.edit(label, (d) => void (d.audio = castDraft(next)))
}
