/** View state for Mixer › Tools (recorder / monitor / meters / mastering / metronome / tuner). Never project data. */
export type MixerToolsMode = 'docked' | 'undocked' | 'closed'

export type MixerToolsState = { mode: MixerToolsMode }

export const DEFAULT_MIXER_TOOLS: MixerToolsState = { mode: 'docked' }

export function parseMixerTools(raw: unknown): MixerToolsState {
  if (typeof raw !== 'object' || raw === null) return DEFAULT_MIXER_TOOLS
  const mode = (raw as Record<string, unknown>)['mode']
  if (mode === 'docked' || mode === 'undocked' || mode === 'closed') return { mode }
  return DEFAULT_MIXER_TOOLS
}

export const undockMixerTools = (s: MixerToolsState): MixerToolsState => ({ ...s, mode: 'undocked' })
export const dockMixerTools = (s: MixerToolsState): MixerToolsState => ({ ...s, mode: 'docked' })
export const closeMixerTools = (s: MixerToolsState): MixerToolsState => ({ ...s, mode: 'closed' })
export const openMixerTools = (s: MixerToolsState): MixerToolsState =>
  s.mode === 'closed' ? { mode: 'docked' } : s
