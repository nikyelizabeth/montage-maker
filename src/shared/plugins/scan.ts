// DAW-E2 plugin scan contract (docs/spec/2026-11-05-plugin-host-design.md section 6). Pure: no I/O, no Electron, no Node.
// The scanner process is untrusted (it loads plugin code): everything it prints is parsed here with strict types and
// size caps before main stores it. The persistent cache and the quarantine list live in one per-profile document that is
// validated as a whole on load; anything unexpected rejects the whole file, and the caller rebuilds it.

import { isDriveRoot, normalizeWinPath } from '../sandbox/policy'

export const SCAN_CACHE_VERSION = 1
/** Bytes of scanner stdout accepted per plugin file; more is invalid output. */
export const MAX_SCANNER_OUTPUT = 256 * 1024
/** Plugin classes one VST3 file may describe (shell plugins hold several). */
export const MAX_PLUGINS_PER_FILE = 64
export const MAX_TEXT = 256
export const MAX_LAYOUTS = 32
export const MAX_BUSES = 16
export const MAX_CHANNELS = 64
export const MAX_CACHE_ENTRIES = 4096
export const MAX_DETAIL = 300

export type PluginFormat = 'VST3' | 'CLAP'
export type PluginCategory = 'instrument' | 'effect'

/**
 * CLAP plugin ids are free-form reverse-DNS strings; the scanner reports `CLAP-` + the first 32 upper-case hex digits of
 * SHA-256(UTF-8 id) instead, so the uid fits every existing uid validator (letters, digits, '-', at most 64) and never
 * carries plugin-chosen text. The host re-derives it from the factory's descriptors to find the class to create.
 */
export const CLAP_UID_RE = /^CLAP-[0-9A-F]{32}$/

/** Plugin format of a plugin file by its extension (`.vst3` / `.clap`, any case); null for anything else. */
export function pluginFormatForPath(p: string): PluginFormat | null {
  const lower = p.toLowerCase()
  if (lower.endsWith('.vst3')) return 'VST3'
  if (lower.endsWith('.clap')) return 'CLAP'
  return null
}

/** One accepted bus layout: channel count per input bus and per output bus. */
export interface BusLayout { inputs: number[]; outputs: number[] }

export interface PluginDescription {
  /** Format-specific unique id (VST3 class id), stable across rescans. */
  uid: string
  name: string
  vendor: string
  version: string
  format: PluginFormat
  category: PluginCategory
  layouts: BusLayout[]
}

/** DAW-E2b added 'too-large', 'unsafe-bundle' (staging refused) and 'sandbox-refused' (module load refused in the LPAC). */
export type QuarantineReason = 'crash' | 'timeout' | 'invalid-output' | 'no-plugins' | 'host-crash' | 'too-large' | 'unsafe-bundle' | 'sandbox-refused'

export interface ScanQuarantine { reason: QuarantineReason; detail: string; at: string }

export interface ScanCacheEntry {
  /** Normalised plugin file path (lower-case, see normalizeWinPath). */
  path: string
  /** Path as found on disk, for display. */
  displayPath: string
  size: number
  mtimeMs: number
  scannedAt: string
  plugins: PluginDescription[]
  quarantine: ScanQuarantine | null
  /** DAW-E2c: this result came from a user-confirmed Trusted scan (threat model 5.2.1). Absent = sandboxed scan. */
  trustedScan?: true
  /** DAW-E2c: SHA-256 of the scanner that produced a `sandbox-refused` quarantine (rescanned once when it changes). */
  scannerSha256?: string
}

export interface ScanCache {
  version: typeof SCAN_CACHE_VERSION
  entries: ScanCacheEntry[]
  /** User-added scan folders (validated by main when added), as chosen; the standard VST3 folders are implicit. */
  folders: string[]
}

export const MAX_USER_FOLDERS = 32

export const emptyScanCache = (): ScanCache => ({ version: SCAN_CACHE_VERSION, entries: [], folders: [] })

