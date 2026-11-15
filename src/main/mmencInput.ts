import { spawn, type ChildProcess } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, statSync } from 'node:fs'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { encryptChunked, fileKey } from './chunked'

/**
 * Reads of protected Library items by FFmpeg through the self-built `mmenc:` protocol
 * (scripts/ffmpeg/patches/mmencproto.c): FFmpeg decrypts MMENC2 itself, so no loopback HTTP server is
 * involved. Design: planning/design/NO-PLAINTEXT-ON-DISK.md 3.1 stage 2.
 *
 * - The 32-byte per-file key travels through one inherited pipe per input (fd 3+k). It is never in
 *   argv, the environment or a file. `MmencInput.key` is a closure, so spreads and JSON.stringify
 *   of a LocalFile cannot reach it.
 * - FFmpeg holds the key after open, so locking an area kills the processes that read it
 *   (`revokeDomain`); `revoked()` turns true before the kill so the job can never deliver output.
 * - HTTP streams stay the fallback when the binary lacks a working `mmenc:` (functional probe).
 *
 * Thread: main-process control code only.
 */

/** Inputs per FFmpeg process that may use mmenc (each takes a handle); more fall back to HTTP. */
export const MAX_MMENC_INPUTS = 16

export interface MmencInput {
  /** The encrypted object file. */
  file: string
  domain: string
  /** The 32-byte per-file key (caller wipes it). Throws when the area is locked. */
  key: () => Buffer
}

export interface MmencLease {
  input: MmencInput
  revoked: () => boolean
  release: () => void
  /** The process that reads this input, so a lock can stop it. */
  attach: (proc: ChildProcess) => void
}

interface Entry {
  domain: string
  revoked: boolean
  procs: Set<ChildProcess>
}

const live = new Set<Entry>()

export function issueMmenc(input: MmencInput): MmencLease {
  const e: Entry = { domain: input.domain, revoked: false, procs: new Set() }
  live.add(e)
  return {
    input,
    revoked: () => e.revoked,
    release: () => {
      live.delete(e)
    },
    attach: (p) => {
      if (e.revoked) p.kill('SIGKILL')
      else e.procs.add(p)
    }
  }
}

/** Locking an area: mark its mmenc leases revoked first (synchronously), then stop every reader. */
export function revokeMmencDomain(domain: string): void {
  for (const e of [...live]) {
    if (e.domain !== domain) continue
    e.revoked = true
    for (const p of e.procs) p.kill('SIGKILL')
    e.procs.clear()
  }
}

export const mmencLiveCount = (): number => live.size

/**
 * Writes each input's key into its inherited pipe (`proc.stdio[3 + k]`) and closes it. A key that cannot be
 * written (FFmpeg already exited) is ignored: the process fails by itself and the key is wiped regardless.
 */
export function deliverKeys(proc: ChildProcess, leases: MmencLease[]): void {
  leases.forEach((l, k) => {
    const pipe = proc.stdio[3 + k] as NodeJS.WritableStream | null | undefined
    let key: Buffer | null = null
    try {
      key = l.input.key()
      if (!pipe) throw new Error('key pipe missing')
      pipe.on('error', () => undefined)
      pipe.end(key)
    } catch {
      pipe?.end()
      proc.kill('SIGKILL')
    } finally {
      // `end` has copied the bytes into the stream's own buffer by the time the write callback runs;
      // zeroing the source here is a best effort, the stream's copy is dropped with the pipe.
      key?.fill(0)
    }
    l.attach(proc)
  })
}

/** stdio array for a process whose first three entries are `base`, plus one key pipe per mmenc input. */
export const keyStdio = (base: ['ignore' | 'pipe', 'pipe' | 'ignore', 'pipe' | 'ignore'], leases: MmencLease[]): Array<'ignore' | 'pipe'> => [
  ...base,
  ...leases.map(() => 'pipe' as const)
]

// ---------------------------------------------------------------------------------------------
// Capability probe.

const probed = new Map<string, Promise<boolean>>()

/**
 * True when this FFmpeg binary can read an MMENC2 file with a key delivered through an inherited pipe.
 * Functional, not just `-protocols`: a tiny file is sealed with a throwaway key and decoded as raw bytes.
 * Cached per binary path and modification time. `MM_MMENC=0` turns the path off.
 */
export function mmencUsable(bin: string): Promise<boolean> {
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

function wavSilence(dataBytes: number): Buffer {
  const h = Buffer.alloc(44 + dataBytes)
  h.write('RIFF', 0)
  h.writeUInt32LE(36 + dataBytes, 4)
  h.write('WAVEfmt ', 8)
  h.writeUInt32LE(16, 16)
  h.writeUInt16LE(1, 20)
  h.writeUInt16LE(1, 22)
  h.writeUInt32LE(8000, 24)
  h.writeUInt32LE(16000, 28)
  h.writeUInt16LE(2, 32)
  h.writeUInt16LE(16, 34)
  h.write('data', 36)
  h.writeUInt32LE(dataBytes, 40)
  return h
}

async function probe(bin: string): Promise<boolean> {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'mm-probe-'))
  try {
    const domainKey = randomBytes(32)
    const isProbe = /^ffprobe(\.exe)?$/i.test(path.basename(bin))
    // ffprobe has no raw-audio input options, so it reads a tiny real WAV (44-byte header + 4096 silent bytes).
    const plain = isProbe ? wavSilence(4096) : randomBytes(4096)
    const enc = encryptChunked(domainKey, randomBytes(16), plain, 12)
    const file = path.join(dir, 'p.mmenc')
    await writeFile(file, enc)
    const key = fileKey(domainKey, enc.subarray(24, 40))
    return await new Promise<boolean>((resolve) => {
      const args = isProbe
        ? ['-v', 'error', '-protocol_whitelist', 'mmenc,file', '-mmenc_keyfd', '3', '-show_entries', 'format=format_name', '-of', 'csv=p=0', `mmenc:${file}`]
        : ['-hide_banner', '-nostdin', '-loglevel', 'error', '-protocol_whitelist', 'mmenc,file', '-mmenc_keyfd', '3', '-f', 'u8', '-ar', '8000', '-ac', '1', '-i', `mmenc:${file}`, '-f', 'null', '-']
      const p = spawn(bin, args, { windowsHide: true, stdio: ['ignore', 'ignore', 'ignore', 'pipe'] })
      const t = setTimeout(() => p.kill('SIGKILL'), 15_000)
      const k = p.stdio[3] as NodeJS.WritableStream
      k.on('error', () => undefined)
      k.end(key)
      p.on('error', () => resolve(false))
      p.on('close', (code) => {
        clearTimeout(t)
        key.fill(0)
        resolve(code === 0)
      })
    })
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => {})
  }
}
