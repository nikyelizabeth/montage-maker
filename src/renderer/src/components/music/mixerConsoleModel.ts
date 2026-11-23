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
  /** Mix focus on entry (Live): the Add row steps aside; Esc turns focus off and stays in the workspace. */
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

/**
 * `focus` is mix focus, a sub-state of a focus workspace (Live): entering Live turns it on; Esc / Exit focus turns it off and the
 * workspace stays (large M/S/R, scenes and banks remain). Leaving Live is done only with the switcher or a console command.
 */
export interface ConsoleState { id: ConsoleId; previous: ConsoleId; focus: boolean }

export const initialConsoleState = (id: ConsoleId): ConsoleState => ({ id, previous: DEFAULT_CONSOLE, focus: consoleLayout(id).focus })

/** Pick a workspace (focus on when it has mix focus). Same id = no change, except picking Live again turns focus back on. */
export function pickConsole(st: ConsoleState, id: ConsoleId): ConsoleState {
  const focus = consoleLayout(id).focus
  if (st.id === id) return st.focus === focus ? st : { ...st, focus }
  return { id, previous: st.id, focus }
}

/** Esc / Exit focus: focus off, the workspace stays. Nothing to leave = no change (a second Esc does nothing). */
export function leaveFocus(st: ConsoleState): ConsoleState {
  return st.focus ? { ...st, focus: false } : st
}

/**
 * Channel list on a workspace switch. Live / Vocal open the list and remember the user's own choice; leaving them restores it.
 * Other switches never touch the user's choice. `saved` is the remembered value (null = nothing remembered).
 */
export function navOnSwitch(from: ConsoleId, to: ConsoleId, open: boolean, saved: boolean | null): { open: boolean; saved: boolean | null } {
  const a = consoleLayout(from).nav
  const b = consoleLayout(to).nav
  if (!a && b) return { open: true, saved: open }
  if (a && !b) return { open: saved ?? open, saved: null }
  return { open, saved }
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