export const QUARANTINE_TEXT: Record<QuarantineReason, string> = {
  crash: 'The scanner crashed while reading this plugin.',
  timeout: 'Reading this plugin took too long.',
  'invalid-output': 'This plugin returned an invalid description.',
  'no-plugins': 'No plugin was found in this file.',
  'host-crash': 'This plugin crashed the plugin host.',
  'too-large': 'This plugin is too large to scan.',
  'unsafe-bundle': 'This plugin folder contains links, so it was not scanned.',
  'sandbox-refused': 'This plugin could not be read inside the plugin sandbox.',
}

// ---- Scanner output ----

export type ScannerParse = { ok: true; plugins: PluginDescription[] } | { ok: false; detail: string }

/** Printable text only: control characters (incl. bidi overrides) are refused rather than shown. */
function text(v: unknown, allowEmpty: boolean): string | null {
  if (typeof v !== 'string') return null
  if (v.length > MAX_TEXT) return null
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f-\u009f‎‏‪-‮⁦-⁩]/.test(v)) return null
  const t = v.trim()
  if (!allowEmpty && t.length === 0) return null
  return t
}

function channelList(v: unknown): number[] | null {
  if (!Array.isArray(v) || v.length > MAX_BUSES) return null
  const out: number[] = []
  for (const c of v) {
    if (typeof c !== 'number' || !Number.isInteger(c) || c < 0 || c > MAX_CHANNELS) return null
    out.push(c)
  }
  return out
}

function layout(v: unknown): BusLayout | null {
  if (!isPlainObject(v) || !onlyKeys(v, ['inputs', 'outputs'])) return null
  const inputs = channelList(v.inputs)
  const outputs = channelList(v.outputs)
  return inputs && outputs ? { inputs, outputs } : null
}

const UID_RE = /^[A-Za-z0-9:._-]{1,64}$/

export function parseDescription(v: unknown): PluginDescription | null {
  if (!isPlainObject(v) || !onlyKeys(v, ['uid', 'name', 'vendor', 'version', 'format', 'category', 'layouts'])) return null
  if (typeof v.uid !== 'string' || !UID_RE.test(v.uid)) return null
  const name = text(v.name, false)
  const vendor = text(v.vendor ?? '', true)
  const version = text(v.version ?? '', true)
  if (name === null || vendor === null || version === null) return null
  if (v.format !== 'VST3' && v.format !== 'CLAP') return null
  // A CLAP class is only ever named by its hashed id; a VST3 uid in that shape is refused too, so the two never mix.
  if ((v.format === 'CLAP') !== CLAP_UID_RE.test(v.uid)) return null
  if (v.category !== 'instrument' && v.category !== 'effect') return null
  if (!Array.isArray(v.layouts) || v.layouts.length > MAX_LAYOUTS) return null
  const layouts: BusLayout[] = []
  for (const l of v.layouts) {
    const ok = layout(l)
    if (!ok) return null
    layouts.push(ok)
  }
  return { uid: v.uid, name, vendor, version, format: v.format, category: v.category, layouts }
}

/**
 * Scanner stdout is exactly one JSON object `{ "v": 1, "plugins": [...] }` (whitespace around it allowed).
 * Anything else (oversize, extra keys, a bad record, duplicates) is invalid: the plugin file is quarantined.
 * `expect` (the scanned file's format, see pluginFormatForPath) also makes a record of another format invalid.
 */
export function parseScannerOutput(stdout: string, expect?: PluginFormat): ScannerParse {
  if (typeof stdout !== 'string') return { ok: false, detail: 'no output' }
  if (stdout.length > MAX_SCANNER_OUTPUT) return { ok: false, detail: 'output too large' }
  let raw: unknown
  try { raw = JSON.parse(stdout) } catch { return { ok: false, detail: stdout.trim() ? 'output is not valid JSON' : 'no output' } }
  if (!isPlainObject(raw) || !onlyKeys(raw, ['v', 'plugins']) || raw.v !== 1) return { ok: false, detail: 'unexpected output shape' }
  if (!Array.isArray(raw.plugins) || raw.plugins.length > MAX_PLUGINS_PER_FILE) return { ok: false, detail: 'unexpected plugin list' }
  const plugins: PluginDescription[] = []
  const seen = new Set<string>()
  for (const p of raw.plugins) {
    const d = parseDescription(p)
    if (!d) return { ok: false, detail: 'a plugin description is invalid' }
    if (expect && d.format !== expect) return { ok: false, detail: 'plugin format does not match the file' }
    if (seen.has(d.uid)) return { ok: false, detail: 'duplicate plugin id' }
    seen.add(d.uid)
    plugins.push(d)
  }
  return { ok: true, plugins }
}

