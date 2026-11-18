import path from 'node:path'
import { audioOut } from './encoderArgs'
import { FFMPEG, runFfmpeg } from './ffmpeg'
import { scratchFfmpegRead, scratchFfmpegTransform, scratchPath, scratchRemove, sealedAudioArgs, sealedAudioExt, sealedLossyPcmArgs } from './scratch'
import { readMusic, type MusicSection } from '../shared/music/model'
import { defaultSync, validateSync, type SyncModel } from '../shared/music/timebase'
import type { AudioQuality } from '../shared/audioQuality'

/**
 * Music Video export mix (rendering-architecture spec section 3, step 2). The preview's sound is two outputs summed at the
 * device: the video audio (browser mixer, its own master) and the music lanes (audio service, its own master and clock).
 * The export reproduces that program: the video mix comes out of `mixAudio`/`renderAudio` after its master stage, the music
 * lanes come from the audio service's offline render, and the two are summed sample-aligned through
 * `SyncModel.videoOffsetSamples` without normalising, limiting or fading (none of those happen in the preview either).
 *
 * Dark: `COMBINED_EXPORT_MIX` stays false until the export queue supplies `BatchHooks.combinedMusic` (service render
 * into the job's work or sealed scratch area, protected music lanes included). With the flag off the export is unchanged.
 */
export const COMBINED_EXPORT_MIX = false

/** The export mix rate (same as `mix.ts`): the music render is resampled to it. */
export const COMBINED_MIX_RATE = 48000

/**
 * What the export asks the audio service for. Units: `startSample`/`lengthSamples` are music-timeline samples at
 * `sampleRate` (the music section's rate, 8000..384000), `lengthSamples` >= 1.
 */
export interface CombinedMusicRequest {
  sampleRate: number
  startSample: number
  lengthSamples: number
  /** The job is protected: the result must be a sealed scratch file (never plain samples on disk). */
  sealed: boolean
  /** The job's work folder (plain renders go here; it is removed with the job). */
  dir: string
  signal: AbortSignal
  /** 0..1 of the music render. */
  onProgress?: (fraction: number) => void
}

/** The rendered music: interleaved PCM in a WAV (plain) or a sealed scratch NUT, `sealed` saying which. */
export interface CombinedMusicResult {
  file: string
  sealed: boolean
}

/** Supplied by the export queue. Throws an Error whose message is shown to the person when the music cannot be rendered. */
export type CombinedMusicHook = (req: CombinedMusicRequest) => Promise<CombinedMusicResult>

export interface CombinedMusicPlan {
  sampleRate: number
  /** First music sample rendered (>= 0). */
  startSample: number
  /** Music samples rendered from `startSample`. */
  lengthSamples: number
  /** Silence before the music, in export-mix samples (music starts after the export range starts). */
  leadPadOut: number
  /** Export-mix samples in the range: the combined mix is exactly this long. */
  totalOut: number
}

/**
 * The music samples under an export range. `range` is in video-timeline seconds (the frame-exact `audioRange`, or 0..total);
 * video time t plays music sample t*sr + videoOffsetSamples. Null: no music sample falls inside the range.
 */
export function planCombinedMusic(range: { start: number; end: number }, sampleRate: number, sync: SyncModel = defaultSync()): CombinedMusicPlan | null {
  const off = validateSync(sync).videoOffsetSamples
  if (!Number.isInteger(sampleRate) || sampleRate < 8000 || sampleRate > 384000) throw new Error('invalid music sample rate')
  if (!(range.end > range.start) || range.start < 0) throw new Error('invalid export range')
  const totalOut = Math.round((range.end - range.start) * COMBINED_MIX_RATE)
  const s0 = Math.round(range.start * sampleRate) + off
  const s1 = Math.round(range.end * sampleRate) + off
  if (s1 <= 0) return null
  const startSample = Math.max(0, s0)
  const leadPadOut = Math.round(((startSample - s0) * COMBINED_MIX_RATE) / sampleRate)
  if (leadPadOut >= totalOut) return null
  return { sampleRate, startSample, lengthSamples: s1 - startSample, leadPadOut, totalOut }
}

/** The music section an export mixes: a readable section with at least one track. */
export function combinedMusicSection(project: { music?: unknown }): MusicSection | null {
  const r = readMusic(project.music)
  return r.status === 'ok' && r.section.tracks.length > 0 ? r.section : null
}

export type CombinedMusicDecision = 'mix' | 'off' | 'warn'

/**
 * Whether this export adds the music lanes. Only batch 0 (the edited timeline; other batches are generated variations the
 * music was not placed against). `warn`: the music would be mixed but nothing can render it, so the export says so.
 */
