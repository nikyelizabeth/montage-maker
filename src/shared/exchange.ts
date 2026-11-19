/**
 * Stem/project exchange package (MU-9), pure part: manifest shape, validation and file naming.
 *
 * A package is a folder. Plain packages are readable by any DAW as files:
 *   manifest.json            this manifest (format, tempo map, key, markers, track names, entry list)
 *   stems/<track>.<ext>      audio stems
 *   midi/<track>.mid         MIDI files
 * Protected packages never hold plaintext: every entry is an MMENC2 file under an opaque name (`data/NNN.mmx`), the manifest
 * is `manifest.mmx` (MMENC2), and the only plain file is `exchange.json` ({format, version, protected: true}) without names.
 *
 * Every entry records its plain size and SHA-256, so a changed, swapped or cut entry is refused on read.
 * No I/O here (see src/main/exchange.ts).
 */

export const EXCHANGE_FORMAT = 'montage-mirage-exchange'
export const EXCHANGE_VERSION = 1
export const EXCHANGE_MANIFEST_PLAIN = 'manifest.json'
export const EXCHANGE_MANIFEST_SEALED = 'manifest.mmx'
export const EXCHANGE_MARKER = 'exchange.json'
export const EXCHANGE_MAX_ENTRIES = 256
export const EXCHANGE_MAX_MARKERS = 2000
export const EXCHANGE_MAX_TEMPOS = 2000

export type ExchangeEntryKind = 'stem' | 'midi'

export const EXCHANGE_AUDIO_EXTS = ['wav', 'flac', 'aif', 'aiff', 'mp3', 'ogg'] as const
export type ExchangeExt = (typeof EXCHANGE_AUDIO_EXTS)[number] | 'mid'

export interface ExchangeTempo {
  /** Seconds from the song start where this tempo begins. */
  sec: number
  bpm: number
}

export interface ExchangeMarker {
  sec: number
  name: string
}

export interface ExchangeEntry {
  kind: ExchangeEntryKind
  /** Track name as shown in Mirage (free text, not a path). */
  name: string
  /** Path inside the package, forward slashes (`stems/Bass.wav`, `data/001.mmx`). */
  file: string
  ext: ExchangeExt
  /** Plain (decrypted) size in bytes. */
  size: number
  /** Plain (decrypted) SHA-256, lowercase hex. */
  sha256: string
}

export interface ExchangeManifest {
  format: typeof EXCHANGE_FORMAT
  version: typeof EXCHANGE_VERSION
  title: string
  createdAt: string
  /** Song length in seconds (0 = unknown). */
  durationSec: number
  sampleRate: number | null
  tempoMap: ExchangeTempo[]
  timeSignature: { num: number; den: number } | null
  key: string | null
  markers: ExchangeMarker[]
  entries: ExchangeEntry[]
}

/** The plain marker of a package; a protected package's marker carries no names. */
export interface ExchangeMarkerFile {
  format: typeof EXCHANGE_FORMAT
  version: number
  protected: boolean
}

const MAX_NAME = 120
// Windows reserved device names (case-insensitive, with or without extension).
const RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i