// ---- Cache document ----

const QUARANTINE_REASONS: QuarantineReason[] = ['crash', 'timeout', 'invalid-output', 'no-plugins', 'host-crash', 'too-large', 'unsafe-bundle', 'sandbox-refused']

function parseQuarantine(v: unknown): ScanQuarantine | null | undefined {
  if (v === null) return null
  if (!isPlainObject(v) || !onlyKeys(v, ['reason', 'detail', 'at'])) return undefined
  if (!QUARANTINE_REASONS.includes(v.reason as QuarantineReason)) return undefined
  if (typeof v.detail !== 'string' || v.detail.length > MAX_DETAIL || typeof v.at !== 'string' || v.at.length > 40) return undefined
  return { reason: v.reason as QuarantineReason, detail: v.detail, at: v.at }
}

const SHA256_RE = /^[0-9a-f]{64}$/

function parseEntry(v: unknown): ScanCacheEntry | null {
  if (!isPlainObject(v) || !onlyKeys(v, ['path', 'displayPath', 'size', 'mtimeMs', 'scannedAt', 'plugins', 'quarantine', 'trustedScan', 'scannerSha256'])) return null
  if (v.trustedScan !== undefined && v.trustedScan !== true) return null
  if (typeof v.path !== 'string' || normalizeWinPath(v.path) !== v.path) return null
  if (typeof v.displayPath !== 'string' || normalizeWinPath(v.displayPath) !== v.path) return null
  if (!isCount(v.size) || !isCount(v.mtimeMs)) return null
  if (typeof v.scannedAt !== 'string' || v.scannedAt.length > 40) return null
  if (!Array.isArray(v.plugins) || v.plugins.length > MAX_PLUGINS_PER_FILE) return null
  const plugins: PluginDescription[] = []
  const fileFormat = pluginFormatForPath(v.path) ?? 'VST3'
  for (const p of v.plugins) {
    const d = parseDescription(p)
    if (!d || d.format !== fileFormat) return null
    plugins.push(d)
  }
  const quarantine = parseQuarantine(v.quarantine)
  if (quarantine === undefined) return null
  const entry: ScanCacheEntry = { path: v.path, displayPath: v.displayPath, size: v.size, mtimeMs: v.mtimeMs, scannedAt: v.scannedAt, plugins, quarantine }
  if (v.trustedScan === true) entry.trustedScan = true
  // Hostile input: a malformed hash is dropped (counts as "different scanner": at most one rescan), never trusted.
  if (typeof v.scannerSha256 === 'string' && SHA256_RE.test(v.scannerSha256)) entry.scannerSha256 = v.scannerSha256
  return entry
}

/** Whole-document validation: null means "corrupt, rebuild" (never a partial cache). */
export function parseScanCache(raw: unknown): ScanCache | null {
  if (!isPlainObject(raw) || !onlyKeys(raw, ['version', 'entries', 'folders']) || raw.version !== SCAN_CACHE_VERSION) return null
  if (!Array.isArray(raw.entries) || raw.entries.length > MAX_CACHE_ENTRIES) return null
  const folders = raw.folders ?? []
  if (!Array.isArray(folders) || folders.length > MAX_USER_FOLDERS) return null
  for (const f of folders) {
    const n = typeof f === 'string' ? normalizeWinPath(f) : null
    if (n === null || isDriveRoot(n)) return null
  }
  const entries: ScanCacheEntry[] = []
  const seen = new Set<string>()
  for (const e of raw.entries) {
    const entry = parseEntry(e)
    if (!entry || seen.has(entry.path)) return null
    seen.add(entry.path)
    entries.push(entry)
  }
  return { version: SCAN_CACHE_VERSION, entries, folders: folders as string[] }
}

