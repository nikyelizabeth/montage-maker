// DAW-E2 out-of-process plugin scanning (docs/spec/2026-11-05-plugin-host-design.md sections 6 and 8).
// Main owns: which files are scanned (sanitised paths under validated folders), the scanner child per file (timeout,
// output cap, minimal environment, no key material), strict validation of what it prints (src/shared/plugins/scan.ts)
// and the per-profile cache. No Electron import: the IPC layer (pluginScanIpc.ts) wires profile paths and the data key.
// Never called at startup or for video-only sessions; never touches the audio service or its real-time thread.

import { spawn } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import { createReadStream, existsSync } from 'node:fs'
import { copyFile, lstat, mkdir, readdir, readFile, realpath, rm } from 'node:fs/promises'
import path from 'node:path'
import { isDriveRoot, isPathInside, normalizeWinPath } from '../shared/sandbox/policy'
import {
  MAX_SCANNER_OUTPUT, TRUSTED_SCAN_TITLE, applyScanOutcome, canScanTrusted, cleanClaimedVendor, emptyScanCache, findEntry, needsScan,
  needsScannerRetry, parseScanCache, parseScannerOutput, pluginFormatForPath, trustedScanWarning,
  type FileStamp, type ScanCache, type ScanOutcome,
} from '../shared/plugins/scan'
import { writeAtomic } from './atomic'
import { decryptBuffer, encryptBuffer, type BufferKey } from './crypto'

export const SCAN_TIMEOUT_MS = 30_000
export const SCAN_CONCURRENCY = 2
export const MAX_PLUGIN_FILES = 4096
const MAX_DEPTH = 8
/** Launcher exit codes (mm-plugin-scanner --sandbox). 70 counts only together with its stderr line (a plugin can exit 70). */
export const LAUNCHER_FAILED = 70
export const SANDBOX_REFUSED = 67
/** Staging caps for one plugin copy (threat model 5.2). */
export const MAX_STAGE_BYTES = 512 * 1024 * 1024
export const MAX_STAGE_FILES = 10_000
const MAX_STAGE_DEPTH = 16
export const SCANNER_EXE = 'mm-plugin-scanner.exe'
const CONTAINERS_FILE = 'containers.json'
const MAX_REMEMBERED = 4096
/** sandbox-refused entries rescanned per pass after a scanner change (threat model 5.2.1). */
export const MAX_SCANNER_RETRIES_PER_PASS = 64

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

/**
 * Runs one scanner child for one plugin file. Resolves with the outcome; rejects only with ScannerUnavailableError.
 * `trusted`: the launcher ran it unsandboxed (5.2.1), so exit 67 is an ordinary crash, never `sandbox-refused`.
 */
export function runScanner(cmd: ScannerCommand, pluginPath: string, opts: { timeoutMs?: number; signal?: AbortSignal; trusted?: boolean } = {}): Promise<ScanOutcome> {
  const timeoutMs = opts.timeoutMs ?? SCAN_TIMEOUT_MS
  return new Promise((resolve, reject) => {
    let child
    try {
      child = spawn(cmd.command, [...cmd.args, pluginPath], {
        env: scannerEnv(),
        cwd: path.dirname(cmd.command),
        stdio: ['ignore', 'pipe', 'pipe'],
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
    // Only the launcher writes here (the sandboxed child cannot reach it): its own failures, never the plugin's.
    let errText = ''
    child.stderr!.on('data', (b: Buffer) => { if (errText.length < 4096) errText += b.toString('utf8').slice(0, 4096 - errText.length) })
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
      const launchFailed = /^MMSB-LAUNCH-FAILED ?([^\r\n]*)/m.exec(errText)
      if (launchFailed && code === LAUNCHER_FAILED) {
        reject(new ScannerUnavailableError(`the plugin sandbox could not start: ${launchFailed[1].slice(0, 200) || 'unknown error'}`))
        return
      }
      if (code === SANDBOX_REFUSED && !opts.trusted) { resolve({ kind: 'sandbox-refused', detail: 'the plugin module could not be loaded inside the sandbox' }); return }
      if (code !== 0) {
        const c = code === null ? `signal ${signal}` : code > 0x7fffffff ? `exit code 0x${code.toString(16).toUpperCase()}` : `exit code ${code}`
        resolve({ kind: 'crash', detail: c })
        return
      }
      // The answer must describe plugins of the file's own format (a .clap answering VST3 records is invalid output).
      const parsed = parseScannerOutput(Buffer.concat(chunks).toString('utf8'), pluginFormatForPath(pluginPath) ?? undefined)
      resolve(parsed.ok ? { kind: 'ok', plugins: parsed.plugins } : { kind: 'invalid-output', detail: parsed.detail })
    })
  })
}

// ---- Sandboxed scan (DAW-E2b, docs/security/plugin-threat-model.md 5.2) ----

export interface SandboxScanner {
  /** The installed scanner, started UNSANDBOXED as the launcher (`--sandbox <stage> <container>` is added; loads no plugin). */
  launcher: ScannerCommand
  /** The scanner binary copied into every stage folder; the launcher refuses a copy that differs from itself. */
  scannerExe: string
  /** Mirage-owned folder under userData (never %TEMP%): one random sub-folder per scan, plus containers.json. */
  stagingRoot: string
}

export interface StageCaps { maxBytes: number; maxFiles: number }

export const isScanContainerName = (n: unknown): n is string => typeof n === 'string' && /^MontageMirage\.Scan\.[0-9a-f]{32}$/.test(n)
/** Random per scan (never derived from the plugin): a retry can never reuse an old profile, two scans never share a SID. */
export const newScanContainerName = (): string => `MontageMirage.Scan.${randomBytes(16).toString('hex')}`

export const removeStage = (dir: string): Promise<void> => rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }).catch(() => {})

