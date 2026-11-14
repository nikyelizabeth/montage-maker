/**
 * FFmpeg decode of an audio source to interleaved stereo float32 at the project rate, delivered in bounded chunks with
 * backpressure (DAW-B7a). Electron-free: the caller passes the ffmpeg binary and an input.
 *
 * - FFmpeg only decodes and resamples (`aresample`, swr: filter_size 64, phase_shift 14, cutoff 0.97 = high quality, no dither
 *   because the output is float). Channel mixing is done here by the documented rules in `shared/audioStream.ts`, so it is
 *   testable and the same for every source.
 * - Backpressure: chunks are produced by an async generator reading FFmpeg's stdout. While the consumer awaits (for example the
 *   credit window), nothing reads the pipe, so FFmpeg blocks on a full pipe. Aborting kills the process.
 * - Protected media: the input is a Readable (decrypted in memory by the caller) fed to `-i pipe:0`; no file is written.
 *   For plain files pass `{ path }` (re-validated by the caller; never taken from the renderer verbatim).
 */
import { spawn } from 'node:child_process'
import type { Readable } from 'node:stream'
import { resampleFilter, type SrcQuality } from '../shared/srcQuality'
import { DEFAULT_CHUNK_FRAMES, MAX_CHUNK_FRAMES, MAX_SOURCE_CHANNELS, downmixToStereo } from '../shared/audioStream'

export type DecodeInput = { path: string } | { stream: Readable }

export interface DecodeOptions {
  /** ffmpeg executable. */
  bin: string
  input: DecodeInput
  /** Project sample rate to resample to. */
  sampleRate: number
  /** Channel count of the source (from probe); 1..8, 7 is refused. */
  sourceChannels: number
  /** Output frames per chunk (default 32768). */
  chunkFrames?: number
  signal?: AbortSignal
  /** Resampler quality (ME-6). Default 'highest'. */
  quality?: SrcQuality
  /** Two source channels (0-based) delivered as L/R unmixed, instead of the stereo downmix (true-stereo impulse responses). */
  pick?: [number, number]
}

/** Interleaved stereo made of two channels of an interleaved `ch`-channel buffer, without mixing. */
export function pickChannels(src: Float32Array, ch: number, pick: readonly [number, number]): Float32Array {
  const frames = Math.floor(src.length / ch)
  const out = new Float32Array(frames * 2)
  for (let i = 0; i < frames; i++) {
    out[2 * i] = src[i * ch + pick[0]]!
    out[2 * i + 1] = src[i * ch + pick[1]]!
  }
  return out
}

export interface DecodedPcmChunk {
  /** Frame offset of this chunk in the decoded clip. */
  offsetFrames: number
  /** Interleaved stereo float32. */
  samples: Float32Array
}

/** ffmpeg arguments: decode, resample, raw little-endian float to stdout, source channel layout kept. */
export function decodeArgs(o: Pick<DecodeOptions, 'input' | 'sampleRate' | 'sourceChannels' | 'quality'>): string[] {
  const input = 'path' in o.input ? o.input.path : 'pipe:0'
  return [
    '-v', 'error', '-nostdin', '-hide_banner',
    '-i', input,
    '-vn', '-sn', '-dn',
    '-map', '0:a:0',
    '-af', resampleFilter(o.quality),
    '-ar', String(o.sampleRate),
    '-ac', String(o.sourceChannels),
    '-f', 'f32le', '-acodec', 'pcm_f32le',
    'pipe:1'
  ]
}

/**
 * Decodes and yields chunks in order. Throws when FFmpeg fails (nonzero exit with no output, or a truncated stream is still
 * delivered up to the failure point and then the error is thrown). The return value of the generator is the total frame count.
 */
export async function* decodeToStereo(o: DecodeOptions): AsyncGenerator<DecodedPcmChunk, number, void> {
  const ch = o.sourceChannels
  if (!Number.isInteger(ch) || ch < 1 || ch > MAX_SOURCE_CHANNELS || ch === 7) throw new Error(`unsupported channel count ${ch}`)
  const chunkFrames = o.chunkFrames ?? DEFAULT_CHUNK_FRAMES
  if (!Number.isInteger(chunkFrames) || chunkFrames < 1 || chunkFrames > MAX_CHUNK_FRAMES) throw new Error('bad chunk size')
  if (o.signal?.aborted) throw new Error('aborted')
  const pick = o.pick
  if (pick && !pick.every((c) => Number.isInteger(c) && c >= 0 && c < ch)) throw new Error('bad channel pick')

  const child = spawn(o.bin, decodeArgs(o), { stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true })
  let stderr = ''
  child.stderr.on('data', (d: Buffer) => { if (stderr.length < 4000) stderr += d.toString() })
  const exited = new Promise<number>((resolve) => {
    child.on('error', (e) => { stderr += String(e); resolve(-1) })
    child.on('close', (code) => resolve(code ?? -1))
  })
  const kill = (): void => { child.kill() }
  o.signal?.addEventListener('abort', kill, { once: true })
  if ('stream' in o.input) {
    child.stdin.on('error', () => { /* ffmpeg closed its input early */ })
    o.input.stream.on('error', () => child.stdin.destroy())
    o.input.stream.pipe(child.stdin)
  } else {
    child.stdin.end()
  }

  const frameBytes = ch * 4
  const wantBytes = chunkFrames * frameBytes
  let pending: Buffer[] = []
  let pendingBytes = 0
  let offset = 0
  const take = (n: number): Buffer => {
    const all = pending.length === 1 ? pending[0]! : Buffer.concat(pending)
    const head = all.subarray(0, n)
    const rest = all.subarray(n)
    pending = rest.length ? [rest] : []
    pendingBytes = rest.length
    return head
  }
  const toChunk = (buf: Buffer): DecodedPcmChunk => {
    const aligned = new Float32Array(buf.length / 4)
    for (let i = 0; i < aligned.length; i++) aligned[i] = buf.readFloatLE(i * 4)
    const samples = pick ? pickChannels(aligned, ch, pick) : downmixToStereo(aligned, ch)
    const c = { offsetFrames: offset, samples }
    offset += samples.length / 2
    return c
  }
  try {
    for await (const piece of child.stdout as AsyncIterable<Buffer>) {
      if (o.signal?.aborted) throw new Error('aborted')
      pending.push(piece)
      pendingBytes += piece.length
      while (pendingBytes >= wantBytes) yield toChunk(take(wantBytes))
    }
    const whole = pendingBytes - (pendingBytes % frameBytes)
    if (whole > 0) yield toChunk(take(whole))
    const code = await exited
    if (o.signal?.aborted) throw new Error('aborted')
    if (code !== 0) throw new Error(`decode failed: ${stderr.trim().split('\n').pop() ?? code}`)
    return offset
  } finally {
    o.signal?.removeEventListener('abort', kill)
    // Teardown ownership: do not return (gen.return(), abort, error) until the process has really closed. kill() is
    // asynchronous; returning earlier let callers delete or reuse the input file while ffmpeg still held it open
    // (Windows EPERM/EBUSY, QA-audio-lifecycle-reproduction). 'close' also fires after a spawn error.
    if (child.exitCode === null) child.kill()
    await exited
  }
}
