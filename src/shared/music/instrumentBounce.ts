/**
 * DAW-D9 checkpoint 7: freeze / bounce-in-place for an instrument track (pure, Electron-free). The track's MIDI is rendered by the
 * offline instrument path into NEW audio on a NEW audio track; with `freeze` the instrument track is also muted in the SAME undo
 * step, so the CPU cost goes away while the MIDI, the preset and the track stay (undo restores everything). The render plan reuses
 * `DerivedPlan` / `deriveAudio` / `derivedCommands` (DAW-C12), so the bytes go to the same destinations (plain or MMENC2).
 * Not exposed in the UI yet: the product offline instrument render is still behind the test hooks (see audioPlaybackIpc `instrumentsOn`).
 */
import type { DerivedPlan, DerivedPlanResult } from './derivedAudio'
import { builtinPreset } from './instrumentPresets'
import type { MusicSection } from './model'
import type { MidiClip } from './midi'
import { buildInstrumentScore } from './instrumentScore'
import { TempoMap } from './timebase'

const INSTRUMENT_TYPES: readonly string[] = ['midi', 'instrument', 'drum']
/** Tail after the last note-off when the preset is unknown (default voice). */
const DEFAULT_TAIL_SECONDS = 1
const MAX_TAIL_SECONDS = 10
const MAX_BOUNCE_SECONDS = 1800

const fail = (reason: string): { ok: false; reason: string } => ({ ok: false, reason })

export function planInstrumentBounce(section: MusicSection, trackId: string, opts: { freeze?: boolean } = {}): DerivedPlanResult {
  const track = section.tracks.find((t) => t.id === trackId)
  if (!track || !INSTRUMENT_TYPES.includes(track.type)) return fail('Select an instrument track.')
  if (track.frozen) return fail('The track is frozen; unfreeze it first.')
  if (track.mute) return fail('The track is muted; unmute it to bounce it.')
  const clips = (section.midi?.clips ?? []).filter((c) => c.trackId === trackId) as MidiClip[]
  if (!clips.some((c) => c.notes.length > 0)) return fail('The track has no notes to bounce.')
  let map: TempoMap
  try { map = new TempoMap({ tempo: section.tempoMap, sig: section.timeSigMap }, section.sampleRate) } catch (e) { return fail((e as Error).message) }
  let first = Infinity
  let last = 0
  try {
    for (const c of clips) {
      for (const n of c.notes) {
        first = Math.min(first, map.ticksToSamples(c.startTick + n.tick))
        last = Math.max(last, map.ticksToSamples(c.startTick + n.tick + n.duration))
      }
    }
  } catch (e) { return fail((e as Error).message) }
  if (!Number.isSafeInteger(first) || !Number.isSafeInteger(last) || last <= first) return fail('The notes have no length.')
  const voice = track.instrument ? builtinPreset(track.instrument.preset)?.voice : undefined
  const tail = Math.min(MAX_TAIL_SECONDS, voice ? voice.release + 0.1 : DEFAULT_TAIL_SECONDS)
  // The render starts at 0 so chased controllers and the project timeline agree; the new clip is placed at `startSample`.
  const startSample = 0
  const lengthSamples = last + Math.ceil(tail * section.sampleRate)
  if (lengthSamples > MAX_BOUNCE_SECONDS * section.sampleRate) return fail(`Tracks longer than ${MAX_BOUNCE_SECONDS / 60} minutes cannot be bounced. Split the track first.`)
  // Only this track: other instrument tracks and all audio tracks are left out of the render.
  const { loop: _l, punch: _p, takes: _t, takeLanes: _tl, comps: _c, ...rest } = section
  const rs: MusicSection = {
    ...rest,
    tracks: [{ ...track, mute: false, solo: false, gainDb: 0, pan: 0, clips: [] }],
    master: { gainDb: 0, ...(typeof section.master.panLawDb === 'number' ? { panLawDb: section.master.panLawDb } : {}) }, // MX-4: the bounce sounds like the live track
    markers: [],
    midi: { ...section.midi!, clips: clips }
  }
  const built = buildInstrumentScore(rs, startSample, lengthSamples)
  if (!built.ok) return fail(`MIDI cannot be rendered: ${built.reason}.`)
  const plan: DerivedPlan = {
    op: 'bounce',
    renderSection: rs,
    startSample,
    lengthSamples,
    trackId,
    clipIds: [],
    name: `${opts.freeze ? 'Frozen' : 'Bounce'} ${track.name}`.slice(0, 200),
    instruments: built.value,
    ...(opts.freeze ? { muteTrackId: trackId } : {})
  }
  return { ok: true, plan }
}
