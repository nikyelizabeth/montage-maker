import path from 'node:path'
import { writeFile } from 'node:fs/promises'
import { audioOut } from './encoderArgs'
import { FFMPEG, runFfmpeg } from './ffmpeg'
import { mapLimit } from './limits'
import { scheduler } from './scheduler'
import { sealedAudioArgs, sealedAudioExt, sealedLossyPcmArgs, scratchFfmpegRead, scratchFfmpegTransform, scratchFfmpegWrite, scratchPath, scratchRemove } from './scratch'
import { defaultAudio, type AudioQuality } from '../shared/audioQuality'
import type { AudioTrack, RenderSettings } from '../shared/types'

/** Seconds as an FFmpeg time argument. */
export const sec = (n: number): string => n.toFixed(3)

/** One line of a concat-demuxer list file. */
export const listLine = (f: string): string => `file '${f.replace(/\\/g, '/').replace(/'/g, "'\\''")}'`

/**
 * Mixes the music into one file (with the export's audio settings) so the final encode has a single audio input.
 * Control thread. `sealed` (protected content): the per-track PCM and the joined sequence are sealed scratch (NUT, session
 * key), never plain WAV; the final mix is still a plain file in `work` (the restricted private job folder).
 */
export async function renderAudio(
  audio: AudioTrack[],
  s: RenderSettings,
  duration: number,
  work: string,
  signal: AbortSignal,
  quality: AudioQuality = defaultAudio('mp4'),
  range?: { start: number; end: number },
  sealed = false,
  /** With `sealed`: the final mix is sealed too (default). False keeps an encoded plain `audio.*` (`sealedLossyOk` false). */
  sealedMix = sealed
): Promise<string | null> {
  const audioLen = audio.reduce((sum, t) => sum + t.duration, 0)
  if (!audio.length || audioLen <= 0) return null
  const distinct = [...new Set(audio.map((t) => t.path))]
  const normalized = new Map<string, string>()
  const scratch: string[] = []
  const fade = Math.min(s.audioFadeOut, duration / 2)
  let af = `apad,atrim=end=${sec(duration)}`
  if (fade > 0) af += `,afade=t=out:st=${sec(duration - fade)}:d=${sec(fade)}`
  if (range) af += `,atrim=start=${sec(range.start)}:end=${sec(range.end)},asetpts=PTS-STARTPTS`
  const enc = audioOut(quality)
  const out = path.join(work, enc.file)
  const repeats = s.loopAudio && audioLen < duration ? Math.ceil(duration / audioLen) : 1
  const pcm = ['-vn', '-ac', '2', '-ar', '48000', '-c:a', 'pcm_s16le']
  try {
    await mapLimit(distinct, 2, async (p, i) => {
      const dst = sealed ? await scratchPath('.nut') : path.join(work, `track_${i}.wav`)
      if (sealed) scratch.push(dst)
      await scheduler.run(
        { lane: 'work', priority: 'background', threads: 1, memMB: 100 },
        () => (sealed ? scratchFfmpegWrite({ args: ['-i', p, ...pcm], dst, signal }) : runFfmpeg(['-i', p, ...pcm, dst], { signal })),
        signal
      )
      normalized.set(p, dst)
    }, signal)
    if (!sealed) {
      const sequence = Array.from({ length: repeats }, () => audio.map((t) => normalized.get(t.path)!)).flat()
      const list = path.join(work, 'audio.txt')
      await writeFile(list, sequence.map(listLine).join('\n'))
      await runFfmpeg(['-f', 'concat', '-safe', '0', '-i', list, '-af', af, ...enc.args, out], { signal })
      return out
    }
    // Sealed: the tracks are joined once into one sealed NUT (concat filter: same PCM, no resampling), then looped as one input.
    let joined = normalized.get(audio[0].path)!
    if (audio.length > 1) {
      joined = await scratchPath('.nut')
      scratch.push(joined)
      await scratchFfmpegTransform({
        files: audio.map((t) => normalized.get(t.path)!),
        args: (inputs) => [...inputs.flat(), '-filter_complex', `${audio.map((_, k) => `[${k}:a]`).join('')}concat=n=${audio.length}:v=0:a=1[a]`, '-map', '[a]', '-c:a', 'pcm_s16le'],
        dst: joined,
        signal
      })
    }
    // Lossy codec: a sealed float-PCM mix that the compose run encodes (see `sealedLossyPcmArgs`); lossless: the final file itself.
    if (!sealedMix && !sealedAudioExt(quality.codec)) {
      await scratchFfmpegRead({
        files: [joined],
        bin: FFMPEG,
        signal,
        args: ([input]) => ['-y', ...(repeats > 1 ? ['-stream_loop', String(repeats - 1)] : []), ...input, '-af', af, ...enc.args, out]
      })
      return out
    }
    const ext = sealedAudioExt(quality.codec) ?? '.nut'
    const outArgs = sealedAudioExt(quality.codec) ? sealedAudioArgs(enc.args) : sealedLossyPcmArgs(enc.args)
    const sealedOut = await scratchPath(ext)
    await scratchFfmpegTransform({
      files: [joined],
      dst: sealedOut,
      signal,
      args: ([input]) => [...(repeats > 1 ? ['-stream_loop', String(repeats - 1)] : []), ...input, '-af', af, ...outArgs]
    })
    return sealedOut
  } finally {
    for (const f of scratch) await scratchRemove(f).catch(() => {})
  }
}
