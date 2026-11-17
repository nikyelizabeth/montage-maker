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
//  - A track that already has a take lane (a loop recorded before, or the vocal template) collects every new recording there,
//    single passes too, so record / stop / record builds a take list. The clip on the timeline is still the newest pass.
//  - A track with a comp plays the comp, so the newest take is painted into the comp over its range (other regions stay).
//  - Past COMP_CAPS.takes the recording is added as its newest clip only (the files stay on disk) and the reason is returned.
//  - A take recorded at another device rate (R12b-resampling) is placed in project samples (recordRouting.placementAtProjectRate);
//    its source keeps the file's rate and playback/export resample it like any imported file of another rate.
import type { MusicCommand, MusicSection } from './model'
import type { MusicSource } from './sources'
import { COMP_CAPS } from './comping'
import { placementAtProjectRate } from './recordRouting'

const RATE_OK = (r: number): boolean => Number.isInteger(r) && r >= 8000 && r <= 384000

export interface RecordedFile {
  file: string
  /** Project sample where the take's first frame belongs. */
  timelinePos: number
  frames: number
  channels: number
  sampleRate: number
  cycle: number
}
/** compensation: set for a track that recorded an internal source (R12b-resampling-b: a track, bus or the master); it replaces
 * the device compensation for that track (an internal signal never went through the device, only through plugin latency). */
export interface RecordedTrack { track: number; takes: RecordedFile[]; compensation?: number }

export interface RecordingCommands {
  commands: MusicCommand[]
  /** Plain-language reasons something was left out. */
  problems: string[]
  /** Number of clips that will be on the timeline after the batch. */
  clips: number
}

interface Placement { start: number; sourceStart: number; length: number }

/**
 * Input compensation: the take is moved EARLIER by `comp` samples (the measured input + output latency). Anchoring is source-safe
 * and never negative: when that would put the start before sample 0, the clip starts at 0 and skips the same number of samples at
 * the head of the recording instead (they are the latency lead-in), so no recorded sample is moved out of its true place.
 */
function placeCompensated(t: RecordedFile, comp: number): Placement {
  const shifted = t.timelinePos - comp
  if (shifted >= 0) return { start: shifted, sourceStart: 0, length: t.frames }
  const skip = -shifted
  return { start: 0, sourceStart: skip, length: t.frames - skip }
}

/** `compensation` is `latencyIndicator().compensationSamples`: null/absent/invalid means no shift (never guess a latency). */
export function recordingCommands(section: MusicSection | null, projectRate: number, recorded: readonly RecordedTrack[], newId: () => string, compensation?: number | null): RecordingCommands {
  const comp = typeof compensation === 'number' && Number.isSafeInteger(compensation) && compensation > 0 ? compensation : 0
  const commands: MusicCommand[] = []
  const problems: string[] = []
  const audioTracks = (section?.tracks ?? []).filter((t) => t.type === 'audio')
  let added = 0
  let clips = 0
  let takeCount = section?.takes?.length ?? 0
  for (const rt of [...recorded].sort((a, b) => a.track - b.track)) {
    const takes = rt.takes.filter((t) => t.frames > 0)
    if (takes.length === 0) continue
    const bad = takes.find((t) => t.sampleRate !== takes[0]!.sampleRate || !RATE_OK(t.sampleRate) || !RATE_OK(projectRate))
    if (bad) {
      problems.push(`Input ${rt.track + 1} was recorded at a sample rate that cannot be converted (${bad.sampleRate} Hz), so it was not added. The recording is saved.`)
      continue
    }
    if (takes.some((t) => !Number.isSafeInteger(t.timelinePos) || t.timelinePos < 0)) {
      problems.push(`Input ${rt.track + 1} starts before the beginning of the timeline, so it was not added. The recording is saved.`)
      continue
    }
    // Placement and compensation are worked out in the take's own samples (the device rate), then converted to project samples.
    const takeRate = takes[0]!.sampleRate
    const own = rt.compensation
    const trackComp = own !== undefined ? (Number.isSafeInteger(own) && own > 0 ? own : 0) : comp
    const placed = takes.map((t) => placementAtProjectRate(placeCompensated(t, trackComp), takeRate, projectRate))
    if (takeRate !== projectRate) problems.push(`Input ${rt.track + 1} was recorded at ${takeRate} Hz; it plays and exports converted to the project's ${projectRate} Hz (the file keeps its rate).`)
    if (placed.some((p) => p.length <= 0)) {
      problems.push(`Input ${rt.track + 1} is shorter than the input latency, so it was not added. The recording is saved.`)
      continue
    }
    let trackId = audioTracks[rt.track]?.id
    if (!trackId) {
      trackId = newId()
      commands.push({ op: 'addTrack', id: trackId, name: `Audio ${audioTracks.length + ++added}` })
    }
    const made: { clipId: string; sourceId: string; place: Placement }[] = []
    takes.forEach((t, k) => {
      const place = placed[k]!
      const source: MusicSource = { id: newId(), ref: t.file, name: takes.length > 1 ? `Take ${k + 1} (input ${rt.track + 1})` : `Recording (input ${rt.track + 1})`, duration: t.frames / t.sampleRate, channels: t.channels, sampleRate: t.sampleRate }
      const clipId = newId()
      commands.push({ op: 'addClip', trackId: trackId!, source, clip: { id: clipId, media: { kind: 'music', id: source.id }, sourceStart: place.sourceStart, length: place.length, start: place.start, anchor: 'absolute' } })
      made.push({ clipId, sourceId: source.id, place })
    })
    if (made.length > 1) for (const m of made.slice(0, -1)) commands.push({ op: 'removeClip', id: m.clipId })
    const lane = (section?.takeLanes ?? []).find((l) => l.trackId === trackId)
    if (made.length > 1 || lane) {
      if (takeCount + made.length > COMP_CAPS.takes) {
        problems.push(`Input ${rt.track + 1}: the project already has ${COMP_CAPS.takes} takes, so this recording was added as a clip only (the newest pass). All passes are saved.`)
      } else {
        takeCount += made.length
        const takes = made.map((m) => ({ id: newId(), sourceId: m.sourceId, sourceStart: m.place.sourceStart, start: m.place.start, length: m.place.length }))
        commands.push({ op: 'addTakes', trackId, laneId: lane?.id ?? newId(), takes })
        // A track with a comp plays the comp, not its clips: paint the newest take over its range so what was just recorded is
        // what plays (the other regions stay; one undo step with the rest of the recording).
        const comp = (section?.comps ?? []).find((c) => c.trackId === trackId)
        const newest = takes[takes.length - 1]!
        if (comp) commands.push({ op: 'setComp', trackId, id: comp.id, picks: [...comp.regions.map((r) => ({ takeId: r.takeId, start: r.start, end: r.end })), { takeId: newest.id, start: newest.start, end: newest.start + newest.length }], fadeLength: comp.fadeLength, fadeCurve: comp.fadeCurve })
      }
    }
    clips += 1
  }
  return { commands, problems, clips }
}

export const RECORD_LABEL = 'Record'
