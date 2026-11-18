/** The single `midi:retro` IPC channel (Capture MIDI). Electron-free; the host is injected.
 * Editor window only (not in VIEW_INVOKE / PLAYER_INVOKE, so `mayInvoke` refuses every other role).
 * Strict request union: the window names its selected track ids, its playhead (a timeline sample, used only when the
 * transport is stopped) and acknowledges an applied capture. Routes, inputs, tempo and clock stay in main.
 * Replies carry only state flags or the one project command for the window's single edit() (one undo step).
 */
import type { MusicCommand } from '../shared/music/model'
import { RETRO_MAX_SELECTED, type RetroMidiState, type RetrospectiveMidiHost } from './retrospectiveMidiHost'

type Handle = (channel: string, fn: (e: unknown, ...args: any[]) => unknown) => void // eslint-disable-line @typescript-eslint/no-explicit-any

export const RETRO_MIDI_CHANNEL = 'midi:retro'
const ID = /^[A-Za-z0-9_-]{1,64}$/
const sample = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0

export type RetroMidiRequest =
  | { action: 'state'; trackIds: string[] }
  | { action: 'capture'; trackIds: string[]; atSample: number }
  | { action: 'captured'; trackId: string; mark: number }

export function validateRetroMidiRequest(raw: unknown): { ok: true; value: RetroMidiRequest } | { ok: false; error: string } {
  const bad = { ok: false as const, error: 'Bad Capture MIDI request.' }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return bad
  const o = raw as Record<string, unknown>
  const keys = Object.keys(o)
  const ids = (v: unknown): v is string[] => Array.isArray(v) && v.length <= RETRO_MAX_SELECTED && v.every(id => typeof id === 'string' && ID.test(id))
  switch (o['action']) {
    case 'state':
      return keys.length === 2 && ids(o['trackIds']) ? { ok: true, value: { action: 'state', trackIds: [...o['trackIds']] } } : bad
    case 'capture':
      return keys.length === 3 && ids(o['trackIds']) && sample(o['atSample']) ? { ok: true, value: { action: 'capture', trackIds: [...o['trackIds']], atSample: o['atSample'] } } : bad
    case 'captured':
      return keys.length === 3 && typeof o['trackId'] === 'string' && ID.test(o['trackId']) && sample(o['mark']) ? { ok: true, value: { action: 'captured', trackId: o['trackId'], mark: o['mark'] } } : bad
    default:
      return bad
  }
}

export type RetroMidiReply =
  | { ok: true; state: RetroMidiState; capture?: { command: MusicCommand; mark: number; notes: number; trackId: string } }
  | { ok: false; error: string }

export interface RetroMidiIpcDeps {
  enabled: () => boolean
  host: () => RetrospectiveMidiHost | null
}

export function registerRetroMidiIpc(handle: Handle, deps: RetroMidiIpcDeps): void {
  handle(RETRO_MIDI_CHANNEL, async (_e, raw: unknown): Promise<RetroMidiReply> => {
    const req = validateRetroMidiRequest(raw)
    if (!req.ok) return req
    const host = deps.enabled() ? deps.host() : null
    if (!host) return { ok: false, error: 'Capture MIDI is not available.' }
    const v = req.value
    try {
      if (v.action === 'captured') { host.captured(v.trackId, v.mark); return { ok: true, state: await host.state() } }
      if (v.action === 'state') return { ok: true, state: await host.state(v.trackIds) }
      host.select(v.trackIds)
      const r = await host.capture(v.atSample)
      if (!r.ok) return r
      return { ok: true, state: await host.state(), capture: { command: r.command, mark: r.mark, notes: r.notes, trackId: r.trackId } }
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Capture MIDI failed.' }
    }
  })
}