/** Creates the staging root if needed; refuses one that is a link/junction (the launcher re-checks each stage folder). */
export async function prepareStagingRoot(root: string): Promise<void> {
  if (normalizeWinPath(root) === null || isDriveRoot(normalizeWinPath(root)!)) throw new ScannerUnavailableError('bad staging folder')
  await mkdir(root, { recursive: true })
  const st = await lstat(root)
  if (!st.isDirectory() || st.isSymbolicLink()) throw new ScannerUnavailableError('the staging folder is a link')
}

/** Removes every stage folder left by an earlier pass (Mirage crash, killed launcher). Call only while no scan runs. */
export async function sweepStages(root: string): Promise<number> {
  const items = await readdir(root, { withFileTypes: true }).catch(() => [])
  let n = 0
  for (const d of items) {
    if (d.name === CONTAINERS_FILE) continue
    await removeStage(path.join(root, d.name))
    n++
  }
  return n
}

export type Staged = { ok: true; dir: string; plugin: string; bytes: number } | { ok: false; outcome: ScanOutcome }

/**
 * Copies the scanner and the plugin file or bundle into a new random folder under `root`. Never follows links: a link or
 * junction anywhere in a bundle refuses it ('unsafe-bundle'); more than `maxBytes`/`maxFiles` refuses it ('too-large').
 * Nothing is launched for a refused plugin and its stage folder is removed.
 * DAW-E3d: hosted slots reuse it with the plugin host instead of the scanner (`exeName` = the copy's file name).
 */
export async function stagePlugin(root: string, scannerExe: string, pluginPath: string, caps: StageCaps = { maxBytes: MAX_STAGE_BYTES, maxFiles: MAX_STAGE_FILES }, exeName = SCANNER_EXE): Promise<Staged> {
  const dir = path.join(root, randomBytes(8).toString('hex'))
  await mkdir(dir) // throws if it exists: a stage folder is never reused
  try {
    await copyFile(scannerExe, path.join(dir, exeName))
  } catch (e) {
    await removeStage(dir)
    throw new ScannerUnavailableError(`copying the scanner failed (${(e as NodeJS.ErrnoException).code ?? 'error'})`)
  }
  const name = path.basename(pluginPath)
  let bytes = 0
  let files = 0
  const copy = async (src: string, dst: string, depth: number): Promise<ScanOutcome | null> => {
    const st = await lstat(src)
    if (st.isSymbolicLink()) return { kind: 'unsafe-bundle', detail: `link inside the plugin: ${path.relative(path.dirname(pluginPath), src).slice(0, 200)}` }
    if (st.isDirectory()) {
      if (depth > MAX_STAGE_DEPTH) return { kind: 'too-large', detail: 'folders nested too deeply' }
      await mkdir(dst)
      for (const child of await readdir(src)) {
        const r = await copy(path.join(src, child), path.join(dst, child), depth + 1)
        if (r) return r
      }
      return null
    }
    if (!st.isFile()) return { kind: 'unsafe-bundle', detail: 'not a regular file' }
    files++
    bytes += st.size
    if (files > caps.maxFiles) return { kind: 'too-large', detail: `more than ${caps.maxFiles} files` }
    if (bytes > caps.maxBytes) return { kind: 'too-large', detail: `larger than ${Math.round(caps.maxBytes / 1048576)} MB` }
    await copyFile(src, dst)
    return null
  }
  let refused: ScanOutcome | null
  try {
    refused = await copy(pluginPath, path.join(dir, name), 0)
  } catch (e) {
    refused = { kind: 'sandbox-refused', detail: `could not copy the plugin for scanning (${(e as NodeJS.ErrnoException).code ?? 'error'})` }
  }
  if (refused) { await removeStage(dir); return { ok: false, outcome: refused } }
  return { ok: true, dir, plugin: path.join(dir, name), bytes }
}

