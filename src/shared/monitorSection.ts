// MX-2g cp1: solo modes and the control-room monitor section as pure, deterministic routing logic (no audio, no IPC).
// Monitoring never enters the track graph: this only decides which tracks are audible on the main mix and what the monitor
// (speaker) output plays and at what gain. The engine/UI apply the result.

export type SoloMode = 'in-place' | 'afl' | 'pfl'

export interface SoloTrack {
  id: string
  solo: boolean
  soloSafe: boolean
  mute: boolean
}

export interface SoloConfig {
  mode: SoloMode
  exclusive: boolean
}

export interface TrackRouting {
  id: string
  /** Audible on the main mix (mute and in-place solo applied). */
  audible: boolean
  /** Feeds the monitor/cue solo bus after the fader (AFL) or before it (PFL). */
  soloBus: null | 'afl' | 'pfl'
}

/** Resolve who is heard on the main mix and who feeds the solo bus. Solo-safe tracks are never muted by someone else's solo. */
export function resolveSolo(tracks: readonly SoloTrack[], cfg: SoloConfig): TrackRouting[] {
  const anySolo = tracks.some((t) => t.solo)
  return tracks.map((t) => {
    if (cfg.mode === 'in-place') {
      const audible = !t.mute && (!anySolo || t.solo || t.soloSafe)
      return { id: t.id, audible, soloBus: null }
    }
    // AFL/PFL: soloing never changes the main mix, it only copies the track to the solo bus.
    return { id: t.id, audible: !t.mute, soloBus: t.solo ? cfg.mode : null }
  })
}

/** Engine wire value of a track's solo bus tap (setTrack `tap`, MX-2i cp1c): 0 none, 1 AFL (post-fader), 2 PFL (pre-fader). */
export function soloTapMode(soloBus: TrackRouting['soloBus']): 0 | 1 | 2 {
  return soloBus === 'afl' ? 1 : soloBus === 'pfl' ? 2 : 0
}

/** Toggle/press a solo button. Exclusive solo clears every other (non-safe) solo; momentary solo holds only while down. */
export function pressSolo(
  tracks: readonly SoloTrack[],
  id: string,
  cfg: Pick<SoloConfig, 'exclusive'>,
  action: 'toggle' | 'down' | 'up'
): SoloTrack[] {
  const target = tracks.find((t) => t.id === id)
  if (!target) return tracks.map((t) => ({ ...t }))
  const next = action === 'toggle' ? !target.solo : action === 'down'
  return tracks.map((t) => {
    if (t.id === id) return { ...t, solo: next }
    return { ...t, solo: next && cfg.exclusive ? false : t.solo }
  })
}

export type SpeakerSet = 'main' | 'alt'
export type MonitorSource = 'main' | 'cue' | 'solo'

export interface MonitorSection {
  speakers: SpeakerSet
  /** Per speaker set trim in dB (matches level between sets). */
  trimDb: { main: number; alt: number }
  dim: boolean
  dimDb: number
  monoCheck: boolean
  mute: boolean
  source: MonitorSource
  /** Reference listening level mark in dB (display only, never applied). */
  referenceDb: number | null
}

export const DEFAULT_MONITOR_SECTION: MonitorSection = {
  speakers: 'main',
  trimDb: { main: 0, alt: 0 },
  dim: false,
  dimDb: -20,
  monoCheck: false,
  mute: false,
  source: 'main',
  referenceDb: null
}

export interface MonitorOutput {
  speakers: SpeakerSet
  /** The bus the speakers play after AFL/PFL override. */
  source: MonitorSource
  gain: number
  /** Fold L and R to mono ((L+R)/2 on both). */
  mono: boolean
}

const finite = (n: number, d: number): number => (Number.isFinite(n) ? n : d)
const dbGain = (db: number): number => Math.pow(10, db / 20)

/** Resolve the speaker output: an active AFL/PFL solo takes over the monitor source; mute wins; dim and trim multiply. */
export function resolveMonitorOutput(m: MonitorSection, soloActive: boolean): MonitorOutput {
  const source: MonitorSource = soloActive ? 'solo' : m.source
  if (m.mute) return { speakers: m.speakers, source, gain: 0, mono: m.monoCheck }
  const trim = finite(m.trimDb[m.speakers], 0)
  const dim = m.dim ? Math.min(0, finite(m.dimDb, -20)) : 0
  return { speakers: m.speakers, source, gain: dbGain(trim + dim), mono: m.monoCheck }
}

/** Apply the mono check to one stereo frame. */
export function foldMono(l: number, r: number, mono: boolean): [number, number] {
  if (!mono) return [l, r]
  const m = (l + r) / 2
  return [m, m]
}

/**
 * One settled frame of the speaker signal (song playback + monitor bus + solo bus, linear) after the monitor section: mono fold,
 * then gain. Mirrors MonitorMix::applySection in the native engine, which applies it once to the whole speaker signal (never to
 * cues, bounces or exports); the engine additionally ramps gain changes over ~5 ms.
 */
export function applyMonitorSection(l: number, r: number, o: Pick<MonitorOutput, 'gain' | 'mono'>): [number, number] {
  const [fl, fr] = foldMono(l, r, o.mono)
  return [fl * o.gain, fr * o.gain]
}