/** A file-name-safe version of a track name (no path separators, control or reserved characters). */
export function safeFileBase(name: string): string {
  let s = String(name ?? '')
    .normalize('NFC')
    .replace(/[\u0000-\u001f\u007f<>:"/\\|?*]/g, '_')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[. ]+$/g, '')
    .replace(/^\.+/, '')
  if (s.length > MAX_NAME) s = s.slice(0, MAX_NAME).trim()
  if (!s) s = 'Track'
  if (RESERVED.test(s)) s = `${s}_`
  return s
}

export function extOk(kind: ExchangeEntryKind, ext: string): ext is ExchangeExt {
  return kind === 'midi' ? ext === 'mid' : (EXCHANGE_AUDIO_EXTS as readonly string[]).includes(ext)
}

/**
 * Package-relative file names for entries in order. Plain: `stems/<name>.<ext>` / `midi/<name>.mid`, unique case-insensitively
 * (`Bass (2).wav`). Protected: opaque `data/001.mmx`... so track names never appear on disk.
 */
export function planEntryFiles(entries: ReadonlyArray<{ kind: ExchangeEntryKind; name: string; ext: ExchangeExt }>, protectedPkg: boolean): string[] {
  if (entries.length > EXCHANGE_MAX_ENTRIES) throw new Error(`An exchange package holds at most ${EXCHANGE_MAX_ENTRIES} files.`)
  const used = new Set<string>()
  return entries.map((e, i) => {
    if (!extOk(e.kind, e.ext)) throw new Error(`"${e.ext}" is not a ${e.kind === 'midi' ? 'MIDI' : 'stem'} file type.`)
    if (protectedPkg) return `data/${String(i + 1).padStart(3, '0')}.mmx`
    const dir = e.kind === 'midi' ? 'midi' : 'stems'
    const base = safeFileBase(e.name)
    let file = `${dir}/${base}.${e.ext}`
    for (let n = 2; used.has(file.toLowerCase()); n++) file = `${dir}/${base} (${n}).${e.ext}`
    used.add(file.toLowerCase())
    return file
  })
}

/** True for a package-relative entry path this format can produce: one known folder plus one safe file name. */
export function isSafeEntryPath(p: unknown, protectedPkg: boolean): p is string {
  if (typeof p !== 'string' || p.length > 200) return false
  if (protectedPkg) return /^data\/\d{3}\.mmx$/.test(p)
  const m = /^(stems|midi)\/([^/\\]+)\.([a-z0-9]{1,8})$/.exec(p)
  if (!m) return false
  // The base must already be what safeFileBase makes: no separators, control/reserved characters, dot-only or `..` names.
  return safeFileBase(m[2]!) === m[2]
}

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const str = (v: unknown, max: number): string | null => (typeof v === 'string' && v.length <= max ? v : null)

export type ManifestResult = { ok: true; manifest: ExchangeManifest } | { ok: false; error: string }

/** Strict validation of a parsed manifest (from an untrusted package). */
export function validateManifest(raw: unknown, protectedPkg: boolean): ManifestResult {
  const bad = (error: string): ManifestResult => ({ ok: false, error })
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return bad('The package manifest is not an object.')
  const r = raw as Record<string, unknown>
  if (r.format !== EXCHANGE_FORMAT) return bad('This folder is not a Montage Mirage exchange package.')
  if (r.version !== EXCHANGE_VERSION) return bad('This exchange package was made by a newer version.')
  const title = str(r.title, 300)
  const createdAt = str(r.createdAt, 64)
  if (title === null || createdAt === null) return bad('The package title or date is invalid.')
  if (!isNum(r.durationSec) || r.durationSec < 0) return bad('The package length is invalid.')
  const sampleRate = r.sampleRate === null ? null : isNum(r.sampleRate) && r.sampleRate >= 8000 && r.sampleRate <= 768000 ? r.sampleRate : undefined
  if (sampleRate === undefined) return bad('The package sample rate is invalid.')
  if (!Array.isArray(r.tempoMap) || r.tempoMap.length > EXCHANGE_MAX_TEMPOS) return bad('The tempo map is invalid.')
  const tempoMap: ExchangeTempo[] = []
  for (const t of r.tempoMap) {
    const o = t as Record<string, unknown>
    if (!o || !isNum(o.sec) || o.sec < 0 || !isNum(o.bpm) || o.bpm < 1 || o.bpm > 999) return bad('The tempo map is invalid.')
    tempoMap.push({ sec: o.sec, bpm: o.bpm })
  }
  let timeSignature: ExchangeManifest['timeSignature'] = null
  if (r.timeSignature !== null) {
    const ts = r.timeSignature as Record<string, unknown>
    if (!ts || !isNum(ts.num) || !isNum(ts.den) || !Number.isInteger(ts.num) || ts.num < 1 || ts.num > 64 || ![1, 2, 4, 8, 16, 32].includes(ts.den)) {
      return bad('The time signature is invalid.')
    }
    timeSignature = { num: ts.num, den: ts.den }
  }
  const key = r.key === null ? null : str(r.key, 32)
  if (key === null && r.key !== null) return bad('The key is invalid.')
  if (!Array.isArray(r.markers) || r.markers.length > EXCHANGE_MAX_MARKERS) return bad('The markers are invalid.')
  const markers: ExchangeMarker[] = []
  for (const m of r.markers) {
    const o = m as Record<string, unknown>
    const name = o ? str(o.name, 200) : null
    if (!o || !isNum(o.sec) || o.sec < 0 || name === null) return bad('The markers are invalid.')
    markers.push({ sec: o.sec, name })
  }
  if (!Array.isArray(r.entries) || r.entries.length > EXCHANGE_MAX_ENTRIES) return bad('The file list is invalid.')
  const entries: ExchangeEntry[] = []
  const files = new Set<string>()
  for (const e of r.entries) {
    const o = e as Record<string, unknown>
    if (!o || (o.kind !== 'stem' && o.kind !== 'midi')) return bad('A file in the package has an unknown kind.')
    const name = str(o.name, 300)
    if (name === null) return bad('A track name is invalid.')
    if (typeof o.ext !== 'string' || !extOk(o.kind, o.ext)) return bad('A file in the package has an unsupported type.')
    if (!isSafeEntryPath(o.file, protectedPkg)) return bad('A file path in the package is not allowed.')
    if (!protectedPkg && !o.file.toLowerCase().endsWith(`.${o.ext}`)) return bad('A file name does not match its type.')
    if (files.has(o.file.toLowerCase())) return bad('The package lists the same file twice.')
    files.add(o.file.toLowerCase())
    if (!isNum(o.size) || !Number.isInteger(o.size) || o.size < 0) return bad('A file size is invalid.')
    if (typeof o.sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(o.sha256)) return bad('A file checksum is invalid.')
    entries.push({ kind: o.kind, name, file: o.file, ext: o.ext, size: o.size, sha256: o.sha256 })
  }
  return {
    ok: true,
    manifest: { format: EXCHANGE_FORMAT, version: EXCHANGE_VERSION, title, createdAt, durationSec: r.durationSec, sampleRate, tempoMap, timeSignature, key, markers, entries }
  }
}

export function validateMarker(raw: unknown): ExchangeMarkerFile | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  if (r.format !== EXCHANGE_FORMAT || typeof r.version !== 'number' || typeof r.protected !== 'boolean') return null
  return { format: EXCHANGE_FORMAT, version: r.version, protected: r.protected }
}
