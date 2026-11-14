import type { MusicInsert } from '../../../../../shared/audioInserts'
import type { MusicSection } from '../../../../../shared/music/model'
import { TempoMap } from '../../../../../shared/music/timebase'
import { getState as getProjectState } from '../../../store/project'
import { musicCommand } from '../../../store/musicEdits'
import { musicPlayhead } from '../../../store/musicTransport'
import { findInsertLane, insertLaneCommand, laneTarget } from './insertEditorModel'

function section(): MusicSection | null {
  const m = getProjectState().project.music as MusicSection | undefined
  return m && Array.isArray(m.tracks) ? m : null
}

/** Project tempo (quarter notes per minute) at the playhead, for the synced-time readouts; null without a music section. */
export function bpmAtPlayhead(): number | null {
  const s = section()
  if (!s || !s.tempoMap?.length) return null
  try {
    const tick = new TempoMap({ tempo: s.tempoMap, sig: s.timeSigMap }, s.sampleRate).samplesToTicks(musicPlayhead())
    let bpm = s.tempoMap[0].bpm
    for (const e of s.tempoMap) if (e.tick <= tick) bpm = e.bpm
    return bpm
  } catch {
    return null
  }
}

/** True when the parameter (`key`, null = dry/wet) of the insert already has a lane. */
export function hasInsertLane(chainTarget: string, insId: string, key: string | null): boolean {
  const s = section()
  return !!s && !!findInsertLane(s, laneTarget(chainTarget), insId, key)
}

/**
 * "Show automation lane": creates the lane with the current value at the playhead (one undo step). The arrangement shows
 * every lane of a track under it, so an existing lane needs nothing. Returns the refusal text, or null.
 */
export function showInsertLane(chainTarget: string, ins: MusicInsert, key: string | null): string | null {
  const s = section()
  if (!s) return 'No music section is open.'
  const target = laneTarget(chainTarget)
  if (findInsertLane(s, target, ins.id, key)) return null
  let tempo: TempoMap | undefined
  try {
    tempo = new TempoMap({ tempo: s.tempoMap, sig: s.timeSigMap }, s.sampleRate)
  } catch {
    tempo = undefined
  }
  const cmd = insertLaneCommand(s, target, ins, key, `auto-${crypto.randomUUID().slice(0, 12)}`, musicPlayhead(), tempo)
  return cmd ? musicCommand(cmd) : 'This parameter cannot be automated.'
}
