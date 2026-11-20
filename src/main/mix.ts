import { mediaStat } from './protectedPaths'
import path from 'node:path'
import { audioOut } from './encoders'
import { FFMPEG, probeMedia, runFfmpeg } from './ffmpeg'
import { sealedAudioArgs, sealedAudioExt, sealedLossyPcmArgs, scratchFfmpegRead, scratchFfmpegTransform, scratchFfmpegWrite, scratchPath, scratchRemove } from './scratch'
import { mapLimit } from './limits'
import { defaultAudio, type AudioQuality } from '../shared/audioQuality'
import { getMeta } from './metaCache'
import { scheduler } from './scheduler'
import { volumeEnvelopeFilter } from '../shared/montage/kfExpr'
import { atempoChain } from '../shared/montage/speed'
import { audioEvents, audioMix, fadeFilter, loudnessKey, normalizeGain, type AudioEvent, type Loudness } from '../shared/montage/audio'
import { ffmpegGateFilter } from '../shared/montage/clipLoudness'
import { activeBands, ffmpegBand } from '../shared/montage/eq'
import type { Arrangement } from '../shared/montage/model'
import type { Project } from '../shared/types'
import { integratedLufs, masterFilters } from './mixGraph'

/**
 * The export's sound: every event of `audioEvents` (the list the preview plays) cut from its
 * source, through its EQ, given its gain and fades, placed at its sample and summed without
 * normalising. Events are mixed in groups into 32-bit float partials and the partials are summed;
 * then come the master EQ, the master gain (with the measured normalization gain, when on) and the
 * optional limiter, and the result is encoded.
 */

const RATE = 48000
/** Inputs per FFmpeg process. */
const GROUP = 32

const num = (n: number): string => n.toFixed(6)

function eventChain(e: AudioEvent, input: number, label: string): string {
  const samples = Math.max(1, Math.round(e.duration * RATE))
  const fades = e.fades.map((f) => fadeFilter(f, e.duration)).filter((f): f is string => !!f)
  // Chain order: see shared/montage/clipLoudness.ts (gate after atrim, before EQ + gain).
  return [
    `[${input}:a:0]asetpts=PTS-STARTPTS`,
    `aresample=${RATE}`,
    'aformat=sample_fmts=fltp:channel_layouts=stereo',
    // Clip speed: `atempo` keeps the pitch (chained below 0.5×).
    ...atempoChain(e.rate ?? 1),
    `atrim=end_sample=${samples}`,
    ...(e.gate ? [ffmpegGateFilter(e.gate)] : []),
    ...(e.eq ?? []).map(ffmpegBand),
    `volume=${num(e.gain)}:precision=float`,
    ...(e.kfDb?.length ? [volumeEnvelopeFilter(e.kfDb)] : []),
    ...fades,
    `adelay=delays=${Math.max(0, Math.round(e.at * RATE))}S:all=1`
  ].join(',') + label
}

/** Sums `inputs` labelled streams and pads or cuts the result to exactly `total` samples. */
const sumTo = (labels: string[], total: number): string =>
  labels.length === 1
    ? `${labels[0]}apad=whole_len=${total},atrim=end_sample=${total}[out]`
    : `${labels.join('')}amix=inputs=${labels.length}:normalize=0:duration=longest:dropout_transition=0,apad=whole_len=${total},atrim=end_sample=${total}[out]`

async function hasSound(file: string, signal: AbortSignal): Promise<boolean> {
  const st = await mediaStat(file)
  if (!st) return false
  const meta = await getMeta(file, st.size, Math.round(st.mtimeMs))
  if (meta) return meta.hasAudio
  return (await probeMedia(file, signal).catch(() => null))?.hasAudio ?? false
}

const WANT = { lane: 'work' as const, priority: 'background' as const, threads: 2, memMB: 300 }

/** The events that are heard: those whose files have sound. */
async function heardEvents(all: AudioEvent[], signal: AbortSignal): Promise<AudioEvent[]> {
  const paths = [...new Set(all.filter((e) => !e.synth).map((e) => e.path).filter(Boolean))]
  const sound = new Map<string, boolean>()
  await mapLimit(paths, 4, async (p) => {
    sound.set(p, await hasSound(p, signal))
  }, signal)
  return all.filter((e) => (e.synth || sound.get(e.path)) && e.gain > 0 && e.duration > 0)
}

/**
 * Integrated LUFS of a trimmed source window (CE-clip-normalize). Measures the file alone
 * (no clip EQ / gain / gate) so the written gain matches `clipNormalizeGain`.
 */
export async function measureClipLoudness(
  file: string,
  inSec: number,
  durationSec: number,
  signal: AbortSignal
): Promise<number | null> {
  if (!(durationSec > 0) || !file) return null
  let log = ''
  const ss = Math.max(0, inSec)
  const t = Math.max(0.01, durationSec)
  await scheduler.run(WANT, () =>
    runFfmpeg(
      ['-ss', String(ss), '-t', String(t), '-i', file, '-map', '0:a:0?', '-vn', '-sn', '-dn', '-af', 'ebur128=framelog=quiet', '-f', 'null', '-'],
      {
        signal,
        onStderr: (chunk) => {
          log = chunk
        }
      }
    ), signal)
  return integratedLufs(log)
}

