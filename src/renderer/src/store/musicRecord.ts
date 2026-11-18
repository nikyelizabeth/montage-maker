import { sectionRefs } from '../../../shared/audioPlayback'
import { readMusic, type MusicSection } from '../../../shared/music/model'
import {
  RECORD_SAFE_LABS_ID,
  sanitizeRecordOnSignal,
  type RecordOnSignalSettings
} from '../../../shared/music/recordSafe'
import { countInPlan, getMetronome, metronomeExtra, type MetronomeExtra } from './musicMetronome'
import { RECORD_LABEL, recordingCommands, type RecordedTrack } from '../../../shared/music/recordedTakes'
import { musicCommand } from './musicEdits'
import { musicLoop, musicPlayhead, validLoop } from './musicTransport'
import * as store from './project'
import { noteTakeStarted } from './pdc'
import { engineSectionNow } from './automationControl'
import { startForEngine } from '../../../shared/music/recordRouting'
import { getRecStrips } from './recStrips'

/**
 * Same key as LabsSettingsSection; lives in store so arm paths (incl. musicTrackCommands) never import the view.
 * Safe under node:test when localStorage is absent.
 */
export function labsRecordSafeOn(): boolean {
  try {
    const ls = (globalThis as { localStorage?: { getItem: (k: string) => string | null } }).localStorage
    const raw = ls?.getItem('montage.labs.flags')
    if (!raw) return false
    const parsed = JSON.parse(raw) as unknown
    return !!parsed && typeof parsed === 'object' && (parsed as Record<string, unknown>)[RECORD_SAFE_LABS_ID] === true
  } catch {
    return false
  }
}

/** Payload for `audio.rec.track` when toggling arm (Labs record-safe fields only when arming with Labs on). */
export type RecTrackArmPayload = {
  armed: boolean
  recordSafe?: boolean
  recordOnSignal?: RecordOnSignalSettings
}

/**
 * Mid-session settings update for an already-armed strip (M1): `recordSafe` always;
 * `recordOnSignal` only when the service is not recording (native refuses that field mid-take).
 * Native turns recordSafe on by disarming — that is the whole point of pushing while armed.
 */
export type RecTrackLiveSettingsPayload = {
  recordSafe: boolean
  recordOnSignal?: RecordOnSignalSettings
}

export function recTrackLiveSettingsPayload(
  track: { recordSafe?: boolean; recordOnSignal?: unknown } | null | undefined,
  recording: boolean
): RecTrackLiveSettingsPayload {
  const payload: RecTrackLiveSettingsPayload = { recordSafe: track?.recordSafe === true }
  if (!recording) payload.recordOnSignal = sanitizeRecordOnSignal(track?.recordOnSignal)
  return payload
}

/**
 * Maps a music track to the change sent with arm. Labs off → `{ armed }` only.
 * When Labs is on and arming: always includes recordSafe; includes sanitizeRecordOnSignal unless
 * the service is already recording (any recordOnSignal field mid-take is refused — L2).
 * Settings are only attached when `armed === true` so mid-take record-on-signal changes are never sent from this helper.
 */
export function recTrackArmPayload(
  armed: boolean,
  track: { recordSafe?: boolean; recordOnSignal?: unknown } | null | undefined,
  labsOn: boolean,
  /** When omitted, reads the shared recorder status (so Mixer/Arrangement call sites need no change). */
  recording?: boolean
): RecTrackArmPayload {
  if (!armed || !labsOn) return { armed }
  const midTake = recording ?? getRecStrips().status?.recording === true
  const payload: RecTrackArmPayload = {
    armed: true,
    recordSafe: track?.recordSafe === true
  }
  if (!midTake) payload.recordOnSignal = sanitizeRecordOnSignal(track?.recordOnSignal)
  return payload
}

/**
 * Recording in the Music Studio (DAW-C11): what the record button sends and what happens to the finished take. The window is the
 * project's own: an enabled punch range keeps only that part, an enabled loop makes every pass a take. The transport starts at the
 * playhead (or the loop start when the playhead is outside the loop). A count-in (Metronome panel) plays clicks before the playhead and is never recorded.
 */
export interface RecordStart {
  window: { punchIn?: number; punchOut?: number; loopStart?: number; loopEnd?: number }
  playFrom: number
}
export interface RecordingReply { ok: boolean; error?: string; status?: unknown; take?: unknown }
let recordingOrigin: { serial: number } | null = null

/** Only a successful explicit start binds a take to the editor document that requested it. */
export async function startRecording(
  send: (options: RecordStart) => Promise<unknown> = options => window.api.audio.rec.start(options),
  syncClicks: (section: MusicSection, extra: MetronomeExtra) => Promise<unknown> = (section, extra) => window.api.audio.playback.sync(engineSectionNow(section), sectionRefs(section), extra),
  /** The open device's rate (transport report). When it differs from the project rate, positions go to the engine in device samples. */
  engineRate?: number | null
): Promise<RecordingReply> {
  const origin = { serial: store.getDocumentSerial() }
  const options = recordStart()
  // MU-7b: count-in. The clicks join the playback graph first (negative timeline samples), the transport starts at the first click and
  // the punch-in keeps the count-in out of the take.
  const read = readMusic(store.getState().project.music)
  const section = read.status === 'ok' ? read.section : null
  const countIn = countInPlan(section, options.playFrom, getMetronome().countInBeats)
  if (section && countIn) {
    const extra = metronomeExtra(section, getMetronome(), countIn.clicks)
    if (extra) {
      const synced = await syncClicks(section, extra) as { ok?: boolean; error?: string } | undefined
      if (synced && synced.ok === false) return { ok: false, error: synced.error ?? 'The count-in could not be prepared.' }
      options.window.punchIn ??= options.playFrom
      options.playFrom = countIn.playFrom
    }
  }
  const reply = await send(startForEngine(options, section?.sampleRate ?? 48000, engineRate)) as RecordingReply
  if (reply.ok) { recordingOrigin = origin; noteTakeStarted() } // DAW-E6-3: PDC warning once per take
  return reply
}

