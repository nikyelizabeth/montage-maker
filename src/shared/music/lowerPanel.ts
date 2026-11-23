/** DAW-UI-polish cp4: pure state of the contextual lower panel (view state, never part of the project). Tabs wrap existing editors only. */
export const LOWER_TABS = ['piano', 'drums', 'keys', 'clip', 'song', 'session'] as const
export type LowerTab = (typeof LOWER_TABS)[number]
/** DAW-D12b cp3: "drums" is the drum rack step editor (DrumEditor.tsx). */
export const LOWER_LABELS: Record<LowerTab, string> = { piano: 'MIDI Editor', drums: 'Drum Rack', keys: 'Keyboard', clip: 'Clip', song: 'Song', session: 'Session' }
export const LOWER_MIN = 140
export const LOWER_MAX = 800
export const LOWER_DEFAULT = 280

export type LowerState = { open: boolean; tab: LowerTab; height: number }
export const DEFAULT_LOWER: LowerState = { open: true, tab: 'piano', height: LOWER_DEFAULT }

export const clampLowerHeight = (n: number): number => (Number.isFinite(n) ? Math.max(LOWER_MIN, Math.min(LOWER_MAX, Math.round(n))) : LOWER_DEFAULT)

export function parseLower(raw: unknown): LowerState {
  if (typeof raw !== 'object' || raw === null) return DEFAULT_LOWER
  const r = raw as Record<string, unknown>
  const tab = LOWER_TABS.find((t) => t === r['tab']) ?? DEFAULT_LOWER.tab
  return { open: r['open'] !== false, tab, height: clampLowerHeight(Number(r['height'] ?? LOWER_DEFAULT)) }
}

/** Double-clicking a clip opens the tab that edits it and expands a collapsed panel. */
export const openFor = (s: LowerState, kind: 'midi' | 'audio'): LowerState => ({ ...s, open: true, tab: kind === 'midi' ? 'piano' : 'clip' })
export const toggleOpen = (s: LowerState): LowerState => ({ ...s, open: !s.open })
export const setTab = (s: LowerState, tab: LowerTab): LowerState => ({ ...s, open: true, tab })
export const setHeight = (s: LowerState, h: number): LowerState => ({ ...s, height: clampLowerHeight(h) })

/** UX audit F11: the MIDI editor of a song with only audio tracks (or none) stays collapsed to its tab row until the user opens it. */
export const lowerAutoCollapsed = (s: LowerState, tracks: ReadonlyArray<{ type: string }>, userOpened: boolean): boolean =>
  s.open && s.tab === 'piano' && !userOpened && !tracks.some((t) => t.type !== 'audio')