/** Integrated loudness (LUFS) of `file` through `filters`, or null when it is silent. */
async function measureLoudness(file: string, filters: string[], signal: AbortSignal, sealed = false): Promise<number | null> {
  let log = ''
  const af = [...filters, 'ebur128=framelog=quiet'].join(',')
  await scheduler.run(WANT, () =>
    sealed
      ? scratchFfmpegRead({
          files: [file],
          bin: FFMPEG,
          signal,
          args: ([input]) => [...input, '-af', af, '-f', 'null', '-'],
          onStderr: (t) => {
            log = t
          }
        }).then(() => undefined)
      : runFfmpeg(['-i', file, '-af', af, '-f', 'null', '-'], {
          signal,
          onStderr: (t) => {
            log = t
          }
        }), signal)
  return integratedLufs(log)
}

/**
 * Measures the montage's loudness as normalization sees it (the summed sound through the master EQ)
 * for the preview, which then plays the same gain the export will use.
 */
export async function measureMix(project: Project, a: Arrangement, duration: number, work: string, signal: AbortSignal, sealed = false): Promise<Loudness> {
  const mix = audioMix(project.render)
  const all = audioEvents(project, a)
  const key = loudnessKey(all, mix, duration)
  const events = await heardEvents(all, signal)
  if (!events.length) return { key, lufs: null }
  const scratch: string[] = []
  try {
    const sum = await sumEvents(events, Math.round(duration * RATE), work, signal, sealed ? scratch : undefined)
    return { key, lufs: await measureLoudness(sum, activeBands(mix.eq).map(ffmpegBand), signal, sealed) }
  } finally {
    for (const f of scratch) await scratchRemove(f).catch(() => {})
  }
}

/**
 * Mixes the montage's sound into `work/audio.m4a`. Returns null when nothing is heard. Calls
 * `onWarning` when the result would clip.
 */
export async function mixAudio(
  project: Project,
  a: Arrangement,
  duration: number,
  work: string,
  signal: AbortSignal,
  onWarning?: (text: string) => void,
  quality: AudioQuality = defaultAudio('mp4'),
  /** Only this part (seconds of the montage) is kept. */
  range?: { start: number; end: number },
  /** Protected content: the partials and the sum are sealed scratch (NUT, session key), never plain WAV in `work`. */
  sealed = false,
  /** With `sealed`: the final mix is sealed too (default). False keeps an encoded plain `audio.*` (`sealedLossyOk` false). */
  sealedMix = sealed
): Promise<string | null> {
  const mix = audioMix(project.render)
  const events = await heardEvents(audioEvents(project, a), signal)
  if (!events.length) return null
  const scratch: string[] = []
  try {
    const sum = await sumEvents(events, Math.round(duration * RATE), work, signal, sealed ? scratch : undefined)
    return await encodeMix(sum, mix, range, quality, work, signal, onWarning, sealed, sealedMix)
  } finally {
    for (const f of scratch) await scratchRemove(f).catch(() => {})
  }
}

async function encodeMix(
  sum: string,
  mix: ReturnType<typeof audioMix>,
  range: { start: number; end: number } | undefined,
  quality: AudioQuality,
  work: string,
  signal: AbortSignal,
  onWarning: ((text: string) => void) | undefined,
  sealed: boolean,
  sealedMix: boolean
): Promise<string> {
  let normalizeDb = 0
  if (mix.normalize) {
    const lufs = await measureLoudness(sum, activeBands(mix.eq).map(ffmpegBand), signal, sealed)
    normalizeDb = normalizeGain(lufs, mix.normalize.target)
  }
  const master = masterFilters(mix, normalizeDb)
  if (range) master.push(`atrim=start=${num(range.start)}:end=${num(range.end)}`, 'asetpts=PTS-STARTPTS')
  // AAC rings past full scale when loud sound starts on the very first sample; a de-click fade avoids it.
  master.push('afade=t=in:d=0.02')
  const enc = audioOut(quality)
  // Sealed lossless mix (PCM/FLAC): a sealed NUT the compose run reads through `mmenc:`, never `audio.*` in `work`.
  // Lossy codecs (AAC/MP3/Opus): a sealed float-PCM mix the compose run encodes (see `sealedLossyPcmArgs`), never `audio.*` in `work`.
  const lossless = sealedAudioExt(quality.codec)
  // `sealedMix` false with `sealed` true (AAC in Matroska, not provably equal): the encoded plain `audio.*` stays, its input is sealed.
  const ext = sealed && sealedMix ? lossless ?? '.nut' : null
  const out = ext ? await scratchPath(ext) : path.join(work, enc.file)
  await scheduler.run(
    WANT,
    () =>
      ext
        ? scratchFfmpegTransform({ files: [sum], dst: out, signal, args: ([input]) => [...input, '-af', master.join(','), ...(lossless ? sealedAudioArgs(enc.args) : sealedLossyPcmArgs(enc.args))] })
        : sealed
        ? scratchFfmpegRead({ files: [sum], bin: FFMPEG, signal, args: ([input]) => ['-y', ...input, '-af', master.join(','), ...enc.args, out] }).then(() => undefined)
        : runFfmpeg(['-i', sum, '-af', master.join(','), ...enc.args, out], { signal }),
    signal
  )
  // Measured on the encoded file: that is what plays.
  let log = ''
  await runFfmpeg(['-i', out, '-af', 'astats=measure_perchannel=none:measure_overall=Peak_level', '-f', 'null', '-'], {
    signal,
    onStderr: (t) => {
      log = t
    }
  })
  const peak = peakDb(log)
  if (peak !== null && peak > -0.1) {
    const db = peak >= 0.05 ? `peaks at +${peak.toFixed(1)} dB` : 'peaks at full scale'
    onWarning?.(
      mix.limiter
        ? `The sound distorts (${db}) even with the limiter: lower the levels.`
        : `The sound distorts (${db}): lower the levels${mix.normalize ? ', lower the normalization target' : ''} or turn on the limiter.`
    )
  }
  return out
}

