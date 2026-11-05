// Recorded takes become clips and takes in the music section (DAW-C11). Pure and Electron-free: the main process hands over the
// finished take as WAV files with their timeline positions (`TakeResult`), this module decides the project commands. Nothing here
// edits or removes existing audio: new clips are added beside whatever is already on the track (an overdub), and every recording
// is ONE undo step (a `batch`).
//
// Rules
//  - Recorded input `i` goes to the i-th audio track of the project; missing tracks are added ("Audio N").
//  - One pass (no loop): one clip at the take's timeline position.
//  - Several passes (loop recording): every pass is kept as a take in a take lane (DAW-C4), and the clip on the timeline is the
//    NEWEST pass, as in most DAWs. The earlier passes stay available as takes for comping; they do not play.
//  - The audio device rate must equal the project rate: lengths and positions are project samples and no rate conversion is done
//    here. Otherwise nothing is added and the reason is returned (the files stay on disk).
import type { MusicCommand, MusicSection } from './model'
import type { MusicSource } from './sources'

export interface RecordedFile {
  file: string
  /** Project sample where the take's first frame belongs. */
  timelinePos: number
  frames: number
  channels: number
  sampleRate: number
  cycle: number
}
export interface RecordedTrack { track: number; takes: RecordedFile[] }

export interface RecordingCommands {
  commands: MusicCommand[]
  /** Plain-language reasons something was left out. */
  problems: string[]
  /** Number of clips that will be on the timeline after the batch. */
  clips: number
}

export function recordingCommands(section: MusicSection | null, projectRate: number, recorded: readonly RecordedTrack[], newId: () => string): RecordingCommands {
  const commands: MusicCommand[] = []
  const problems: string[] = []
  const audioTracks = (section?.tracks ?? []).filter((t) => t.type === 'audio')
  let added = 0
  let clips = 0
  for (const rt of [...recorded].sort((a, b) => a.track - b.track)) {
    const takes = rt.takes.filter((t) => t.frames > 0)
    if (takes.length === 0) continue
    const bad = takes.find((t) => t.sampleRate !== projectRate)
    if (bad) {
      problems.push(`Input ${rt.track + 1} was recorded at ${bad.sampleRate} Hz but this project runs at ${projectRate} Hz, so it was not added. The recording is saved.`)
      continue
    }
    if (takes.some((t) => !Number.isSafeInteger(t.timelinePos) || t.timelinePos < 0)) {
      problems.push(`Input ${rt.track + 1} starts before the beginning of the timeline, so it was not added. The recording is saved.`)
      continue
    }
    let trackId = audioTracks[rt.track]?.id
    if (!trackId) {
      trackId = newId()
      commands.push({ op: 'addTrack', id: trackId, name: `Audio ${audioTracks.length + ++added}` })
    }
    const made: { clipId: string; sourceId: string; take: RecordedFile }[] = []
    takes.forEach((t, k) => {
      const source: MusicSource = { id: newId(), ref: t.file, name: takes.length > 1 ? `Take ${k + 1} (input ${rt.track + 1})` : `Recording (input ${rt.track + 1})`, duration: t.frames / t.sampleRate, channels: t.channels, sampleRate: t.sampleRate }
      const clipId = newId()
      commands.push({ op: 'addClip', trackId: trackId!, source, clip: { id: clipId, media: { kind: 'music', id: source.id }, length: t.frames, start: t.timelinePos, anchor: 'absolute' } })
      made.push({ clipId, sourceId: source.id, take: t })
    })
    if (made.length > 1) {
      for (const m of made.slice(0, -1)) commands.push({ op: 'removeClip', id: m.clipId })
      commands.push({ op: 'addTakes', trackId, laneId: newId(), takes: made.map((m) => ({ id: newId(), sourceId: m.sourceId, sourceStart: 0, start: m.take.timelinePos, length: m.take.frames })) })
    }
    clips += 1
  }
  return { commands, problems, clips }
}

export const RECORD_LABEL = 'Record'