/** Adds a folder main already validated (validateScanFolder); duplicates (same normalised path) are ignored. */
export function addFolder(cache: ScanCache, folder: string): ScanCache {
  const n = normalizeWinPath(folder)
  if (n === null || isDriveRoot(n)) throw new Error('not a folder that can be scanned')
  if (cache.folders.some((f) => normalizeWinPath(f) === n)) return cache
  if (cache.folders.length >= MAX_USER_FOLDERS) throw new Error('too many plugin folders')
  return { ...cache, folders: [...cache.folders, folder] }
}

/** Removes a user folder; its plugins are forgotten at the next scan (pruneMissing). */
export function removeFolder(cache: ScanCache, folder: string): ScanCache {
  const n = normalizeWinPath(folder)
  return { ...cache, folders: cache.folders.filter((f) => normalizeWinPath(f) !== n) }
}

// ---- Cache operations (pure, return new documents) ----

export interface FileStamp { path: string; size: number; mtimeMs: number }

export type ScanOutcome =
  | { kind: 'ok'; plugins: PluginDescription[] }
  | { kind: 'crash' | 'timeout' | 'invalid-output' | 'too-large' | 'unsafe-bundle' | 'sandbox-refused'; detail: string }

export function findEntry(cache: ScanCache, file: string): ScanCacheEntry | undefined {
  const p = normalizeWinPath(file)
  return p === null ? undefined : cache.entries.find((e) => e.path === p)
}

/**
 * A file is (re)scanned when it is new or its size/mtime changed. A quarantined file whose size and mtime are
 * unchanged is NOT rescanned (it would crash the scanner again); the user clears it explicitly, or updates it.
 */
export function needsScan(cache: ScanCache, stamp: FileStamp): boolean {
  const e = findEntry(cache, stamp.path)
  return !e || e.size !== stamp.size || e.mtimeMs !== stamp.mtimeMs
}

/**
 * DAW-E2c: an unchanged `sandbox-refused` entry (from a sandboxed scan) is rescanned once when the installed scanner's
 * SHA-256 differs from the one stored with it (e.g. after the LPAC load fix). The new outcome stores the new hash, so an
 * unchanged scanner never rescans it again. `scannerSha256` null (hashing failed) = never.
 */
export function needsScannerRetry(cache: ScanCache, stamp: FileStamp, scannerSha256: string | null): boolean {
  if (scannerSha256 === null || !SHA256_RE.test(scannerSha256)) return false
  const e = findEntry(cache, stamp.path)
  if (!e || e.size !== stamp.size || e.mtimeMs !== stamp.mtimeMs) return false
  return e.quarantine?.reason === 'sandbox-refused' && !e.trustedScan && e.scannerSha256 !== scannerSha256
}

/** Quarantine reasons that are limits of the sandbox, where the user may choose a Trusted scan (threat model 5.2.1). */
export const TRUSTED_SCAN_REASONS: QuarantineReason[] = ['sandbox-refused', 'timeout']

export const canScanTrusted = (e: ScanCacheEntry | undefined): boolean => !!e?.quarantine && TRUSTED_SCAN_REASONS.includes(e.quarantine.reason)

export const TRUSTED_SCAN_TITLE = 'Scan as Trusted?'
const MAX_VENDOR_SHOWN = 64

/** Vendor a bundle claims (moduleinfo.json, untrusted): printable text only, whitespace collapsed, capped; else null. */
export function cleanClaimedVendor(v: unknown): string | null {
  if (typeof v !== 'string') return null
  // eslint-disable-next-line no-control-regex
  const t = v.replace(/[\u0000-\u001f\u007f-\u009f­؜᠎​-‏‪-‮⁠-⁯﻿]/g, '').replace(/\s+/g, ' ').trim()
  return t ? t.slice(0, MAX_VENDOR_SHOWN) : null
}

