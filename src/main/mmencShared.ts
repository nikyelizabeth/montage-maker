import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, statSync } from 'node:fs'
import { mkdtemp, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { fileKey } from './chunked'
import { runFfmpegSealedSeekable } from './mmencOutput'

/**
 * Shared-key READ mode of the `mmenc:` protocol (scripts/ffmpeg/patches/mmencproto.c). The concat demuxer opens its
 * entries itself and cannot hand each one a key, so one per-run domain key is delivered once through an inherited pipe
 * and the protocol derives every file key itself (HKDF, same as `fileKey`). Only the listed paths open; everything else
 * is refused. Opt-in through two environment variables (neither is secret: the key is on the pipe), so existing
 * `-mmenc_keyfd` callers are unaffected. Main-process control code only.
 *
 * Capability gate: `mmencSharedUsable(bin)`. Unpatched builds answer false and the caller keeps the restricted-folder
 * fallback as one unit.
 */

/** Environment entries for the child. `fd` is the stdio index that carries the 32-byte run domain key. */
export function sharedKeyEnv(fd: number, paths: string[]): Record<string, string> {
  if (!Number.isInteger(fd) || fd < 3) throw new Error('The shared key descriptor must be an extra stdio handle.')
  if (paths.length === 0) throw new Error('The shared-key allowed set is empty.')
  for (const p of paths) {
    if (!p || p.includes('|') || p.includes('\n')) throw new Error('Shared-key paths cannot contain "|" or a newline.')
  }
  return { MM_MMENC_SHARED_KEYFD: String(fd), MM_MMENC_SHARED_PATHS: paths.join('|') }
}

/** Runs ffmpeg with the run key on fd 3 and the allowed set in the environment; resolves with the exit code. */
export function runWithSharedKey(bin: string, args: string[], runKey: Buffer, allowed: string[]): Promise<number> {
  return new Promise((resolve, reject) => {
    const proc = spawn(bin, args, {
      windowsHide: true,
      env: { ...process.env, ...sharedKeyEnv(3, allowed) },
      stdio: ['ignore', 'pipe', 'pipe', 'pipe']
    })
    proc.stdout?.resume()
    proc.stderr?.resume()
    const pipe = proc.stdio[3] as NodeJS.WritableStream
    pipe.on('error', () => undefined)
    pipe.end(runKey)
    proc.on('error', reject)
    proc.on('close', (code) => resolve(code ?? -1))
  })
}

const probed = new Map<string, Promise<boolean>>()

/** True when this FFmpeg opens a listed sealed file through the shared key and refuses an unlisted one. `MM_MMENC=0` turns it off. */
export function mmencSharedUsable(bin: string): Promise<boolean> {
  if (process.env['MM_MMENC'] === '0') return Promise.resolve(false)
  let stamp = 0
  try {
    stamp = existsSync(bin) ? statSync(bin).mtimeMs : 0
  } catch {
    stamp = 0
  }
  const id = `${bin}|${stamp}`
  let p = probed.get(id)
  if (!p) {
    p = probe(bin).catch(() => false)
    probed.set(id, p)
  }
  return p
}

async function probe(bin: string): Promise<boolean> {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'mm-sprobe-'))
  try {
    const runKey = randomBytes(32)
    const dst = path.join(dir, 's.nut')
    await runFfmpegSealedSeekable({
      bin,
      args: ['-f', 'lavfi', '-i', 'anullsrc=r=8000:cl=mono', '-t', '0.2'],
      dst,
      domain: randomBytes(16),
      key: (fileId) => fileKey(runKey, fileId),
      chunkLog2: 10
    })
    const read = ['-v', 'error', '-protocol_whitelist', 'mmenc,file', '-i', `mmenc:${dst}`, '-f', 'null', '-']
    const listed = await runWithSharedKey(bin, read, runKey, [dst])
    const unlisted = await runWithSharedKey(bin, read, runKey, [path.join(dir, 'other.nut')])
    return listed === 0 && unlisted !== 0
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => {})
  }
}
