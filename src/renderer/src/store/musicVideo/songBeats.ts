/**
 * Song tempo-map → beat times in seconds (shared by Music Video assists and guided cut-to-beat).
 */
import { type MusicSection } from '../../../../shared/music/model'
import { TempoMap } from '../../../../shared/music/timebase'
import { beatsToSamples } from '../../../../shared/music/transportContract'

/** Beat times (seconds) through the tempo map, plus beats per bar from the first time signature. Empty on a bad map. */
export function songBeats(sec: MusicSection, duration: number): { beats: number[]; perBar: number } {
  try {
    const map = new TempoMap({ tempo: sec.tempoMap, sig: sec.timeSigMap }, sec.sampleRate)
    const beats: number[] = []
    for (let k = 0; k < 20_000; k++) {
      const t = beatsToSamples(map, k) / sec.sampleRate
      if (t >= duration) break
      beats.push(t)
    }
    return { beats, perBar: Math.max(1, sec.timeSigMap[0]?.num ?? 4) }
  } catch {
    return { beats: [], perBar: 4 }
  }
}
