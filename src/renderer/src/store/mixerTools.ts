import { useSyncExternalStore } from 'react'
import {
  DEFAULT_MIXER_TOOLS,
  parseMixerTools,
  type MixerToolsState
} from '../../../shared/music/mixerTools'

/** Mixer › Tools open/undock/close — per profile (localStorage), never project data. */
const KEY = 'mm.mixerTools'
const subs = new Set<() => void>()

let state: MixerToolsState = (() => {
  try {
    const raw = globalThis.localStorage?.getItem(KEY)
    return raw ? parseMixerTools(JSON.parse(raw)) : DEFAULT_MIXER_TOOLS
  } catch {
    return DEFAULT_MIXER_TOOLS
  }
})()

function persist(next: MixerToolsState): void {
  state = next
  try {
    globalThis.localStorage?.setItem(KEY, JSON.stringify(next))
  } catch {
    /* memory only */
  }
  for (const l of subs) l()
}

export function getMixerTools(): MixerToolsState {
  return state
}

export function setMixerTools(next: MixerToolsState): void {
  if (next === state || JSON.stringify(next) === JSON.stringify(state)) return
  persist(next)
}

const subscribe = (f: () => void): (() => void) => {
  subs.add(f)
  return () => {
    subs.delete(f)
  }
}

export const useMixerTools = (): MixerToolsState => useSyncExternalStore(subscribe, getMixerTools)
