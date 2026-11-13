/**
 * Sealed FFmpeg output (SEC-encrypted-output-pipe, design NO-PLAINTEXT-ON-DISK 3.2): FFmpeg writes a seek-free
 * container to `pipe:1` and main seals the bytes with `ChunkedWriter` (MMENC2), so a result saved into a protected
 * destination never exists as a plain file, not even as a `.part`. Only `<dst>.part` (already MMENC2) is ever on disk.
 *
 * Classic MP4/MOV need a seekable output (`faststart` and the final moov rewrite are refused on a pipe, see the test), so
 * for a protected destination they are written as fragmented MP4 with an empty moov FIRST (moov before every moof): it
 * is the same kind of file players stream and open, and it is never plain. A true classic MP4 needs the `mmenc:`
 * protocol (3600s3h) or the ephemeral-key scratch (3600s3c).
 */
import { spawn } from 'node:child_process'
import { ChunkedWriter } from './chunked'
import { FFMPEG } from './ffmpeg'
import { localArgs } from './protectedPaths'

/** Containers FFmpeg can write to a non-seekable output as they are. WAV is not here: streamed, its header has no length (the audio renderer writes WAV itself). */
const SEEK_FREE = new Set(['mkv', 'matroska', 'webm', 'ts', 'mpegts', 'flac', 'mp3', 'ogg', 'opus', 'adts', 'aac', 'mka'])
const FRAGMENTED = 'frag_keyframe+empty_moov+default_base_moof'

export type SealedContainer = { fmt: string; args: string[] }

/** `ext` is the output extension without a dot ("mp4", "mkv"...). Null = needs a seekable file (not offered here). */
export function sealedContainer(ext: string): SealedContainer | null {
  const e = ext.toLowerCase().replace(/^\./, '')
  if (e === 'mp4' || e === 'm4v' || e === 'mov' || e === 'm4a') return { fmt: e === 'mov' ? 'mov' : e === 'm4a' ? 'ipod' : 'mp4', args: ['-movflags', FRAGMENTED] }
  if (SEEK_FREE.has(e)) return { fmt: e === 'mkv' || e === 'mka' ? 'matroska' : e === 'ts' ? 'mpegts' : e, args: [] }
  return null
}

export interface SealedRun {
  /** FFmpeg arguments WITHOUT the output (inputs, filters, codecs); `-f`, container flags and `pipe:1` are appended. */
  args: string[]
  /** Destination name; its extension picks the container. The encrypted file appears under this name only when complete. */
  dst: string
  domainKey: Buffer
  domain: Buffer
  signal?: AbortSignal
  onTime?: (seconds: number) => void
  /** True once the protected area was locked: the run is failed and nothing is left (FFmpeg exits 0 after a cut-off read). */
  locked?: () => boolean
  /** Test seam: replaces the FFmpeg binary. */
  bin?: string
}

const LOCKED = 'A protected folder was locked while this was running, so it was stopped.'

/** Runs FFmpeg into a sealed file. Resolves when `dst` exists, complete; on any failure or cancel leaves neither `dst` nor `dst.part`. */
export async function runFfmpegSealed(run: SealedRun): Promise<void> {
  const c = sealedContainer(run.dst.slice(run.dst.lastIndexOf('.') + 1))
  if (!c) throw new Error('This format needs a seekable output file, which a protected destination cannot have without a plain copy. Choose MKV, MP4 or another streaming format.')
  if (run.signal?.aborted) throw new Error('cancelled')
  const local = await localArgs([...run.args, '-f', c.fmt, ...c.args, 'pipe:1'], run.signal)
  const w = await ChunkedWriter.create(run.domainKey, run.domain, run.dst)
  try {
    await new Promise<void>((resolve, reject) => {
      const proc = spawn(run.bin ?? FFMPEG, ['-hide_banner', '-y', '-nostdin', '-progress', 'pipe:2', '-nostats', ...local.args], { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })
      let chain: Promise<void> = Promise.resolve()
      let failed: Error | null = null
      const fail = (err: Error): void => {
        failed ??= err
        proc.kill('SIGKILL')
      }
      proc.stdout!.on('data', (chunk: Buffer) => {
        // Writes stay in order; backpressure keeps at most a few chunks in memory.
        proc.stdout!.pause()
        chain = chain.then(() => w.write(chunk)).then(() => void proc.stdout!.resume(), (e) => fail(e as Error))
      })
      let stderr = ''
      proc.stderr!.on('data', (chunk: Buffer) => {
        const t = chunk.toString()
        stderr = (stderr + t).slice(-8000)
        const m = [...t.matchAll(/out_time_us=(\d+)/g)].pop()
        if (m && run.onTime) run.onTime(Number(m[1]) / 1e6)
      })
      const onAbort = (): void => fail(new Error('cancelled'))
      run.signal?.addEventListener('abort', onAbort, { once: true })
      proc.on('error', (e) => {
        run.signal?.removeEventListener('abort', onAbort)
        reject(e)
      })
      proc.on('close', (code) => {
        run.signal?.removeEventListener('abort', onAbort)
        void chain.then(() => {
          if (failed) return reject(failed)
          if (run.signal?.aborted) return reject(new Error('cancelled'))
          if (code !== 0) {
            const tail = stderr.split(/\r?\n/).filter((l) => !/^[a-z_0-9]+=/.test(l)).slice(-6).join('\n')
            return reject(new Error(`ffmpeg exited with code ${code}\n${tail}`.trim()))
          }
          resolve()
        })
      })
    })
    if (local.revoked() || run.locked?.()) throw new Error(LOCKED)
    await w.finish()
  } catch (err) {
    await w.abort().catch(() => {})
    throw err
  } finally {
    local.release()
  }
}