/**
 * The confirmation text for one Trusted scan. Main builds it from the cache entry and the file; the path and the hash
 * prefix identify the plugin, the vendor is only what the file claims.
 */
export function trustedScanWarning(file: string, sha256Prefix: string, claimedVendor: string | null): string {
  const vendor = claimedVendor ? `The plugin claims to be from "${claimedVendor}".` : 'The plugin does not name its vendor.'
  return `${file} (SHA-256 ${sha256Prefix}…). ${vendor} A Trusted scan runs this plugin outside the plugin sandbox for up to 30 seconds: ` +
    'it can read your files and use the network. Other Montage Mirage windows or profiles that are unlocked are not detected. ' +
    'Only scan plugins from vendors you trust.'
}

export interface OutcomeMeta {
  /** The result of a user-confirmed Trusted scan. */
  trusted?: boolean
  /** Hash of the scanner that ran (stored with a sandbox-refused result). */
  scannerSha256?: string | null
}

export function applyScanOutcome(cache: ScanCache, stamp: FileStamp, outcome: ScanOutcome, at: string, meta: OutcomeMeta = {}): ScanCache {
  const path = normalizeWinPath(stamp.path)
  if (path === null) throw new Error('not an absolute local path')
  let plugins: PluginDescription[] = []
  let quarantine: ScanQuarantine | null = null
  if (outcome.kind === 'ok' && outcome.plugins.length > 0) plugins = outcome.plugins
  else if (outcome.kind === 'ok') quarantine = { reason: 'no-plugins', detail: '', at }
  else quarantine = { reason: outcome.kind, detail: outcome.detail.slice(0, MAX_DETAIL), at }
  const entry: ScanCacheEntry = { path, displayPath: stamp.path, size: stamp.size, mtimeMs: stamp.mtimeMs, scannedAt: at, plugins, quarantine }
  if (meta.trusted) entry.trustedScan = true
  else if (quarantine?.reason === 'sandbox-refused' && meta.scannerSha256 && SHA256_RE.test(meta.scannerSha256)) entry.scannerSha256 = meta.scannerSha256
  const rest = cache.entries.filter((e) => e.path !== path)
  if (rest.length >= MAX_CACHE_ENTRIES) throw new Error('too many plugin files')
  return { ...cache, entries: [...rest, entry] }
}

/** The plugin host crashed on this file: quarantine it, keeping what the scan knew. */
export function quarantineForHostCrash(cache: ScanCache, file: string, detail: string, at: string): ScanCache {
  const p = normalizeWinPath(file)
  return { ...cache, entries: cache.entries.map((e) => (e.path === p ? { ...e, quarantine: { reason: 'host-crash', detail: detail.slice(0, MAX_DETAIL), at } } : e)) }
}

/**
 * Explicit user action. The entry is dropped (not marked clean): the next scan reads the file again, and a plugin that
 * still crashes goes straight back into quarantine.
 */
export function clearQuarantine(cache: ScanCache, file: string): ScanCache {
  const p = normalizeWinPath(file)
  return { ...cache, entries: cache.entries.filter((e) => !(e.path === p && e.quarantine)) }
}

/** Files that no longer exist under the scanned folders are forgotten (their container profiles too, by the caller). */
export function pruneMissing(cache: ScanCache, present: Set<string>): { cache: ScanCache; removed: ScanCacheEntry[] } {
  const removed = cache.entries.filter((e) => !present.has(e.path))
  return { cache: { ...cache, entries: cache.entries.filter((e) => present.has(e.path)) }, removed }
}

// ---- Plugin Browser rows ----