// containers.json: every scan container name, written BEFORE its launch, so a profile left by a killed launcher or a
// Mirage crash is still deleted by the next sweep. Serialised: two scan workers update it.
let containerQueue: Promise<unknown> = Promise.resolve()
function serial<T>(fn: () => Promise<T>): Promise<T> {
  const p = containerQueue.then(fn, fn)
  containerQueue = p.catch(() => {})
  return p
}

export async function rememberedContainers(root: string): Promise<string[]> {
  try {
    const v = JSON.parse(await readFile(path.join(root, CONTAINERS_FILE), 'utf8')) as { names?: unknown }
    return Array.isArray(v?.names) ? [...new Set(v.names.filter(isScanContainerName))].slice(0, MAX_REMEMBERED) : []
  } catch {
    return []
  }
}

export const rememberContainer = (root: string, name: string): Promise<void> => serial(async () => {
  const names = await rememberedContainers(root)
  if (names.includes(name)) return
  if (names.length >= MAX_REMEMBERED) throw new ScannerUnavailableError('too many leftover plugin sandbox profiles')
  await writeAtomic(path.join(root, CONTAINERS_FILE), JSON.stringify({ names: [...names, name] }))
})

const forgetContainers = (root: string, gone: string[]): Promise<void> => serial(async () => {
  const drop = new Set(gone)
  await writeAtomic(path.join(root, CONTAINERS_FILE), JSON.stringify({ names: (await rememberedContainers(root)).filter((n) => !drop.has(n)) }))
})

/** Runs the scanner as a short tool (`--remove-containers`): stdout text, 30 s cap, rejects only if it cannot start. */
function runTool(cmd: ScannerCommand, args: string[]): Promise<{ code: number | null; out: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd.command, [...cmd.args, ...args], { env: scannerEnv(), cwd: path.dirname(cmd.command), stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true, shell: false })
    let out = ''
    const timer = setTimeout(() => child.kill('SIGKILL'), SCAN_TIMEOUT_MS)
    child.stdout!.on('data', (b: Buffer) => { if (out.length < 1 << 20) out += b.toString('utf8') })
    child.once('error', (e) => { clearTimeout(timer); reject(new ScannerUnavailableError((e as NodeJS.ErrnoException).code ?? e.message)) })
    child.once('close', (code) => { clearTimeout(timer); resolve({ code, out }) })
  })
}

/**
 * Deletes every remembered scan container profile (all are per-scan, none is kept) and forgets the ones reported
 * "removed" or "absent". Run after each scan pass; leftovers from a killed launcher, a removed plugin or an updated
 * binary therefore never stay.
 */
export async function sweepContainers(sb: SandboxScanner): Promise<{ removed: string[]; absent: string[] }> {
  const names = await rememberedContainers(sb.stagingRoot)
  const removed: string[] = []
  const absent: string[] = []
  for (let i = 0; i < names.length; i += 100) {
    const { out } = await runTool(sb.launcher, ['--remove-containers', ...names.slice(i, i + 100)])
    for (const line of out.split(/\r?\n/)) {
      const m = /^(removed|absent) (\S+)$/.exec(line)
      if (!m || !isScanContainerName(m[2]) || !names.includes(m[2])) continue
      ;(m[1] === 'removed' ? removed : absent).push(m[2])
    }
  }
  if (removed.length || absent.length) await forgetContainers(sb.stagingRoot, [...removed, ...absent])
  return { removed, absent }
}

