/**
 * FLAC / MP3 encoding of a mix render (DAW-D17). The bundled FFmpeg reads the render as WAV on stdin and writes the encoded file on
 * stdout, which goes straight into the real sink (`plainSink` or the MMENC2 `encryptedSink`). Nothing is written to a temp file, so a
 * protected render never has plaintext audio on disk; a cancel or failure aborts the inner sink (no partial file).
 *
 * Deterministic: `-bitexact` (no encoder/version tag), fixed arguments. Known limits (documented in docs/DAW-AUDIO-SERVICE.md): stdout
 * is not seekable, so FFmpeg leaves the FLAC STREAMINFO total sample count at 0 (patched here from the WAV head's declared length,
 * FIX-REVIEW-1.6.9; the MD5 stays unset), and MP3 has no Xing/LAME header (no gapless info; the encoder
 * delay of ~1105 samples is not trimmed by players that ignore it).
 */
import { spawn } from 'node:child_process'
import type { RenderContainer, RenderTags } from '../shared/audioRender'
import { DEFAULT_MP3_KBPS } from '../shared/audioRender'
import { MP3_NOT_IN_BUILD } from '../shared/audioQuality'
import { resolveBuildProfile, type BuildProfileId } from '../shared/codecBackends'
import { FFMPEG } from './ffmpeg'
import type { RenderSink } from './audioRender'

export interface EncodeOptions {
  container: 'flac' | 'mp3'
  bitDepth: 16 | 24 | 32
  kbps?: number
  title?: string
  tags?: RenderTags
  /** Test hook: a different binary. */
  bin?: string
}

/** Public-safe builds have no MP3 encoder (libmp3lame is not in that FFmpeg): MP3 renders are refused with MP3_NOT_IN_BUILD. */
export const encodeArgs = (o: EncodeOptions, profile: BuildProfileId = resolveBuildProfile()): string[] => {
  if (o.container === 'mp3' && profile === 'public-safe') throw new Error(MP3_NOT_IN_BUILD)
  const a =['-hide_banner', '-loglevel', 'error', '-nostdin', '-f', 'wav', '-i', 'pipe:0', '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact', '-vn']
  if (o.title) a.push('-metadata', `title=${o.title}`)
  // FFmpeg maps these generic keys to Vorbis comments (FLAC) and ID3v2.3 frames (MP3). ISRC has no generic key: Vorbis
  // uses ISRC, ID3 the TSRC frame. Values are argv elements (no shell); the request validator refused control characters.
  const t = o.tags ?? {}
  const keys: [string, string | undefined][] = [
    ['artist', t.artist], ['album', t.album], ['date', t.year], ['track', t.track], ['genre', t.genre], ['comment', t.comment], [o.container === 'flac' ? 'ISRC' : 'TSRC', t.isrc]
  ]
  for (const [k, v] of keys) if (v) a.push('-metadata', `${k}=${v}`)
  if (o.container === 'flac') a.push('-c:a', 'flac', '-sample_fmt', o.bitDepth === 16 ? 's16' : 's32', ...(o.bitDepth === 24 ? ['-bits_per_raw_sample', '24'] : []), '-f', 'flac')
  else a.push('-c:a', 'libmp3lame', '-b:a', `${o.kbps ?? DEFAULT_MP3_KBPS}k`, '-write_xing', '0', '-id3v2_version', '3', '-f', 'mp3')
  a.push('pipe:1')
  return a
}

/**
 * The WAV head written by the renderer (`wavHeader`, plain or extensible fmt): offset of the PCM data, its declared
 * byte length and the frame size. 'more' while the head is incomplete; null when it is not a usable WAV head
 * (unknown/streaming size), in which case nothing is patched.
 */
export function parseWavHead(b: Buffer): { dataStart: number; dataBytes: number; blockAlign: number } | 'more' | null {
  if (b.length < 12) return 'more'
  if (b.toString('latin1', 0, 4) !== 'RIFF' || b.toString('latin1', 8, 12) !== 'WAVE') return null
  let at = 12
  let blockAlign = 0
  while (at + 8 <= b.length) {
    const id = b.toString('latin1', at, at + 4)
    const size = b.readUInt32LE(at + 4)
    if (id === 'data') {
      if (blockAlign <= 0 || size === 0xffffffff || size % blockAlign !== 0) return null
      return { dataStart: at + 8, dataBytes: size, blockAlign }
    }
    if (id === 'fmt ') {
      if (at + 8 + 14 > b.length) return 'more'
      blockAlign = b.readUInt16LE(at + 8 + 12)
    }
    at += 8 + size + (size & 1)
    if (at > 4096) return null
  }
  return 'more'
}

/** FLAC head = "fLaC" + STREAMINFO block header (4) + STREAMINFO (34). */
export const FLAC_HEAD_BYTES = 42