export interface PluginRow {
  key: string
  name: string
  vendor: string
  version: string
  category: PluginCategory | null
  format: PluginFormat
  file: string
  status: 'ok' | 'quarantined'
  reason: string | null
  /** Short reason detail, if any (never shown for 'ok'). */
  detail: string | null
  /** DAW-E2c: the result came from a Trusted scan. */
  trustedScan: boolean
  /** DAW-E2c: "Scan as Trusted…" is offered (quarantined because of a sandbox limit). */
  canScanTrusted: boolean
  /** DAW-E6b: the plugin class id (hosting settings key: "Run alone", crash history); absent for a quarantined file row. */
  uid?: string
  /** DAW-G2: an instrument with several output buses: how many (largest scanned layout, at most 8); absent = one. */
  outputBuses?: number
}

/** DAW-G2: output buses of a scanned plugin (largest layout), capped at 8; 1 = single output. */
export function scannedOutputBuses(layouts: readonly BusLayout[]): number {
  let n = 1
  for (const l of layouts) n = Math.max(n, l.outputs.length)
  return Math.min(n, 8)
}

function baseName(p: string): string {
  const i = p.lastIndexOf('\\')
  return i >= 0 ? p.slice(i + 1) : p
}

/** Every plugin (one row per class) plus one row per quarantined file, sorted by name; case-insensitive search on name/vendor/file. */
export function pluginRows(cache: ScanCache, query = '', filter: 'all' | 'instrument' | 'effect' | 'quarantined' = 'all'): PluginRow[] {
  const rows: PluginRow[] = []
  for (const e of cache.entries) {
    if (e.quarantine) {
      rows.push({ key: `q:${e.path}`, name: baseName(e.displayPath), vendor: '', version: '', category: null, format: pluginFormatForPath(e.path) ?? 'VST3', file: e.displayPath, status: 'quarantined', reason: QUARANTINE_TEXT[e.quarantine.reason], detail: e.quarantine.detail || null, trustedScan: !!e.trustedScan, canScanTrusted: canScanTrusted(e) })
      continue
    }
    for (const p of e.plugins) {
      const outs = p.category === 'instrument' ? scannedOutputBuses(p.layouts) : 1 // DAW-G2
      rows.push({ key: `p:${e.path}:${p.uid}`, name: p.name, vendor: p.vendor, version: p.version, category: p.category, format: p.format, file: e.displayPath, status: 'ok', reason: null, detail: null, trustedScan: !!e.trustedScan, canScanTrusted: false, uid: p.uid, ...(outs > 1 ? { outputBuses: outs } : {}) })
    }
  }
  const q = query.trim().toLowerCase()
  return rows
    .filter((r) => filter === 'all' || (filter === 'quarantined' ? r.status === 'quarantined' : r.category === filter))
    .filter((r) => !q || r.name.toLowerCase().includes(q) || r.vendor.toLowerCase().includes(q) || r.file.toLowerCase().includes(q))
    .sort((a, b) => a.name.localeCompare(b.name) || a.file.localeCompare(b.file))
}

/** What the Plugin Browser IPC answers (src/main/pluginScanIpc.ts). */
export interface PluginList {
  ok: true
  rows: PluginRow[]
  /** Standard VST3 folders (always scanned) first, then the user's own. */
  folders: { path: string; standard: boolean }[]
  scanning: boolean
  /** 'rebuilt' when an unreadable cache was replaced by an empty one. */
  cacheState: 'ok' | 'new' | 'rebuilt' | 'locked'
  lastScan: string | null
}
export type PluginListResult = PluginList | { ok: false; error: string }
/**
 * `plugins:scanTrusted` (DAW-E2c): without a valid nonce main answers `confirm` (nothing launched); the renderer shows it in
 * the shared confirm dialog and calls again with `confirm.nonce` (single use, 60 s, bound to file, stamp, hash and sender).
 */
export type TrustedScanReply = PluginListResult | { ok: false; error: string; confirm: { title: string; body: string; nonce: string } }

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v) && Object.getPrototypeOf(v) === Object.prototype
}
function onlyKeys(v: Record<string, unknown>, allowed: string[]): boolean { return Object.keys(v).every((k) => allowed.includes(k)) }
function isCount(v: unknown): v is number { return typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= Number.MAX_SAFE_INTEGER }
