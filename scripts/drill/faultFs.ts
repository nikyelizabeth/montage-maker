/**
 * Fault-injecting file system for the crash drills (RH-1). Installed in a CHILD process only.
 *
 * It wraps the mutating calls of `node:fs/promises` and `node:fs.createWriteStream` (patched on the module objects, then
 * `syncBuiltinESMExports` so the app's named imports see them). Every mutating call is one "op". When op number `crashAt`
 * is reached the process dies on the spot (`process.exit`), so nothing after that point runs: no catch/finally clean-up,
 * exactly like a killed process.
 *
 * Two crash models:
 *   - `kill`:  the process dies; everything already handed to the OS survives. The crashing write may be torn (a prefix lands).
 *   - `power`: as `kill`, and additionally every byte not yet `fsync`ed is lost: each file with unsynced data is cut back to a
 *     seeded length between its last synced length and its written length. A rename of an unsynced file therefore exposes a short
 *     or empty file, which is the classic missing-fsync bug.
 * Not modelled: directory-entry durability (a rename or create is treated as durable once the call returned).
 */
import fs from 'node:fs'
import fsp from 'node:fs/promises'
import { syncBuiltinESMExports } from 'node:module'
import path from 'node:path'

export type CrashMode = 'kill' | 'power'

/** Seeded PRNG, so every drill failure reproduces from its seed. */
export const mulberry32 = (seed: number): (() => number) => {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export interface FaultConfig {
  /** 1-based op to die at; 0 = never (counting pass). */
  crashAt: number
  mode: CrashMode
  /** 0..1 values drawn at crash time (torn-write length, power-loss cut lengths). */
  rand: () => number
  /** Where the op count is written when the process ends normally (and at a crash, so the parent can tell). */
  statusFile: string
}

interface Entry {
  written: number
  synced: number
}

const real = {
  open: fsp.open,
  rename: fsp.rename,
  rm: fsp.rm,
  mkdir: fsp.mkdir,
  writeFile: fsp.writeFile,
  copyFile: fsp.copyFile,
  createWriteStream: fs.createWriteStream,
  truncateSync: fs.truncateSync,
  appendFileSync: fs.appendFileSync,
  writeFileSync: fs.writeFileSync,
  existsSync: fs.existsSync,
  rmSync: fs.rmSync
}

const WRITABLE = /^[wa]|\+/

let cfg: FaultConfig | null = null
let ops = 0
const ledger = new Map<string, Entry>()

const key = (p: unknown): string => path.resolve(String(p))
const bytes = (d: unknown): number => (typeof d === 'string' ? Buffer.byteLength(d) : ArrayBuffer.isView(d) ? d.byteLength : 0)

function entry(p: string, fresh = false): Entry {
  let e = ledger.get(p)
  if (!e || fresh) {
    e = { written: 0, synced: 0 }
    ledger.set(p, e)
  }
  return e
}

function applyPowerLoss(): void {
  for (const [p, e] of ledger) {
    if (e.written <= e.synced || !real.existsSync(p)) continue
    const keep = e.synced + Math.floor(cfg!.rand() * (e.written - e.synced + 1))
    if (keep < e.written) real.truncateSync(p, keep)
  }
}

function die(): never {
  if (cfg!.mode === 'power') applyPowerLoss()
  real.writeFileSync(cfg!.statusFile, JSON.stringify({ ops, crashed: true }))
  process.exit(77)
}

/** Counts one op; dies instead of running it when it is the crash op. `torn` runs a prefix of a write first. */
function tick(torn?: () => void): void {
  ops++
  if (!cfg || cfg.crashAt === 0 || ops < cfg.crashAt) return
  if (ops === cfg.crashAt) {
    if (torn && cfg.mode === 'kill' && cfg.rand() < 0.5) torn()
    die()
  }
}

export function opCount(): number {
  return ops
}

/** Ends a normal run: records how many ops the scenario used. */
export function finishRun(): void {
  if (cfg) real.writeFileSync(cfg.statusFile, JSON.stringify({ ops, crashed: false }))
}

/** Acknowledgement log, written with the real fs and outside the fault model: what the app reported as saved. */
export function ack(file: string, value: unknown): void {
  real.appendFileSync(file, `${JSON.stringify(value)}\n`)
}

function trackHandle(fh: fsp.FileHandle, file: string): void {
  const h = fh as unknown as Record<string, (...a: unknown[]) => Promise<unknown>>
  const origWrite = h['write']!.bind(fh)
  const origWriteFile = h['writeFile']!.bind(fh)
  const origSync = h['sync']!.bind(fh)
  const e = entry(file)
  h['write'] = (data: unknown, ...rest: unknown[]) => {
    const n = bytes(data)
    tick(() => {
      if (n > 1 && ArrayBuffer.isView(data)) {
        const cut = Math.max(1, Math.floor(cfg!.rand() * n))
        real.appendFileSync(file, new Uint8Array(data.buffer, data.byteOffset, cut))
      }
    })
    e.written += n
    return origWrite(data, ...rest)
  }
  h['writeFile'] = (data: unknown, ...rest: unknown[]) => {
    const n = bytes(data)
    tick(() => {
      if (n > 1) {
        const cut = Math.max(1, Math.floor(cfg!.rand() * n))
        real.appendFileSync(file, typeof data === 'string' ? Buffer.from(data).subarray(0, cut) : new Uint8Array((data as Uint8Array).buffer, (data as Uint8Array).byteOffset, cut))
      }
    })
    e.written += n
    return origWriteFile(data, ...rest)
  }
  h['sync'] = () => {
    tick()
    e.synced = e.written
    return origSync()
  }
}

export function installFaults(config: FaultConfig): void {
  cfg = config
  const f = fsp as unknown as Record<string, unknown>
  f['open'] = async (p: unknown, flags: unknown = 'r', ...rest: unknown[]) => {
    const writable = typeof flags === 'string' && WRITABLE.test(flags)
    if (writable) tick()
    const fh = await (real.open as (...a: unknown[]) => Promise<fsp.FileHandle>)(p, flags, ...rest)
    if (writable) {
      const k = key(p)
      // 'w' truncates what was there; 'a' keeps it (and it was already durable).
      const existing = typeof flags === 'string' && flags.startsWith('a') && real.existsSync(k) ? fs.statSync(k).size : 0
      const e = entry(k, true)
      e.written = existing
      e.synced = existing
      trackHandle(fh, k)
    }
    return fh
  }
  f['rename'] = async (from: unknown, to: unknown) => {
    tick()
    await real.rename(from as string, to as string)
    const fk = key(from)
    const e = ledger.get(fk)
    ledger.delete(fk)
    if (e) ledger.set(key(to), e)
    else ledger.delete(key(to))
  }
  f['rm'] = async (p: unknown, o?: unknown) => {
    tick()
    await real.rm(p as string, o as never)
    const k = key(p)
    for (const lk of [...ledger.keys()]) if (lk === k || lk.startsWith(k + path.sep)) ledger.delete(lk)
  }
  f['mkdir'] = (p: unknown, o?: unknown) => {
    tick()
    return real.mkdir(p as string, o as never)
  }
  f['writeFile'] = async (p: unknown, data: unknown, o?: unknown) => {
    const n = bytes(data)
    tick(() => {
      if (n > 1) real.writeFileSync(key(p), typeof data === 'string' ? Buffer.from(data).subarray(0, Math.max(1, Math.floor(cfg!.rand() * n))) : new Uint8Array((data as Uint8Array).buffer, (data as Uint8Array).byteOffset, Math.max(1, Math.floor(cfg!.rand() * n))))
    })
    const e = entry(key(p), true)
    e.written = n
    await real.writeFile(p as string, data as never, o as never)
  }
  f['copyFile'] = async (from: unknown, to: unknown, mode?: unknown) => {
    tick()
    await real.copyFile(from as string, to as string, mode as never)
    entry(key(to), true).written = fs.statSync(key(to)).size
  }
  ;(fs as unknown as Record<string, unknown>)['createWriteStream'] = (p: unknown, o?: unknown) => {
    tick()
    const ws = real.createWriteStream(p as string, o as never)
    const k = key(p)
    const e = entry(k, true)
    const orig = ws.write.bind(ws) as (...a: unknown[]) => boolean
    ;(ws as unknown as Record<string, unknown>)['write'] = (chunk: unknown, ...rest: unknown[]) => {
      tick()
      e.written += bytes(chunk)
      return orig(chunk, ...rest)
    }
    return ws
  }
  syncBuiltinESMExports()
}
