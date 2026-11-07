/** DAW-D3 cp1c: the single `midi:capture` IPC channel. Electron-free; the host, the gate and the project-switch hook are injected.
 * Editor window only (not in VIEW_INVOKE / PLAYER_INVOKE, so `mayInvoke` refuses every other role; pinned by test).
 * The request is a strict union: the renderer names intents and track ids, never routes, tempo, keys, paths or project identity.
 * Replies are `{ ok: true, state }` or `{ ok: false, error }`; nothing from the grant or journal crosses the boundary.
 */
import type { MidiCaptureHost, MidiCaptureHostState } from './midiCaptureHost'
import type { MusicCommand } from '../shared/music/model'
import type { UnplacedMidiTake } from './midiTakePlacement'
import { validateScaleFold, type ScaleFold } from '../shared/music/midiRecording'

type Handle = (channel: string, fn: (e: unknown, ...args: any[]) => unknown) => void // eslint-disable-line @typescript-eslint/no-explicit-any

export const MIDI_CAPTURE_CHANNEL = 'midi:capture'
const ID = /^[A-Za-z0-9_-]{1,64}$/
const MAX_TRACKS = 32

export type MidiCaptureRequest =
  | { action: 'arm' | 'disarm'; trackIds: string[] }
  | { action: 'start' | 'stop' | 'state' | 'projectChanged' | 'unplaced' }
  | { action: 'place'; scaleFold?: ScaleFold }
  | { action: 'placeRecovered'; id: string; scaleFold?: ScaleFold }

/** Optional opt-in fold on place requests; strict shape, absent = no fold. */
function readFold(o: Record<string, unknown>, keys: string[], base: number): { ok: true; fold?: ScaleFold } | { ok: false } {
  if (keys.length === base) return { ok: true }
  if (keys.length !== base + 1 || !keys.includes('scaleFold')) return { ok: false }
  const f = o['scaleFold']
  if (typeof f !== 'object' || f === null || Array.isArray(f) || Object.keys(f).length !== 3) return { ok: false }
  try { return { ok: true, fold: validateScaleFold(f) } } catch { return { ok: false } }
}

export function validateMidiCaptureRequest(raw: unknown): { ok: true; value: MidiCaptureRequest } | { ok: false; error: string } {
  const bad = { ok: false as const, error: 'Bad MIDI recording request.' }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return bad
  const o = raw as Record<string, unknown>
  const keys = Object.keys(o)
  switch (o['action']) {
    case 'arm':
    case 'disarm': {
      if (keys.length !== 2 || !keys.includes('trackIds')) return bad
      const ids = o['trackIds']
      if (!Array.isArray(ids) || ids.length > MAX_TRACKS || !ids.every(id => typeof id === 'string' && ID.test(id))) return bad
      return { ok: true, value: { action: o['action'], trackIds: [...ids] as string[] } }
    }
    case 'placeRecovered': {
      const id = o['id']
      if (!keys.includes('id') || typeof id !== 'string' || !/^[0-9a-f]{32}$/.test(id)) return bad
      const r = readFold(o, keys, 2)
      if (!r.ok) return bad
      return { ok: true, value: { action: 'placeRecovered', id, ...(r.fold ? { scaleFold: r.fold } : {}) } }
    }
    case 'place': {
      const r = readFold(o, keys, 1)
      if (!r.ok) return bad
      return { ok: true, value: { action: 'place', ...(r.fold ? { scaleFold: r.fold } : {}) } }
    }
    case 'unplaced':
    case 'start':
    case 'stop':
    case 'state':
    case 'projectChanged':
      return keys.length === 1 ? { ok: true, value: { action: o['action'] } } : bad
    default:
      return bad
  }
}

export interface MidiCaptureIpcDeps {
  /** True only when MIDI recording is really available (musicStudio flag + a wired host). Until then every call is refused. */
  enabled: () => boolean
  host: () => MidiCaptureHost | null
  /** The renderer started/closed/switched a project: bump the main-owned generation so a live take fails closed. */
  onProjectChanged: () => void
  /** Ids of the MIDI/instrument tracks in the synced music section (main's copy), used to validate placement. */
  midiTracks: () => ReadonlySet<string>
  /** Drum/percussion tracks: exempt from the opt-in scale fold. */
  drumTracks?: () => ReadonlySet<string>
}

/** `place` returns the project command for the renderer's single edit() (one undo); it contains only musical data. */
type Reply = { ok: true; state: MidiCaptureHostState | null; placement?: { command: MusicCommand; clips: number }; unplaced?: UnplacedMidiTake[] } | { ok: false; error: string }

export function registerMidiCaptureIpc(handle: Handle, deps: MidiCaptureIpcDeps): void {
  handle(MIDI_CAPTURE_CHANNEL, async (_e, raw: unknown): Promise<Reply> => {
    const req = validateMidiCaptureRequest(raw)
    if (!req.ok) return req
    const v = req.value
    // A project switch must always take effect, even while recording is unavailable: it only revokes.
    if (v.action === 'projectChanged') {
      deps.onProjectChanged()
      const h = deps.host()
      try { await h?.resetForProjectChange() } catch { /* the take is already revoked by the generation bump; the journal is kept */ }
      return { ok: true, state: h?.state ?? null }
    }
    if (!deps.enabled()) return { ok: false, error: 'MIDI recording is not available.' }
    const host = deps.host()
    if (!host) return { ok: false, error: 'MIDI recording is not available.' }
    try {
      switch (v.action) {
        case 'arm': return { ok: true, state: host.arm(v.trackIds) }
        case 'disarm': return { ok: true, state: host.disarm(v.trackIds) }
        case 'start': return { ok: true, state: await host.start() }
        case 'stop': return { ok: true, state: await host.stop() }
        case 'place': {
          const p = await host.placeLastTake(deps.midiTracks(), { scaleFold: v.scaleFold, drumTracks: deps.drumTracks?.() })
          return p.ok ? { ok: true, state: host.state, placement: { command: p.command, clips: p.clips } } : { ok: false, error: p.error }
        }
        case 'unplaced': return { ok: true, state: host.state, unplaced: await host.listUnplaced() }
        case 'placeRecovered': {
          const p = await host.placeRecovered(v.id, deps.midiTracks(), { scaleFold: v.scaleFold, drumTracks: deps.drumTracks?.() })
          return p.ok ? { ok: true, state: host.state, placement: { command: p.command, clips: p.clips } } : { ok: false, error: p.error }
        }
        default: return { ok: true, state: host.state }
      }
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'MIDI recording failed.' }
    }
  })
}
