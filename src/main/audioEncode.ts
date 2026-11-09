/**
 * FLAC / MP3 encoding of a mix render (DAW-D17). The bundled FFmpeg reads the render as WAV on stdin and writes the encoded file on
 * stdout, which goes straight into the real sink (`plainSink` or the MMENC2 `encryptedSink`). Nothing is written to a temp file, so a
 * protected render never has plaintext audio on disk; a cancel or failure aborts the inner sink (no partial file).
 *
 * Deterministic: `-bitexact` (no encoder/version tag), fixed arguments. Known limits (documented in docs/DAW-AUDIO-SERVICE.md): stdout
 * is not seekable, so FLAC STREAMINFO carries no total sample count, and MP3 has no Xing/LAME header (no gapless info; the encoder
 * delay of ~1105 samples is not trimmed by players that ignore it).
 */
import { spawn } from 'node:child_process'
import type { RenderContainer } from '../shared/audioRender'
import { DEFAULT_MP3_KBPS } from '../shared/audioRender'
import { FFMPEG } from './ffmpeg'
import type { RenderSink } from './audioRender'

export interface EncodeOptions {
  container: 'flac' | 'mp3'
  bitDepth: 16 | 24 | 32
  kbps?: number
  title?: string
  /** Test hook: a different binary. */
  bin?: string
}

export const encodeArgs = (o: EncodeOptions): string[] => {
  const a = ['-hide_banner', '-loglevel', 'error', '-nostdin', '-f', 'wav', '-i', 'pipe:0', '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact', '-vn']
  if (o.title) a.push('-metadata', `title=${o.title}`)
  if (o.container === 'flac') a.push('-c:a', 'flac', '-sample_fmt', o.bitDepth === 16 ? 's16' : 's32', ...(o.bitDepth === 24 ? ['-bits_per_raw_sample', '24'] : []), '-f', 'flac')
  else a.push('-c:a', 'libmp3lame', '-b:a', `${o.kbps ?? DEFAULT_MP3_KBPS}k`, '-write_xing', '0', '-id3v2_version', '3', '-f', 'mp3')
  a.push('pipe:1')
  return a
}

/** Wraps `inner`: bytes written here are a WAV stream; the encoded result is written to `inner`. */
export function encodingSink(inner: RenderSink, o: EncodeOptions): RenderSink {
  const proc = spawn(o.bin ?? FFMPEG, encodeArgs(o), { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] })
  let stderr = ''
  const st: { failure: Error | null } = { failure: null }
  let outChain: Promise<void> = Promise.resolve()
  const exited = new Promise<number>((resolve) => {
    proc.on('error', (e) => { st.failure = e; resolve(-1) })
    proc.on('close', (code) => resolve(code ?? -1))
  })
  proc.stderr.on('data', (d: Buffer) => { if (stderr.length < 2000) stderr += d.toString('utf8') })
  proc.stdin.on('error', () => { /* surfaces through the exit code */ })
  proc.stdout.on('data', (d: Buffer) => {
    // Sequential, in order; a failing inner write is remembered and fails the commit.
    proc.stdout.pause()
    outChain = outChain.then(() => st.failure ? undefined : inner.write(d)).catch((e) => { st.failure = e as Error; proc.kill() }).then(() => { proc.stdout.resume() })
  })
  return {
    write: async (data) => {
      if (st.failure) throw st.failure
      if (!proc.stdin.write(data)) await new Promise<void>((resolve) => { proc.stdin.once('drain', resolve); proc.once('close', resolve) })
    },
    commit: async () => {
      proc.stdin.end()
      const code = await exited
      await outChain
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