export function combinedMusicDecision(o: { flag: boolean; batch: number; hasMusic: boolean; hasHook: boolean }): CombinedMusicDecision {
  if (!o.flag || !o.hasMusic) return 'off'
  if (o.batch !== 0 || !o.hasHook) return 'warn'
  return 'mix'
}

export const MUSIC_NOT_MIXED = 'The music lanes are not in this export: only the edited timeline (not generated variations) can include them, and only when the audio engine can render them.'

/**
 * Sums the video mix (32-bit float, already through its master and trimmed to the range) and the music render into the
 * export's audio, encoded with `quality`. `sealed`: both inputs are sealed scratch files and so is the result (lossless:
 * sealed `quality` codec; lossy with `sealedMix`: sealed float the compose run encodes; lossy without: a plain encoded
 * file, like `mix.ts`). The music file is removed here, also on failure.
 */
export async function combineMix(o: {
  video: string | null
  music: CombinedMusicResult
  plan: CombinedMusicPlan
  quality: AudioQuality
  work: string
  signal: AbortSignal
  sealed: boolean
  sealedMix: boolean
  onWarning?: (text: string) => void
}): Promise<string> {
  try {
    if (o.music.sealed !== o.sealed) throw new Error('The music render was not protected like this export, so it was not used.')
    const graph = combineGraph(o.plan, o.video !== null)
    const files = o.video ? [o.video, o.music.file] : [o.music.file]
    const enc = audioOut(o.quality)
    const lossless = sealedAudioExt(o.quality.codec)
    const ext = o.sealed && o.sealedMix ? lossless ?? '.nut' : null
    const out = ext ? await scratchPath(ext) : path.join(o.work, `combined${path.extname(enc.file)}`)
    const tail = ['-filter_complex', graph, '-map', '[out]']
    if (ext) {
      await scratchFfmpegTransform({ files, dst: out, signal: o.signal, args: (ins) => [...ins.flat(), ...tail, ...(lossless ? sealedAudioArgs(enc.args) : sealedLossyPcmArgs(enc.args))] })
    } else if (o.sealed) {
      await scratchFfmpegRead({ files, bin: FFMPEG, signal: o.signal, args: (ins) => ['-y', ...ins.flat(), ...tail, ...enc.args, out] })
    } else {
      await runFfmpeg([...files.flatMap((f) => ['-i', f]), ...tail, ...enc.args, out], { signal: o.signal })
    }
    const peak = await measurePeak(out, !!ext, o.signal)
    if (peak !== null && peak > -0.1) {
      const db = peak >= 0.05 ? `peaks at +${peak.toFixed(1)} dB` : 'peaks at full scale'
      o.onWarning?.(`The sound distorts with the music added (${db}): lower the music or video levels.`)
    }
    return out
  } finally {
    await scratchRemove(o.music.file).catch(() => {})
  }
}

/**
 * The FFmpeg graph: music resampled to the mix rate, delayed by the lead pad, padded/trimmed to the range; summed with the
 * video mix (input 0 when present) channel by channel with unit gain (`amerge` + `pan`, an exact sum on every FFmpeg build).
 */
export function combineGraph(plan: CombinedMusicPlan, withVideo: boolean): string {
  const fit = `apad,atrim=end_sample=${plan.totalOut},asetpts=N/SR/TB`
  const m = withVideo ? 1 : 0
  const music = [
    `[${m}:a:0]aresample=${COMBINED_MIX_RATE}`,
    'aformat=sample_fmts=fltp:channel_layouts=stereo',
    ...(plan.leadPadOut > 0 ? [`adelay=delays=${plan.leadPadOut}S:all=1`] : []),
    fit
  ].join(',')
  if (!withVideo) return `${music}[out]`
  const video = `[0:a:0]aresample=${COMBINED_MIX_RATE},aformat=sample_fmts=fltp:channel_layouts=stereo,${fit}`
  return `${video}[v];${music}[m];[v][m]amerge=inputs=2,pan=stereo|c0=c0+c2|c1=c1+c3[out]`
}

async function measurePeak(file: string, sealed: boolean, signal: AbortSignal): Promise<number | null> {
  let log = ''
  const onStderr = (t: string): void => {
    log = t
  }
  const af = ['-af', 'astats=measure_perchannel=none:measure_overall=Peak_level', '-f', 'null', '-']
  if (sealed) await scratchFfmpegRead({ files: [file], bin: FFMPEG, signal, onStderr, args: ([input]) => [...input, ...af] })
  else await runFfmpeg(['-i', file, ...af], { signal, onStderr })
  // Same reading as `mix.ts` `peakDb` (not imported: mix.ts pulls the image workers into this module's graph).
  const last = [...log.matchAll(/Peak level dB:\s*(-?inf|-?[\d.]+)/g)].pop()?.[1]
  if (last === undefined) return null
  return last.endsWith('inf') ? -Infinity : Number(last)
}
