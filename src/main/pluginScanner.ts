// DAW-E2 out-of-process plugin scanning (docs/spec/2026-11-05-plugin-host-design.md sections 6 and 8).
// Main owns: which files are scanned (sanitised paths under validated folders), the scanner child per file (timeout,
// output cap, minimal environment, no key material), strict validation of what it prints (src/shared/plugins/scan.ts)
// and the per-profile cache. No Electron import: the IPC layer (pluginScanIpc.ts) wires profile paths and the data key.
// Never called at startup or for video-only sessions; never touches the audio service or its real-time thread.

import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { lstat, readdir, readFile, rm } from 'node:fs/promises'
import path from 'node:path'
import { isDriveRoot, isPathInside, normalizeWinPath } from '../shared/sandbox/policy'
import {
  MAX_SCANNER_OUTPUT, applyScanOutcome, emptyScanCache, needsScan, parseScanCache, parseScannerOutput,
  type FileStamp, type ScanCache, type ScanOutcome,
} from '../shared/plugins/scan'
import { writeAtomic } from './atomic'
import { decryptBuffer, encryptBuffer } from './crypto'

export const SCAN_TIMEOUT_MS = 30_000
export const SCAN_CONCURRENCY = 2
export const MAX_PLUGIN_FILES = 4096
const MAX_DEPTH = 8

/** The scanner binary plus fixed leading arguments; the plugin path is always the last argument. */
export interface ScannerCommand { command: string; args: string[] }

/** Raised when the scanner itself cannot start (missing binary): never a reason to quarantine a plugin. */
export class ScannerUnavailableError extends Error {
  constructor(detail: string) { super(`The plugin scanner could not start (${detail}).`) }
}

/**
 * Allow-list of variables the scanner child gets. Nothing from Mirage (MM_*, MONTAGE_*, ELECTRON_*), no tokens, no
 * key material: plugins only need the Windows basics and the standard folders they install into.
 */
const ENV_ALLOW = ['SystemRoot', 'windir', 'SystemDrive', 'TEMP', 'TMP', 'ProgramFiles', 'ProgramFiles(x86)', 'ProgramW6432',
  'CommonProgramFiles', 'CommonProgramFiles(x86)', 'CommonProgramW6432', 'ProgramData', 'APPDATA', 'LOCALAPPDATA', 'USERPROFILE',
  'PUBLIC', 'NUMBER_OF_PROCESSORS', 'PROCESSOR_ARCHITECTURE', 'OS']

export function scannerEnv(src: NodeJS.ProcessEnv = process.env): Record<string, string> {
  const out: Record<string, string> = {}
  const lower = new Map(Object.keys(src).map((k) => [k.toLowerCase(), k]))
  for (const name of ENV_ALLOW) {
    const k = lower.get(name.toLowerCase())
    const v = k ? src[k] : undefined
    if (typeof v === 'string' && v.length > 0 && v.length < 1024) out[name] = v
  }
  const root = out.SystemRoot ?? out.windir
  // PATH is rebuilt from the system folders only (a user PATH entry could plant DLLs the plugin then loads).
  if (root) out.PATH = `${root}\\System32;${root}`
  return out
}

