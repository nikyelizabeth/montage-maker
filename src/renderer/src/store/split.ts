import { useSyncExternalStore } from 'react'
import { DEFAULT_SPLIT, defaultKeep, isAudioOutput, type SplitEstimateResult, type SplitSettings, type SplitSource } from '../../../shared/split'

/**
 * The Split / Trim workspace: the open file and how it is to be cut. Separate from the montage (its
 * project and export settings are never touched); kept while the app runs, never saved in a project.
 */
export interface SplitState {
  file: string | null
  source: SplitSource | null
  loading: boolean
  error: string | null
  settings: SplitSettings
  /** Text of the count and length fields as typed (they may not be numbers yet). */
  countText: string
  everyText: string
  result: SplitEstimateResult | null
  busy: boolean
  estimateError: string | null
}

let state: SplitState = {
  file: null,
  source: null,
  loading: false,
  error: null,
  settings: DEFAULT_SPLIT,
  countText: String(DEFAULT_SPLIT.count),
  everyText: '1:00',
  result: null,
  busy: false,
  estimateError: null
}
const listeners = new Set<() => void>()
const emit = (): void => {
  for (const l of listeners) l()
}
const subscribe = (l: () => void): (() => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

export const getSplit = (): SplitState => state
export const useSplit = (): SplitState => useSyncExternalStore(subscribe, getSplit)

export function patchSplit(patch: Partial<SplitState>): void {
  state = { ...state, ...patch }
  emit()
}

export function editSplit(patch: Partial<SplitSettings>): void {
  state = { ...state, settings: { ...state.settings, ...patch } }
  emit()
}

let opening = 0

/**
 * Opens a file to split. The mode, method and output carry over; markers, extracts, the range,
 * the name and the streams kept start again for the new file.
 */
export async function openSplitFile(file: string): Promise<void> {
  const mine = ++opening
  patchSplit({ file, loading: true, error: null, source: null, result: null, estimateError: null })
  const reply = await window.api.split.probe(file)
  if (mine !== opening) return
  if ('error' in reply) {
    patchSplit({ loading: false, error: reply.error })
    return
  }
  const src = reply.source
  const prev = state.settings.output
  const output = prev === 'same' || isAudioOutput(prev) || src.streams.some((s) => s.type === 'video' && !s.cover) ? prev : 'same'
  patchSplit({
    loading: false,
    source: src,
    settings: { ...state.settings, output, markers: [], ranges: [], within: null, name: '', keep: defaultKeep(src, output) }
  })
}