/**
 * MX-2i cp3a: the music track each recording input feeds (input N -> the N-th audio track, null when it will be added on the take),
 * sent with `rec.configure` so the input's monitor path follows that track's plugin latency.
 */
export function recordingGraphTracks(inputs: number, section: MusicSection | null = currentSection()): (string | null)[] {
  const audio = (section?.tracks ?? []).filter((t) => t.type === 'audio')
  return Array.from({ length: inputs }, (_, i) => audio[i]?.id ?? null)
}

/** One recorder strip as `rec.configure` takes it: input channel indices or a record source (protocol 39). */
export type RecorderStripSpec = Parameters<typeof window.api.audio.rec.configure>[0][number]

/**
 * Sends a recorder layout with the graph tracks it feeds. `rearm` lists strips to arm again afterwards (configure resets arm
 * states); every reply is passed to `onReply` in order. Returns the configure reply.
 */
export async function configureRecorder(strips: RecorderStripSpec[], onReply: (reply: unknown) => void, rearm: boolean[] = []): Promise<RecordingReply> {
  const reply = await window.api.audio.rec.configure(strips, recordingGraphTracks(strips.length)) as RecordingReply
  onReply(reply)
  if (!reply.ok) return reply
  const audio = (currentSection()?.tracks ?? []).filter((t) => t.type === 'audio')
  const labsOn = labsRecordSafeOn()
  // configure resets arm; re-arm is never mid-take (recording was stopped or not started)
  for (let i = 0; i < rearm.length && i < strips.length; i++) {
    if (!rearm[i]) continue
    onReply(await window.api.audio.rec.track(i, recTrackArmPayload(true, audio[i], labsOn, false)))
  }
  return reply
}
function currentSection(): MusicSection | null {
  const read = readMusic(store.getState().project.music)
  return read.status === 'ok' ? read.section : null
}

export async function stopRecording(send: () => Promise<unknown> = () => window.api.audio.rec.stop(), compensation?: number | null): Promise<{ reply: RecordingReply; message: string }> {
  const origin = recordingOrigin
  const reply = await send() as RecordingReply
  if (reply.ok && recordingOrigin === origin) recordingOrigin = null
  return { reply, message: reply.ok ? addRecordedTake(reply.take, origin?.serial ?? null, compensation) : reply.error ?? '' }
}

export function recordStart(): RecordStart {
  const read = readMusic(store.getState().project.music)
  const section = read.status === 'ok' ? read.section : null
  const window: RecordStart['window'] = {}
  const p = section?.punch
  if (p?.enabled) {
    window.punchIn = p.start
    window.punchOut = p.end
  }
  const l = musicLoop()
  let playFrom = musicPlayhead()
  if (l.enabled && validLoop(l)) {
    window.loopStart = l.start!
    window.loopEnd = l.end!
    if (playFrom < l.start! || playFrom >= l.end!) playFrom = l.start!
  }
  // With a punch-in the take cannot begin earlier than the playhead; playing from the playhead is enough (the punch-in gate is exact).
  return { window, playFrom }
}

/** The shape main returns for a finished take (validated here again; it only ever comes from our own main process). */
function recordedTracks(raw: unknown): RecordedTrack[] {
  const take = raw as { tracks?: unknown } | undefined
  if (!take || !Array.isArray(take.tracks)) return []
  const out: RecordedTrack[] = []
  for (const t of take.tracks as { track?: unknown; takes?: unknown; compensation?: unknown }[]) {
    if (typeof t?.track !== 'number' || !Array.isArray(t.takes)) continue
    const takes = (t.takes as Record<string, unknown>[]).filter(
      (x) => typeof x.file === 'string' && typeof x.timelinePos === 'number' && typeof x.frames === 'number' && typeof x.channels === 'number' && typeof x.sampleRate === 'number' && typeof x.cycle === 'number'
    ) as unknown as RecordedTrack['takes']
    // R12b-resampling-b: an internal source's own lateness replaces the device compensation for that track.
    out.push(typeof t.compensation === 'number' ? { track: t.track, takes, compensation: t.compensation } : { track: t.track, takes })
  }
  return out
}

/** Adds the finished take to the project as one undo step. Returns the message to show (empty when there is nothing to say). */
export function addRecordedTake(take: unknown, expectedDocumentSerial: number | null, compensation?: number | null): string {
  if (expectedDocumentSerial === null || expectedDocumentSerial !== store.getDocumentSerial()) return 'The recording belongs to another or unverified document lifetime. Its audio was kept for recovery; no clips were added to this project.'
  const t = take as { notice?: string } | undefined
  if (!t) return ''
  const read = readMusic(store.getState().project.music)
  if (read.status !== 'ok' && read.status !== 'absent') return read.notice
  const section = read.status === 'ok' ? read.section : null
  const rate = section?.sampleRate ?? 48000
  const plan = recordingCommands(section, rate, recordedTracks(take), () => crypto.randomUUID(), compensation)
  if (plan.commands.length === 0) return [t.notice, ...plan.problems].filter(Boolean).join(' ') || 'Nothing was recorded.'
  const why = musicCommand({ op: 'batch', label: RECORD_LABEL, commands: plan.commands })
  if (why) return `The recording is saved but could not be added to the project: ${why}`
  return [`Added ${plan.clips} recorded ${plan.clips === 1 ? 'clip' : 'clips'}.`, ...plan.problems].join(' ')
}