/**
 * One sandboxed scan: stage the copy, remember a fresh container name, run the launcher, always remove the stage.
 * Same outcomes as runScanner plus 'too-large' / 'unsafe-bundle' (nothing launched) and 'sandbox-refused' (exit 67).
 */
export async function runSandboxedScan(sb: SandboxScanner, pluginPath: string, opts: { timeoutMs?: number; signal?: AbortSignal; caps?: StageCaps } = {}): Promise<ScanOutcome> {
  const staged = await stagePlugin(sb.stagingRoot, sb.scannerExe, pluginPath, opts.caps)
  if (!staged.ok) return staged.outcome
  try {
    const container = newScanContainerName()
    await rememberContainer(sb.stagingRoot, container)
    return await runScanner({ command: sb.launcher.command, args: [...sb.launcher.args, '--sandbox', staged.dir, container] }, staged.plugin, opts)
  } finally {
    await removeStage(staged.dir)
  }
}

// ---- Trusted scan (DAW-E2c, threat model 5.2.1) ----

/**
 * One user-confirmed scan OUTSIDE the LPAC: same staging, same launcher checks and answer pipe, but `--trusted <stage>`
 * (restricted user token, Job: 1 process, 1024 MB, UI limits, kill on close). No container. Exit 67 is a crash here.
 * Callers must have passed the gate and the confirmation (`trustedScan`); this only runs it.
 */
export async function runTrustedScan(sb: SandboxScanner, pluginPath: string, opts: { timeoutMs?: number; signal?: AbortSignal; caps?: StageCaps } = {}): Promise<ScanOutcome> {
  const staged = await stagePlugin(sb.stagingRoot, sb.scannerExe, pluginPath, opts.caps)
  if (!staged.ok) return staged.outcome
  try {
    return await runScanner({ command: sb.launcher.command, args: [...sb.launcher.args, '--trusted', staged.dir] }, staged.plugin, { ...opts, trusted: true })
  } finally {
    await removeStage(staged.dir)
  }
}

/** SHA-256 (lower-case hex) of a file, streamed; null when it cannot be read. */
export function sha256OfFile(file: string): Promise<string | null> {
  return new Promise((resolve) => {
    const h = createHash('sha256')
    const s = createReadStream(file)
    s.on('data', (b) => h.update(b))
    s.once('error', () => resolve(null))
    s.once('end', () => resolve(h.digest('hex')))
  })
}

/** The Windows binary of a plugin path: the file itself, or Contents\<arch>-win\<name> inside a bundle folder. */
export async function pluginBinaryOf(pluginPath: string): Promise<string> {
  const st = await lstat(pluginPath).catch(() => null)
  if (!st?.isDirectory()) return pluginPath
  return path.join(pluginPath, 'Contents', process.arch === 'arm64' ? 'arm64x-win' : 'x86_64-win', path.basename(pluginPath))
}

const MAX_MODULEINFO = 64 * 1024

/** The vendor a bundle claims in Contents\moduleinfo.json ("Factory Info"."Vendor"); untrusted, capped, cleaned; else null. */
export async function claimedVendor(pluginPath: string): Promise<string | null> {
  const f = path.join(pluginPath, 'Contents', 'moduleinfo.json')
  const st = await lstat(f).catch(() => null)
  if (!st?.isFile() || st.size > MAX_MODULEINFO) return null
  try {
    const v = JSON.parse((await readFile(f, 'utf8')).replace(/^﻿/, '')) as Record<string, unknown>
    const fi = v && typeof v === 'object' ? (v['Factory Info'] as Record<string, unknown> | undefined) : undefined
    return cleanClaimedVendor(fi && typeof fi === 'object' ? fi['Vendor'] : undefined)
  } catch {
    return null
  }
}

/** What main knows when a Trusted scan is asked for (read again right before launch). */
export interface TrustedGateState {
  /** This profile is encrypted (it is unlocked whenever the Browser can be used). */
  protectedProfile: boolean
  /** Any protected folder / Library area / project key is held in this process. */
  protectedUnlocked: boolean
  decoy: boolean
  guest: boolean
}