/** Runs one scanner child for one plugin file. Resolves with the outcome; rejects only with ScannerUnavailableError. */
export function runScanner(cmd: ScannerCommand, pluginPath: string, opts: { timeoutMs?: number; signal?: AbortSignal } = {}): Promise<ScanOutcome> {
  const timeoutMs = opts.timeoutMs ?? SCAN_TIMEOUT_MS
  return new Promise((resolve, reject) => {
    let child
    try {
      child = spawn(cmd.command, [...cmd.args, pluginPath], {
        env: scannerEnv(),
        cwd: path.dirname(cmd.command),
        stdio: ['ignore', 'pipe', 'ignore'],
        windowsHide: true,
        shell: false,
      })
    } catch (e) {
      reject(new ScannerUnavailableError((e as Error).message))
      return
    }
    const chunks: Buffer[] = []
    let bytes = 0
    let verdict: ScanOutcome | null = null
    let started = false
    const finish = (o: ScanOutcome): void => {
      if (!verdict) verdict = o
      child.kill('SIGKILL')
    }
    const timer = setTimeout(() => finish({ kind: 'timeout', detail: `no answer within ${Math.round(timeoutMs / 1000)} s` }), timeoutMs)
    const onAbort = (): void => finish({ kind: 'timeout', detail: 'scan cancelled' })
    opts.signal?.addEventListener('abort', onAbort, { once: true })
    child.once('spawn', () => { started = true })
    child.stdout!.on('data', (b: Buffer) => {
      if (verdict) return
      bytes += b.length
      if (bytes > MAX_SCANNER_OUTPUT) { finish({ kind: 'invalid-output', detail: 'output too large' }); return }
      chunks.push(b)
    })
    child.once('error', (e) => {
      clearTimeout(timer)
      opts.signal?.removeEventListener('abort', onAbort)
      if (!started) reject(new ScannerUnavailableError((e as NodeJS.ErrnoException).code ?? e.message))
      else resolve(verdict ?? { kind: 'crash', detail: 'scanner error' })
    })
    child.once('close', (code, signal) => {
      clearTimeout(timer)
      opts.signal?.removeEventListener('abort', onAbort)
      if (!started) return
      if (verdict) { resolve(verdict); return }
      if (code !== 0) {
        const c = code === null ? `signal ${signal}` : code > 0x7fffffff ? `exit code 0x${code.toString(16).toUpperCase()}` : `exit code ${code}`
        resolve({ kind: 'crash', detail: c })
        return
      }
      const parsed = parseScannerOutput(Buffer.concat(chunks).toString('utf8'))
      resolve(parsed.ok ? { kind: 'ok', plugins: parsed.plugins } : { kind: 'invalid-output', detail: parsed.detail })
    })
  })
}

// ---- Which files ----

/** The standard per-machine and per-user VST3 folders (Steinberg's documented locations on Windows). */
export function standardVst3Folders(env: NodeJS.ProcessEnv = process.env): string[] {
  const out: string[] = []
  if (env.CommonProgramFiles) out.push(path.win32.join(env.CommonProgramFiles, 'VST3'))
  if (env.LOCALAPPDATA) out.push(path.win32.join(env.LOCALAPPDATA, 'Programs', 'Common', 'VST3'))
  return out
}

/**
 * A user-added scan folder: absolute local drive path (no UNC/device/stream), not a drive root, and not inside or
 * containing Mirage data, a project or Library folder (deny roots). Returns the cleaned path or a reason.
 */
