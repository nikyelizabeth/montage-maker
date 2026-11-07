import { readMusic } from '../../../shared/music/model'
import { RECORD_LABEL, recordingCommands, type RecordedTrack } from '../../../shared/music/recordedTakes'
import { musicCommand } from './musicEdits'
import { musicLoop, musicPlayhead, validLoop } from './musicTransport'
import * as store from './project'

/**
 * Recording in the Music Studio (DAW-C11): what the record button sends and what happens to the finished take. The window is the
 * project's own: an enabled punch range keeps only that part, an enabled loop makes every pass a take. The transport starts at the
 * playhead (or the loop start when the playhead is outside the loop). Pre-roll bars and count-in are not offered yet.
 */
export interface RecordStart {
  window: { punchIn?: number; punchOut?: number; loopStart?: number; loopEnd?: number }
  playFrom: number
}
export interface RecordingReply { ok: boolean; error?: string; status?: unknown; take?: unknown }
let recordingOrigin: { serial: number } | null = null

/** Only a successful explicit start binds a take to the editor document that requested it. */
export async function startRecording(send: (options: RecordStart) => Promise<unknown> = options => window.api.audio.rec.start(options)): Promise<RecordingReply> {
  const origin = { serial: store.getDocumentSerial() }
  const reply = await send(recordStart()) as RecordingReply
  if (reply.ok) recordingOrigin = origin
  return reply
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
  for (const t of take.tracks as { track?: unknown; takes?: unknown }[]) {
    if (typeof t?.track !== 'number' || !Array.isArray(t.takes)) continue
    const takes = (t.takes as Record<string, unknown>[]).filter(
      (x) => typeof x.file === 'string' && typeof x.timelinePos === 'number' && typeof x.frames === 'number' && typeof x.channels === 'number' && typeof x.sampleRate === 'number' && typeof x.cycle === 'number'
    ) as unknown as RecordedTrack['takes']
    out.push({ track: t.track, takes })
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