/** Every event placed and summed into one 32-bit float WAV of exactly `total` samples. */
async function sumEvents(events: AudioEvent[], total: number, work: string, signal: AbortSignal, scratch?: string[]): Promise<string> {
  const want = WANT
  const partials: string[] = []
  // `scratch` given = sealed: every intermediate is a sealed NUT file (same f32 samples) the caller removes, no plain file in `work`.
  const sealedOut = async (): Promise<string> => {
    const f = await scratchPath('.nut')
    scratch!.push(f)
    return f
  }
  for (let g = 0; g * GROUP < events.length; g++) {
    const group = events.slice(g * GROUP, (g + 1) * GROUP)
    const inputs = group.flatMap((e) => {
      // CE-generators: lavfi sine (never a media file / RT engine).
      if (e.synth) {
        const amp = Math.pow(10, e.synth.levelDb / 20)
        const lavfi = `sine=frequency=${e.synth.hz}:sample_rate=${RATE},volume=${amp.toFixed(8)}`
        return ['-f', 'lavfi', '-t', num(e.duration + 0.05), '-i', lavfi]
      }
      return [...(e.loop ? ['-stream_loop', '-1'] : []), '-ss', num(e.in), '-t', num(e.duration * (e.rate ?? 1) + 0.1), '-i', e.path]
    })
    const chains = group.map((e, i) => eventChain(e, i, `[e${i}]`))
    const graph = `${chains.join(';')};${sumTo(group.map((_, i) => `[e${i}]`), total)}`
    const out = scratch ? await sealedOut() : path.join(work, `mix_${g}.wav`)
    const args = [...inputs, '-filter_complex', graph, '-map', '[out]', '-c:a', 'pcm_f32le']
    await scheduler.run(want, () => (scratch ? scratchFfmpegWrite({ args, dst: out, signal }) : runFfmpeg([...args, out], { signal })), signal)
    partials.push(out)
  }
  // Sum the partials (in groups, so no process opens hundreds of files).
  let level = partials
  let round = 0
  while (level.length > 1) {
    const next: string[] = []
    for (let i = 0; i < level.length; i += GROUP) {
      const group = level.slice(i, i + GROUP)
      if (group.length === 1) {
        next.push(group[0])
        continue
      }
      const graph = sumTo(group.map((_, k) => `[${k}:a]`), total)
      if (scratch) {
        const out = await sealedOut()
        await scheduler.run(
          want,
          () => scratchFfmpegTransform({ files: group, args: (ins) => [...ins.flat(), '-filter_complex', graph, '-map', '[out]', '-c:a', 'pcm_f32le'], dst: out, signal }),
          signal
        )
        next.push(out)
        // The consumed partials are no longer needed: remove them now so a long mix holds few sealed files.
        for (const f of group) await scratchRemove(f).catch(() => {})
        continue
      }
      const out = path.join(work, `sum_${round}_${i}.wav`)
      await scheduler.run(want, () => runFfmpeg([...group.flatMap((f) => ['-i', f]), '-filter_complex', graph, '-map', '[out]', '-c:a', 'pcm_f32le', out], { signal }), signal)
      next.push(out)
    }
    level = next
    round++
  }
  return level[0]
}

/** The overall peak from an `astats` log, in dBFS. */
export function peakDb(log: string): number | null {
  const all = [...log.matchAll(/Peak level dB:\s*(-?inf|-?[\d.]+)/g)]
  const last = all[all.length - 1]?.[1]
  if (last === undefined) return null
  return last.endsWith('inf') ? -Infinity : Number(last)
}