/** The refusal text, or null when a Trusted scan may run. Same rule as Trusted hosting (threat model 4). */
export function trustedScanRefusal(g: TrustedGateState): string | null {
  if (g.decoy || g.guest) return 'Trusted scans are not available in this session.'
  if (g.protectedProfile || g.protectedUnlocked) {
    return 'Trusted scans are not available while a protected profile, folder or project is unlocked. Use a profile without protection, with every protected folder and project locked.'
  }
  return null
}

interface Binding { path: string; size: number; mtimeMs: number; sha256: string; sender: number }
export const CONFIRM_TTL_MS = 60_000

/** Single-use confirmation nonces, each bound to one file stamp + hash + sender and valid for 60 s. */
export class TrustedConfirmations {
  private pending = new Map<string, Binding & { expires: number }>()
  issue(b: Binding, now = Date.now()): string {
    for (const [k, v] of this.pending) if (v.expires <= now) this.pending.delete(k)
    if (this.pending.size >= 16) this.pending.delete(this.pending.keys().next().value as string)
    const nonce = randomBytes(16).toString('hex')
    this.pending.set(nonce, { ...b, expires: now + CONFIRM_TTL_MS })
    return nonce
  }
  /** Consumes the nonce (even on a mismatch); true only when it is fresh and every bound value is the same. */
  take(nonce: unknown, b: Binding, now = Date.now()): boolean {
    if (typeof nonce !== 'string' || !/^[0-9a-f]{32}$/.test(nonce)) return false
    const v = this.pending.get(nonce)
    this.pending.delete(nonce)
    return !!v && v.expires > now && v.path === b.path && v.size === b.size && v.mtimeMs === b.mtimeMs && v.sha256 === b.sha256 && v.sender === b.sender
  }
  clear(): void { this.pending.clear() }
}

export type TrustedScanResult =
  | { kind: 'refused'; error: string }
  | { kind: 'confirm'; title: string; body: string; nonce: string }
  | { kind: 'done'; cache: ScanCache }

/**
 * The whole Trusted-scan request (threat model 5.2.1). Phase 1 (no valid nonce): gate, entry must be offered
 * (`canScanTrusted`), stamp must match the cache, hash the binary, answer the warning + a nonce; nothing launched.
 * Phase 2 (nonce): the same checks again, the nonce must match the fresh stamp + hash + sender, the gate is read once
 * more right before launch, then one Trusted scan; the entry records `trustedScan: true`.
 * The caller holds the scan slot for the whole call (no concurrent scan or second Trusted scan).
 */
export async function trustedScan(a: {
  sb: SandboxScanner
  cache: ScanCache
  file: unknown
  nonce?: unknown
  sender: number
  gate: () => TrustedGateState
  confirmations: TrustedConfirmations
  signal?: AbortSignal
  timeoutMs?: number
  now?: () => string
}): Promise<TrustedScanResult> {
  const refuse = (error: string): TrustedScanResult => ({ kind: 'refused', error })
  const blocked = trustedScanRefusal(a.gate())
  if (blocked) return refuse(blocked)
  if (typeof a.file !== 'string' || a.file.length > 32767) return refuse('Unknown plugin file.')
  const entry = findEntry(a.cache, a.file)
  if (!entry || !canScanTrusted(entry)) return refuse('A Trusted scan is only offered for plugins the sandbox could not read.')
  const binary = await pluginBinaryOf(entry.displayPath)
  const st = await lstat(binary).catch(() => null)
  if (!st?.isFile()) return refuse('The plugin file is no longer there. Scan again.')
  const stamp = { path: entry.displayPath, size: st.size, mtimeMs: Math.round(st.mtimeMs) }
  if (stamp.size !== entry.size || stamp.mtimeMs !== entry.mtimeMs) return refuse('The plugin file changed since it was scanned. Scan again first.')
  const sha256 = await sha256OfFile(binary)
  if (!sha256) return refuse('The plugin file could not be read.')
  const binding = { path: entry.path, size: stamp.size, mtimeMs: stamp.mtimeMs, sha256, sender: a.sender }
  if (a.nonce === undefined || a.nonce === null || a.nonce === '') {
    const vendor = await claimedVendor(entry.displayPath)
    return { kind: 'confirm', title: TRUSTED_SCAN_TITLE, body: trustedScanWarning(entry.displayPath, sha256.slice(0, 12), vendor), nonce: a.confirmations.issue(binding) }
  }
  if (!a.confirmations.take(a.nonce, binding)) return refuse('The confirmation expired or does not match this plugin. Choose "Scan as Trusted" again.')
  const late = trustedScanRefusal(a.gate())
  if (late) return refuse(late)
  const outcome = await runTrustedScan(a.sb, entry.displayPath, { signal: a.signal, timeoutMs: a.timeoutMs })
  if (a.signal?.aborted) return refuse('The plugin scan was stopped.')
  const at = (a.now ?? ((): string => new Date().toISOString()))()
  return { kind: 'done', cache: applyScanOutcome(a.cache, stamp, outcome, at, { trusted: true }) }
}

