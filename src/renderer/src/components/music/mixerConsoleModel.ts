/**
 * MIX-v3-workspaces (Mixer V3.2 Top-30 items 9, 24, 25): console workspaces of the Mix page. A workspace is a LAYOUT over the
 * same mixer (MixerV3*.png boards): it only chooses which chrome is emphasised (channel list, large M/S/R, mix focus, a small
 * workspace panel). Switching never changes the project, a level, a route or the sound. Pure: no React, no storage.
 */

export type ConsoleId = 'mixing' | 'recording' | 'mastering' | 'live' | 'vocal'

export interface ConsoleLayout {
  id: ConsoleId
  label: string
  /** Channel list beside the strips when this workspace is picked (the user can still toggle it inside the workspace). */
  nav: boolean
  /** Large mute/solo/record buttons on every strip (Live). */
  big: boolean
  /** Mix focus: the Add row and the overview navigator step aside; Esc returns to the previous workspace (Live). */
  focus: boolean
  /** One-line hint for the switcher button title (what the workspace emphasises). */
  title: string
}

export const CONSOLES: readonly ConsoleLayout[] = [
  { id: 'mixing', label: 'Mixing', nav: false, big: false, focus: false, title: 'Mixing: the full console with sections collapsed (default)' },
  { id: 'recording', label: 'Recording', nav: false, big: false, focus: false, title: 'Recording: punch, record source and talkback beside the console' },
  { id: 'mastering', label: 'Mastering', nav: false, big: false, focus: false, title: 'Mastering: master chain, loudness and the mix/reference compare' },
  { id: 'live', label: 'Live', nav: true, big: true, focus: true, title: 'Live: large M/S/R, scenes (saved mixes), banks and mix focus' },
  { id: 'vocal', label: 'Vocal', nav: true, big: false, focus: false, title: 'Vocal: channel list, lead and doubles, and the vocal chain' },
]

/** Shown directly in the CONSOLE switcher; the rest sit under More. */
export const PRIMARY_CONSOLES: readonly ConsoleId[] = ['mixing', 'recording', 'mastering', 'live']
/** Under More: Vocal is a real destination; the others are labels only until their console exists (honest UI). */
export const MORE_CONSOLES: readonly ConsoleId[] = ['vocal']
export const LATER_CONSOLES: readonly { label: string; title: string }[] = [
  { label: 'Production', title: 'Production console is not built yet; use Mixing for instruments and MIDI for now' },
  { label: 'Drum', title: 'Drum console is not built yet; use Mixing with the drum folder for now' },
  { label: 'Video Audio', title: 'Video Audio console is not built yet; dialogue and music stems mix in Mixing for now' },
]

export const DEFAULT_CONSOLE: ConsoleId = 'mixing'

export const isConsoleId = (v: unknown): v is ConsoleId => typeof v === 'string' && CONSOLES.some((c) => c.id === v)
export const parseConsole = (v: unknown): ConsoleId => (isConsoleId(v) ? v : DEFAULT_CONSOLE)
export const consoleLayout = (id: ConsoleId): ConsoleLayout => CONSOLES.find((c) => c.id === id) ?? CONSOLES[0]

export interface ConsoleState { id: ConsoleId; previous: ConsoleId }

/** Pick a workspace; the previous one is kept so Esc (mix focus) and "Exit" return to it. Same id = no change. */
export function pickConsole(st: ConsoleState, id: ConsoleId): ConsoleState {
  if (st.id === id) return st
  return { id, previous: st.id }
}

/** Esc / Exit focus: back to the previous workspace (never back into a focus workspace; then Mixing). */
export function leaveFocus(st: ConsoleState): ConsoleState {
  if (!consoleLayout(st.id).focus) return st
  const back = consoleLayout(st.previous).focus ? DEFAULT_CONSOLE : st.previous
  return { id: back, previous: st.id }
}

export interface BankChannel { id: string; number: number }

/** Live banks of 8 strips: "1–8", "9–16", ... over the visible channels (in console order). Each jumps to its first strip. */
export function liveBanks(channels: readonly BankChannel[], size = 8): { label: string; firstId: string; ids: string[] }[] {
  const out: { label: string; firstId: string; ids: string[] }[] = []
  for (let i = 0; i < channels.length; i += size) {
    const part = channels.slice(i, i + size)
    out.push({ label: `${part[0].number}–${part[part.length - 1].number}`, firstId: part[0].id, ids: part.map((c) => c.id) })
  }
  return out
}

const VOCAL_NAME = /\b(vox|vocals?|voc|voice|lead ?vox|bvs?|backing|doubles?|harmon(y|ies)|choir|adlibs?|dbl)\b/i

/** Vocal workspace: channels whose name reads as a vocal (lead, doubles, harmonies, vocal buses). Name-based only, never audio. */
export function vocalChannels<T extends { name: string }>(channels: readonly T[]): T[] {
  return channels.filter((c) => VOCAL_NAME.test(c.name))
}
