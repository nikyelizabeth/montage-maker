/** D3e verified single-pass replay plan only. No IPC, authority grant, mutation or deletion.
 * The authorized host must obtain recovery through recoverMidiJournal with the expected key domain,
 * validate the active profile/project generation again before sending/applying this operation,
 * and retain the raw journal until an explicit recovery decision. A token alone is not authorization.
 */
import { validateMidiJournalContext, type MidiJournalRecovery } from './midiRecordingStore'
import { applyMusicCommand, readMusic, type MusicCommand } from '../shared/music/model'
import { isMusicId, isSample } from '../shared/music/check'
import { buildMidiTake, MIDI_TAKE_PACKET_CAP } from '../shared/music/midiRecording'
import { TempoMap } from '../shared/music/timebase'

export interface MidiReplayTarget { projectToken: string; projectGeneration: number; music: unknown }
export type MidiReplayPlan = { ok: true; command: Extract<MusicCommand, { op: 'batch' }>; clips: number; interrupted: boolean }
  | { ok: false; error: string }
function need(condition: unknown, message: string): asserts condition { if (!condition) throw new Error(message) }
export function planMidiJournalReplay(recovery: MidiJournalRecovery, target: MidiReplayTarget, newId: () => string): MidiReplayPlan {
  try {
    need(recovery && !recovery.locked && !recovery.problem && recovery.complete && /^[0-9a-f]{32}$/.test(recovery.id), 'MIDI journal needs explicit recovery; original bytes are retained')
    const context = validateMidiJournalContext(recovery.context)
    need(isMusicId(target.projectToken) && Number.isSafeInteger(target.projectGeneration) && target.projectGeneration >= 0 && context.projectToken === target.projectToken && context.projectGeneration === target.projectGeneration, 'MIDI take belongs to another project generation; retain it for explicit recovery')
    const read = readMusic(target.music)
    if (read.status !== 'ok') throw new Error(read.status === 'absent' ? 'MIDI target music section is missing' : read.notice)
    const section = read.section
    need(!section.loop?.enabled, 'MIDI loop placement requires verified multi-pass replay; originals retained')
    need(section.sampleRate === context.sampleRate && JSON.stringify(section.tempoMap) === JSON.stringify(context.tempo.tempo) && JSON.stringify(section.timeSigMap) === JSON.stringify(context.tempo.sig), 'MIDI target timing changed; retain the take without repositioning it')
    need(Array.isArray(recovery.records) && recovery.records.length >= 2 && recovery.records.length <= 65_536 && recovery.records[0].type === 'begin' && JSON.stringify(recovery.records[0].context) === JSON.stringify(context), 'MIDI replay context does not match the verified journal')
    need(recovery.records.every((r, n) => n === 0 ? r.type === 'begin' : n === recovery.records.length - 1 ? r.type === 'end' : r.type === 'packets'), 'MIDI multi-pass or unknown records need explicit replay support; originals retained')
    const end = recovery.records[recovery.records.length - 1]
    need(end.type === 'end' && end.reason !== 'pass' && isSample(end.outputSample) && end.outputSample >= context.outputStartSample, 'MIDI replay requires an explicit single-pass end')
    let count = 0
    for (const record of recovery.records) if (record.type === 'packets') {
      need(Array.isArray(record.packets) && record.packets.length > 0 && record.packets.length <= 128, 'Invalid MIDI replay batch')
      count += record.packets.length; need(count <= MIDI_TAKE_PACKET_CAP, 'MIDI replay exceeds packet budget')
    }
    const packets = recovery.records.flatMap(record => record.type === 'packets' ? record.packets : [])
    need(packets.length === recovery.packetCount && packets.length <= MIDI_TAKE_PACKET_CAP, 'MIDI replay packet count is invalid')
    need(packets.every(p => isSample(p.sample) && p.sample >= context.outputStartSample && p.sample <= end.outputSample && context.routes.some(r => r.inputId === p.inputId)), 'MIDI packet lies outside its verified capture origin or end')
    const interrupted = recovery.interrupted || end.reason !== 'stop'
    const endSample = context.projectStartSample + end.outputSample - context.outputStartSample
    need(isSample(endSample), 'MIDI replay exceeds the project sample range')
    const punch = section.punch?.enabled ? section.punch : null
    need((!punch && !context.punchWindow) || (punch && context.punchWindow && punch.start === context.punchWindow.startSample && punch.end === context.punchWindow.endSample), 'MIDI punch window changed; retain the take without trimming it')
    const startSample = Math.max(context.projectStartSample, context.punchWindow?.startSample ?? 0)
    const stopSample = Math.min(endSample, context.punchWindow?.endSample ?? endSample)
    const commands: MusicCommand[] = [], ids = new Set(section.midi?.clips.map(c => c.id) ?? [])
    const tracks = [...new Set(context.routes.map(r => r.trackId))]
    const tempo = new TempoMap(context.tempo, context.sampleRate)
    for (const trackId of tracks) {
      const track = section.tracks.find(t => t.id === trackId)
      need(track && ['midi', 'instrument', 'drum'].includes(track.type), 'MIDI target track is missing or incompatible; no tracks created automatically')
      need(!(section.midi?.clips ?? []).some(c => {
        const origin = c.recording as { journalId?: unknown } | undefined
        return c.trackId === trackId && origin?.journalId === recovery.id
      }), 'MIDI journal was already placed on this track; duplicate replay refused')
      if (stopSample <= startSample) continue // Empty/punch-excluded take is not fabricated into a note.
      const inputs = new Set(context.routes.filter(r => r.trackId === trackId).map(r => r.inputId))
      const mapped = packets.filter(p => inputs.has(p.inputId)).map(p => ({ ...p, sample: context.projectStartSample + p.sample - context.outputStartSample }))
      if (!mapped.length) continue
      // Independent native input drains may interleave; stable sorting retains each input's capture order.
      mapped.sort((a, b) => a.sample - b.sample)
      const id = newId()
      need(isMusicId(id) && !ids.has(id), 'MIDI replay generated an invalid or existing clip id')
      ids.add(id)
      const built = buildMidiTake(mapped, { clipId: id, trackId, startSample, endSample: stopSample, endReason: interrupted ? end.reason : 'stop' }, tempo)
      need(built.ok, built.ok ? '' : built.error)
      if (!built.clip.notes.length && !built.clip.events.length) continue
      const clip = { ...built.clip, recording: { ...built.clip.recording as object, journalId: recovery.id, projectGeneration: target.projectGeneration, outputStartSample: context.outputStartSample, outputEndSample: end.outputSample, projectStartSample: context.projectStartSample, interrupted } }
      commands.push({ op: 'midi', command: { op: 'putClip', clip } })
    }
    const command = { op: 'batch' as const, label: 'Record MIDI', commands }
    const checked = applyMusicCommand(target.music, command)
    need(checked.ok, checked.ok ? '' : checked.reason)
    return { ok: true, command, clips: commands.length, interrupted }
  } catch (error) { return { ok: false, error: error instanceof Error ? error.message : 'MIDI replay refused; retain original journal' } }
}
