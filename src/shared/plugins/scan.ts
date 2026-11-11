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

export type PluginFormat = 'VST3'
export type PluginCategory = 'instrument' | 'effect'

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
  if (v.format !== 'VST3') return null
  if (v.category !== 'instrument' && v.category !== 'effect') return null
  if (!Array.isArray(v.layouts) || v.layouts.length > MAX_LAYOUTS) return null
  const layouts: BusLayout[] = []
  for (const l of v.layouts) {
    const ok = layout(l)
    if (!ok) return null
    layouts.push(ok)
  }
  return { uid: v.uid, name, vendor, version, format: 'VST3', category: v.category, layouts }
}

/**
 * Scanner stdout is exactly one JSON object `{ "v": 1, "plugins": [...] }` (whitespace around it allowed).
 * Anything else (oversize, extra keys, a bad record, duplicates) is invalid: the plugin file is quarantined.
 */
export function parseScannerOutput(stdout: string): ScannerParse {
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

function parseEntry(v: unknown): ScanCacheEntry | null {
  if (!isPlainObject(v) || !onlyKeys(v, ['path', 'displayPath', 'size', 'mtimeMs', 'scannedAt', 'plugins', 'quarantine'])) return null
  if (typeof v.path !== 'string' || normalizeWinPath(v.path) !== v.path) return null
  if (typeof v.displayPath !== 'string' || normalizeWinPath(v.displayPath) !== v.path) return null
  if (!isCount(v.size) || !isCount(v.mtimeMs)) return null
  if (typeof v.scannedAt !== 'string' || v.scannedAt.length > 40) return null
  if (!Array.isArray(v.plugins) || v.plugins.length > MAX_PLUGINS_PER_FILE) return null
  const plugins: PluginDescription[] = []
  for (const p of v.plugins) {
    const d = parseDescription(p)
    if (!d) return null
    plugins.push(d)
  }
  const quarantine = parseQuarantine(v.quarantine)
  if (quarantine === undefined) return null
  return { path: v.path, displayPath: v.displayPath, size: v.size, mtimeMs: v.mtimeMs, scannedAt: v.scannedAt, plugins, quarantine }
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

export function applyScanOutcome(cache: ScanCache, stamp: FileStamp, outcome: ScanOutcome, at: string): ScanCache {
  const path = normalizeWinPath(stamp.path)
  if (path === null) throw new Error('not an absolute local path')
  let plugins: PluginDescription[] = []
  let quarantine: ScanQuarantine | null = null
  if (outcome.kind === 'ok' && outcome.plugins.length > 0) plugins = outcome.plugins
  else if (outcome.kind === 'ok') quarantine = { reason: 'no-plugins', detail: '', at }
  else quarantine = { reason: outcome.kind, detail: outcome.detail.slice(0, MAX_DETAIL), at }
  const entry: ScanCacheEntry = { path, displayPath: stamp.path, size: stamp.size, mtimeMs: stamp.mtimeMs, scannedAt: at, plugins, quarantine }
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
      rows.push({ key: `q:${e.path}`, name: baseName(e.displayPath), vendor: '', version: '', category: null, format: 'VST3', file: e.displayPath, status: 'quarantined', reason: QUARANTINE_TEXT[e.quarantine.reason], detail: e.quarantine.detail || null })
      continue
    }
    for (const p of e.plugins) rows.push({ key: `p:${e.path}:${p.uid}`, name: p.name, vendor: p.vendor, version: p.version, category: p.category, format: p.format, file: e.displayPath, status: 'ok', reason: null, detail: null })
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

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v) && Object.getPrototypeOf(v) === Object.prototype
}
function onlyKeys(v: Record<string, unknown>, allowed: string[]): boolean { return Object.keys(v).every((k) => allowed.includes(k)) }
function isCount(v: unknown): v is number { return typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= Number.MAX_SAFE_INTEGER }