/**
 * Writes the total sample count into a FLAC stream's STREAMINFO (36 bits at file offset 21.5..25) when FFmpeg left it
 * as 0 (it cannot seek back on a pipe). Returns false and leaves `b` unchanged when the head is not a plain STREAMINFO
 * with an unknown count.
 */
export function patchFlacTotalSamples(b: Buffer, total: number): boolean {
  if (b.length < FLAC_HEAD_BYTES || !Number.isInteger(total) || total <= 0 || total >= 2 ** 36) return false
  if (b.toString('latin1', 0, 4) !== 'fLaC' || (b[4]! & 0x7f) !== 0 || b.readUIntBE(5, 3) !== 34) return false
  if ((b[21]! & 0x0f) !== 0 || b.readUInt32BE(22) !== 0) return false
  b[21] = (b[21]! & 0xf0) | Math.floor(total / 2 ** 32)
  b.writeUInt32BE(total % 2 ** 32, 22)
  return true
}

/** Wraps `inner`: bytes written here are a WAV stream; the encoded result is written to `inner`. */
export function encodingSink(inner: RenderSink, o: EncodeOptions): RenderSink {
  const proc = spawn(o.bin ?? FFMPEG, encodeArgs(o), { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] })
  let stderr = ''
  const st: { failure: Error | null } = { failure: null }
  let outChain: Promise<void> = Promise.resolve()
  // FIX-REVIEW-1.6.9 cp6: FLAC duration. The renderer's WAV head declares the exact frame count before any PCM, so the
  // encoded STREAMINFO is patched with it before the first bytes reach the sink (works for plain and encrypted sinks;
  // nothing is rewritten later). The PCM actually written is counted and must match, or the render fails.
  const flac = o.container === 'flac'
  let inHead: Buffer | null = flac ? Buffer.alloc(0) : null
  let wav: { dataStart: number; dataBytes: number; blockAlign: number } | null = null
  let inBytes = 0
  let outHead: Buffer | null = flac ? Buffer.alloc(0) : null
  const exited = new Promise<number>((resolve) => {
    proc.on('error', (e) => { st.failure = e; resolve(-1) })
    proc.on('close', (code) => resolve(code ?? -1))
  })
  proc.stderr.on('data', (d: Buffer) => { if (stderr.length < 2000) stderr += d.toString('utf8') })
  proc.stdin.on('error', () => { /* surfaces through the exit code */ })
  const flushHead = (): Buffer | null => {
    if (!outHead) return null
    const h = outHead
    outHead = null
    if (wav) patchFlacTotalSamples(h, wav.dataBytes / wav.blockAlign)
    return h
  }
  proc.stdout.on('data', (d: Buffer) => {
    let chunk: Buffer | null = d
    if (outHead) {
      outHead = Buffer.concat([outHead, d])
      chunk = outHead.length >= FLAC_HEAD_BYTES ? flushHead() : null
    }
    if (!chunk) return
    const out = chunk
    // Sequential, in order; a failing inner write is remembered and fails the commit.
    proc.stdout.pause()
    outChain = outChain.then(() => st.failure ? undefined : inner.write(out)).catch((e) => { st.failure = e as Error; proc.kill() }).then(() => { proc.stdout.resume() })
  })
  return {
    write: async (data) => {
      if (st.failure) throw st.failure
      inBytes += data.length
      if (inHead) {
        inHead = Buffer.concat([inHead, Buffer.from(data)])
        const p = parseWavHead(inHead)
        if (p !== 'more') {
          wav = p
          inHead = null
        }
      }
      if (!proc.stdin.write(data)) {
        await new Promise<void>((resolve) => {
          const done = (): void => { proc.stdin.off('drain', done); proc.off('close', done); resolve() }
          proc.stdin.once('drain', done)
          proc.once('close', done)
        })
      }
    },
    commit: async () => {
      proc.stdin.end()
      const code = await exited
      await outChain
      const rest = flushHead()
      if (rest && !st.failure && code === 0) await inner.write(rest).catch((e) => { st.failure = e as Error })
      if (!st.failure && code === 0 && wav && inBytes - wav.dataStart !== wav.dataBytes) {
        st.failure = new Error('The FLAC encoder received a different length than the render declared.')
      }
      if (st.failure || code !== 0) {
        await inner.abort().catch(() => {})
        throw st.failure ?? new Error(`The ${o.container.toUpperCase()} encoder failed${stderr.trim() ? `: ${stderr.trim().split('\n')[0]}` : ''}.`)
      }
      await inner.commit()
    },
    abort: async () => {
      proc.stdin.destroy()
      proc.kill()
      await exited
      await outChain.catch(() => {})
      await inner.abort()
    }
  }
}

export const isEncoded = (c: RenderContainer): c is 'flac' | 'mp3' => c === 'flac' || c === 'mp3'