// ---- Which files ----

/** The standard per-machine and per-user VST3 folders (Steinberg's documented locations on Windows). */
export function standardVst3Folders(env: NodeJS.ProcessEnv = process.env): string[] {
  const out: string[] = []
  if (env.CommonProgramFiles) out.push(path.win32.join(env.CommonProgramFiles, 'VST3'))
  if (env.LOCALAPPDATA) out.push(path.win32.join(env.LOCALAPPDATA, 'Programs', 'Common', 'VST3'))
  return out
}

/** The standard per-machine and per-user CLAP folders on Windows (CLAP's documented search locations). */
export function standardClapFolders(env: NodeJS.ProcessEnv = process.env): string[] {
  const out: string[] = []
  if (env.CommonProgramFiles) out.push(path.win32.join(env.CommonProgramFiles, 'CLAP'))
  if (env.LOCALAPPDATA) out.push(path.win32.join(env.LOCALAPPDATA, 'Programs', 'Common', 'CLAP'))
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
 * Walks the folders for `*.vst3` files and bundles, plus `*.clap` files when `opts.clap` is set. Links/junctions are not
 * followed (a link could lead outside the folder), depth and count are capped, unreadable folders are skipped.
 * `clap` stays off in the app until CLAP hosting is complete: a scanner built without the CLAP SDK answers "no plugin"
 * for a .clap, which would quarantine a real plugin (check `mm-plugin-scanner --formats` before turning it on).
 */
export async function listPluginFiles(folders: string[], maxFiles = MAX_PLUGIN_FILES, opts: { clap?: boolean } = {}): Promise<PluginFile[]> {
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
      // CLAP on Windows is a single DLL file named *.clap (no bundle form).
      const isClap = !!opts.clap && d.name.toLowerCase().endsWith('.clap')
      if (d.isFile() && (isVst3 || isClap)) await add(full, full)
      else if (isClap) continue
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
  opts: {
    concurrency?: number; now?: () => string; signal?: AbortSignal; onProgress?: (p: ScanProgress) => void
    /** Hash of the installed scanner, computed once per pass (null = unknown: no scanner-change retries). */
    scannerSha256?: string | null
  } = {},
): Promise<{ cache: ScanCache; scanned: number; retried: number }> {
  const scannerSha256 = opts.scannerSha256 ?? null
  let retries = 0
  const todo = files.filter((f) => {
    if (needsScan(cache, f)) return true
    // DAW-E2c: sandbox-refused once more after a scanner change, capped per pass (the rest follow next pass).
    if (retries < MAX_SCANNER_RETRIES_PER_PASS && needsScannerRetry(cache, f, scannerSha256)) { retries++; return true }
    return false
  })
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
      next = applyScanOutcome(next, f, outcome, now(), { scannerSha256 })
      done++
      opts.onProgress?.({ done, total: todo.length, current: null })
    }
  }
  await Promise.all(Array.from({ length: Math.max(1, Math.min(opts.concurrency ?? SCAN_CONCURRENCY, todo.length)) }, worker))
  return { cache: next, scanned: done, retried: retries }
}

// ---- Per-profile cache file ----

/** `plugincache.json`, or `plugincache.enc` while the profile's encryption is on (same rule as the other app files). */
export const CACHE_NAME = 'plugincache'

export interface CacheCrypto {
  encrypted(): boolean
  /** The profile's data key, only while unlocked. */
  key(): BufferKey | null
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