export function validateScanFolder(folder: string, denyRoots: string[]): { ok: true; folder: string } | { ok: false; reason: string } {
  const p = normalizeWinPath(folder)
  if (p === null) return { ok: false, reason: 'Choose a folder on a local drive.' }
  if (isDriveRoot(p)) return { ok: false, reason: 'A whole drive cannot be scanned; choose the plugin folder.' }
  if (denyRoots.some((d) => isPathInside(d, p) || isPathInside(p, d))) return { ok: false, reason: 'This folder holds or is inside Montage Mirage data or a project folder.' }
  return { ok: true, folder: path.win32.normalize(folder.replace(/\//g, '\\')) }
}

export interface PluginFile extends FileStamp {
  /** For a bundle (folder named *.vst3) the stamp is its Windows binary; `path` stays the bundle (what the scanner loads). */
  binary: string
}

/**
 * Walks the folders for `*.vst3` files and bundles. Links/junctions are not followed (a link could lead outside the
 * folder), depth and count are capped, unreadable folders are skipped.
 */
export async function listPluginFiles(folders: string[], maxFiles = MAX_PLUGIN_FILES): Promise<PluginFile[]> {
  const out: PluginFile[] = []
  const seen = new Set<string>()
  const add = async (p: string, binary: string): Promise<void> => {
    const n = normalizeWinPath(p)
    if (n === null || seen.has(n)) return
    const st = await lstat(binary).catch(() => null)
    if (!st?.isFile()) return
    seen.add(n)
    out.push({ path: p, binary, size: st.size, mtimeMs: Math.round(st.mtimeMs) })
  }
  const walk = async (dir: string, depth: number): Promise<void> => {
    if (depth > MAX_DEPTH || out.length >= maxFiles) return
    const items = await readdir(dir, { withFileTypes: true }).catch(() => [])
    for (const d of items) {
      if (out.length >= maxFiles) return
      if (d.isSymbolicLink()) continue
      const full = path.join(dir, d.name)
      const isVst3 = d.name.toLowerCase().endsWith('.vst3')
      if (d.isFile() && isVst3) await add(full, full)
      else if (d.isDirectory() && isVst3) {
        const bin = path.join(full, 'Contents', process.arch === 'arm64' ? 'arm64x-win' : 'x86_64-win', d.name)
        if ((await lstat(path.join(full, 'Contents')).catch(() => null))?.isSymbolicLink()) continue
        await add(full, bin)
      } else if (d.isDirectory()) await walk(full, depth + 1)
    }
  }
  for (const f of folders) {
    const st = await lstat(f).catch(() => null)
    if (st?.isDirectory() && !st.isSymbolicLink()) await walk(f, 0)
  }
  return out
}

// ---- Scan pass ----

export interface ScanProgress { done: number; total: number; current: string | null }

/**
 * Scans the files that need it (new or changed; unchanged quarantined files are skipped), at most `concurrency`
 * children at once. One file's crash or hang only quarantines that file; the pass continues. Returns the new cache.
 */
export async function scanPluginFiles(
  cache: ScanCache,
  files: FileStamp[],
  run: (file: string, signal?: AbortSignal) => Promise<ScanOutcome>,
  opts: { concurrency?: number; now?: () => string; signal?: AbortSignal; onProgress?: (p: ScanProgress) => void } = {},
): Promise<{ cache: ScanCache; scanned: number }> {
  const todo = files.filter((f) => needsScan(cache, f))
  const now = opts.now ?? ((): string => new Date().toISOString())
  let next = cache
  let i = 0
  let done = 0
  const worker = async (): Promise<void> => {
    while (i < todo.length && !opts.signal?.aborted) {
      const f = todo[i++]
      opts.onProgress?.({ done, total: todo.length, current: f.path })
      const outcome = await run(f.path, opts.signal)
      if (opts.signal?.aborted) return
      next = applyScanOutcome(next, f, outcome, now())
      done++
      opts.onProgress?.({ done, total: todo.length, current: null })
    }
  }
  await Promise.all(Array.from({ length: Math.max(1, Math.min(opts.concurrency ?? SCAN_CONCURRENCY, todo.length)) }, worker))
  return { cache: next, scanned: done }
}

// ---- Per-profile cache file ----

/** `plugincache.json`, or `plugincache.enc` while the profile's encryption is on (same rule as the other app files). */
export const CACHE_NAME = 'plugincache'

export interface CacheCrypto {
  encrypted(): boolean
  /** The profile's data key, only while unlocked. */
  key(): Buffer | null
}

export type CacheLoad = { cache: ScanCache; state: 'ok' | 'new' | 'rebuilt' | 'locked' }

/**
 * Reads the cache of THIS profile. Locked: nothing is read (empty, 'locked'). A missing file is 'new'; an unreadable,
 * undecryptable or invalid file is 'rebuilt' (empty cache; the next save replaces it), never a crash.
 */
export async function loadScanCache(dir: string, crypto: CacheCrypto): Promise<CacheLoad> {
  const enc = path.join(dir, `${CACHE_NAME}.enc`)
  const plain = path.join(dir, `${CACHE_NAME}.json`)
  let raw: unknown
  try {
    if (crypto.encrypted()) {
      const key = crypto.key()
      if (!key) return { cache: emptyScanCache(), state: 'locked' }
      if (!existsSync(enc)) return { cache: emptyScanCache(), state: existsSync(plain) ? 'rebuilt' : 'new' }
      raw = JSON.parse(decryptBuffer(key, await readFile(enc)).toString('utf8'))
    } else {
      if (!existsSync(plain)) return { cache: emptyScanCache(), state: existsSync(enc) ? 'rebuilt' : 'new' }
      raw = JSON.parse((await readFile(plain, 'utf8')).replace(/^﻿/, ''))
    }
  } catch {
    return { cache: emptyScanCache(), state: 'rebuilt' }
  }
  const cache = parseScanCache(raw)
  return cache ? { cache, state: 'ok' } : { cache: emptyScanCache(), state: 'rebuilt' }
}

/** Atomic write. Encrypted profiles: sealed with the data key, and any plaintext copy is removed. Locked: refused. */
export async function saveScanCache(dir: string, crypto: CacheCrypto, cache: ScanCache): Promise<void> {
  const enc = path.join(dir, `${CACHE_NAME}.enc`)
  const plain = path.join(dir, `${CACHE_NAME}.json`)
  const text = JSON.stringify(cache)
  if (crypto.encrypted()) {
    const key = crypto.key()
    if (!key) throw new Error('Montage Maker is locked.')
    await writeAtomic(enc, encryptBuffer(key, Buffer.from(text, 'utf8')))
    await rm(plain, { force: true })
  } else {
    await writeAtomic(plain, text)
    await rm(enc, { force: true })
  }
}
