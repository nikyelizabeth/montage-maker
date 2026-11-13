// Browser export: WebCodecs H.264 (+ optional AAC) + mp4-muxer (MIT). No ffmpeg.wasm (GPL, spec section 12).
import { ArrayBufferTarget, Muxer } from 'mp4-muxer'

export interface ExportOptions {
  width: number
  height: number
  fps: number
  frames: number
  bitrate?: number
  /** Return the frame for index i (0-based). The caller owns nothing after return; we close it. */
  frameAt(i: number): Promise<VideoFrame> | VideoFrame
  /** Optional PCM (planar float) music; truncated or padded with silence to the video length. */
  audio?: {
    sampleRate: number
    /** Interleaved Float32 mono or stereo samples covering at least the video duration. */
    channelData: Float32Array[]
  }
}

async function encodeAudio(
  muxer: Muxer<ArrayBufferTarget>,
  audio: NonNullable<ExportOptions['audio']>,
  durationSec: number,
): Promise<void> {
  if (typeof AudioEncoder === 'undefined') return
  const numberOfChannels = Math.min(2, Math.max(1, audio.channelData.length))
  let failure: unknown = null
  const enc = new AudioEncoder({
    output: (chunk, meta) => muxer.addAudioChunk(chunk, meta),
    error: (e) => { failure = e },
  })
  try {
    enc.configure({
      codec: 'mp4a.40.2',
      sampleRate: audio.sampleRate,
      numberOfChannels,
      bitrate: 128_000,
    })
  } catch {
    // AAC may be unavailable; export video-only rather than fail the whole job.
    enc.close()
    return
  }
  const frameSamples = 1024
  const totalSamples = Math.ceil(durationSec * audio.sampleRate)
  for (let offset = 0; offset < totalSamples && !failure; offset += frameSamples) {
    const n = Math.min(frameSamples, totalSamples - offset)
    const data = new Float32Array(n * numberOfChannels)
    for (let ch = 0; ch < numberOfChannels; ch++) {
      const src = audio.channelData[ch] ?? audio.channelData[0]
      for (let i = 0; i < n; i++) data[i * numberOfChannels + ch] = src[offset + i] ?? 0
    }
    const buf = new AudioData({
      format: numberOfChannels === 1 ? 'f32' : 'f32',
      sampleRate: audio.sampleRate,
      numberOfFrames: n,
      numberOfChannels,
      timestamp: Math.round((offset / audio.sampleRate) * 1_000_000),
      data,
      layout: 'interleaved',
    })
    enc.encode(buf)
    buf.close()
  }
  await enc.flush()
  enc.close()
  if (failure) throw failure
}

export async function exportMp4(o: ExportOptions): Promise<Uint8Array> {
  if (typeof VideoEncoder === 'undefined') throw new Error('WebCodecs is not available in this browser')
  const target = new ArrayBufferTarget()
  const muxer = new Muxer({
    target,
    video: { codec: 'avc', width: o.width, height: o.height },
    audio: o.audio ? { codec: 'aac', numberOfChannels: Math.min(2, Math.max(1, o.audio.channelData.length)), sampleRate: o.audio.sampleRate } : undefined,
    fastStart: 'in-memory',
  })
  let failure: unknown = null
  const enc = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: (e) => { failure = e },
  })
  enc.configure({ codec: 'avc1.640028', width: o.width, height: o.height, bitrate: o.bitrate ?? 4_000_000, framerate: o.fps })
  for (let i = 0; i < o.frames && !failure; i++) {
    const f = await o.frameAt(i)
    enc.encode(f, { keyFrame: i % (o.fps * 2) === 0 })
    f.close()
    if (enc.encodeQueueSize > 8) await enc.flush()
  }
  await enc.flush()
  enc.close()
  if (failure) throw failure
  if (o.audio) await encodeAudio(muxer, o.audio, o.frames / o.fps)
  muxer.finalize()
  return new Uint8Array(target.buffer)
}
