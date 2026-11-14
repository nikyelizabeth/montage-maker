/**
 * Optional Sound Library pack contracts (docs/spec/SOUND-PACKS.md).
 * Pure shared shapes + validation — no I/O. Install/download jobs live in main `packJobs`.
 */

/** Owner factory compressed target (optional packs are separate and do not count toward this). */
export const FACTORY_SOUND_LIBRARY_TARGET_BYTES = 250 * 1024 * 1024
/** Measured ceiling before optional packs must stay out of the factory installer. */
export const FACTORY_SOUND_LIBRARY_MAX_BYTES = 500 * 1024 * 1024

/** Licence ids allowed on optional packs until SL1 enum merges (fail closed). */
export const SOUND_PACK_LICENCE_ALLOWLIST = ['CC0-1.0', 'self-made'] as const
export type SoundPackLicenceId = (typeof SOUND_PACK_LICENCE_ALLOWLIST)[number]

export type SoundPackState =
  | 'absent'
  | 'downloading'
  | 'verifying'
  | 'extracting'
  | 'installed'
  | 'update-available'
  | 'removing'
  | 'failed'
  | 'corrupt'

export type SoundPackRefusal =
  | 'flag-off'
  | 'locked'
  | 'decoy'
  | 'forbidden'
  | 'unknown-pack'
  | 'unpinned'
  | 'bad-url'
  | 'bad-host'
  | 'network'
  | 'checksum'
  | 'licence-denied'
  | 'attribution-required'
  | 'root-excluded'
  | 'busy'
  | 'cancelled'
  | 'corrupt'
  | 'extract'
  | 'disk-full'
  | 'min-app'
  | 'confirm-required'
  | 'remote-disabled'
  | 'bad-path'
  | 'not-json'
  | 'not-catalogue'

export interface SoundPackPin {
  id: string
  displayName: string
  version: string
  semver: string
  bytes: number
  sha256: string
  /** HTTPS URLs when a remote source is configured; empty when local-import only. */
  urls: string[]
  hostsAllowlist: string[]
  licenceId: SoundPackLicenceId | string
  licenceSummary: string
  /** Preserved NOTICE / licence text used for the licence digest. */
  licenceText: string
  requiresAttribution: boolean
  minAppVersion: string
  featureFlag: string
  tags: string[]
  fileCountHint: number
}

export interface SoundPackCatalogue {
  schemaVersion: 1
  packs: SoundPackPin[]
}

export interface SoundPackFileEntry {
  path: string
  size: number
  sha256: string
  licenceId: string
  sourceUrl: string
  publisher: string
  creator: string
  libraryName: string
  libraryVersion: string
  licenceName: string
  licenceVersion: string
  licenceUrl: string
  attribution: string
  originalFilename: string
  modifications: string[]
  destination: string
  approval: string
}

export interface SoundPackInstallRecord {
  schemaVersion: 1
  id: string
  version: string
  installedAt: string
  archiveSha256: string
  archiveBytes: number
  state: 'installed' | 'corrupt' | 'failed'
  sourceUrlHost: string
  /** SHA-256 hex of canonicalLicencePayload(licenceId, licenceText). */
  licenceDigest: string
  files: SoundPackFileEntry[]
}

export interface SoundLibraryRootRecord {
  schemaVersion: 1
  rootPath: string
  updatedAt: string
  packs: Array<{ id: string; version: string; state: SoundPackState; dir: string }>
}

const PACK_ID = /^PACK-[A-Z0-9-]+$/
const SHA256 = /^[0-9a-f]{64}$/
const RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i
// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u001f\u007f]/

export function isSoundPackLicenceAllowed(id: unknown): id is SoundPackLicenceId {
  return typeof id === 'string' && (SOUND_PACK_LICENCE_ALLOWLIST as readonly string[]).includes(id)
}

/** Relative pack entry path rules (D13 / SOUND-PACKS §5.1). */
export function isSafePackPath(p: unknown): p is string {
  if (typeof p !== 'string' || p.length < 1 || p.length > 260) return false
  if (CONTROL.test(p) || p.includes(':') || p.startsWith('/') || p.startsWith('\\')) return false
  for (const seg of p.split(/[\\/]/)) {
    if (seg === '' || seg === '.' || seg === '..' || /[. ]$/.test(seg) || RESERVED.test(seg)) return false
  }
  return true
}

export function isPinned(pin: Pick<SoundPackPin, 'sha256' | 'bytes'>): boolean {
  return SHA256.test(pin.sha256) && Number.isSafeInteger(pin.bytes) && pin.bytes > 0
}

/** Canonical UTF-8 payload hashed by main for the licence digest (stable across platforms). */
export function canonicalLicencePayload(licenceId: string, licenceText: string): string {
  return `licenceId=${licenceId}\nlicenceText=${licenceText.replace(/\r\n/g, '\n')}\n`
}

function asString(v: unknown, max: number): string | null {
  if (typeof v !== 'string') return null
  const t = v.trim()
  if (t.length < 1 || t.length > max || CONTROL.test(t.replace(/[\n\r\t]/g, ' '))) return null
  return t
}

function asStringArray(v: unknown, maxItems: number, maxLen: number): string[] | null {
  if (!Array.isArray(v) || v.length > maxItems) return null
  const out: string[] = []
  for (const item of v) {
    const s = asString(item, maxLen)
    if (s === null) return null
    out.push(s)
  }
  return out
}

export type ParseCatalogueResult =
  | { ok: true; catalogue: SoundPackCatalogue }
  | { ok: false; reason: SoundPackRefusal }

/** Parses catalogue JSON (object or text). Refuses unknown shape; does not install. */
export function parseSoundPackCatalogue(raw: unknown): ParseCatalogueResult {
  let value = raw
  if (typeof raw === 'string') {
    try {
      value = JSON.parse(raw.charCodeAt(0) === 0xfeff ? raw.slice(1) : raw)
    } catch {
      return { ok: false, reason: 'not-json' }
    }
  }
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return { ok: false, reason: 'not-catalogue' }
  const o = value as Record<string, unknown>
  if (o.schemaVersion !== 1) return { ok: false, reason: 'not-catalogue' }
  if (!Array.isArray(o.packs)) return { ok: false, reason: 'not-catalogue' }
  const packs: SoundPackPin[] = []
  const seen = new Set<string>()
  for (const item of o.packs) {
    if (typeof item !== 'object' || item === null || Array.isArray(item)) return { ok: false, reason: 'not-catalogue' }
    const p = item as Record<string, unknown>
    const id = asString(p.id, 64)
    if (id === null || !PACK_ID.test(id)) return { ok: false, reason: 'not-catalogue' }
    if (seen.has(id)) return { ok: false, reason: 'not-catalogue' }
    seen.add(id)
    const displayName = asString(p.displayName, 120)
    const version = asString(p.version, 32)
    const semver = asString(p.semver, 32)
    const sha256 = typeof p.sha256 === 'string' ? p.sha256.toLowerCase() : ''
    const licenceId = asString(p.licenceId, 64)
    const licenceSummary = asString(p.licenceSummary, 200)
    const licenceText = typeof p.licenceText === 'string' ? p.licenceText : ''
    const minAppVersion = asString(p.minAppVersion, 32) ?? '0.0.0'
    const featureFlag = asString(p.featureFlag, 64) ?? 'soundPacks'
    const urls = asStringArray(p.urls ?? [], 8, 2048) ?? []
    const hostsAllowlist = asStringArray(p.hostsAllowlist ?? [], 16, 253) ?? []
    const tags = asStringArray(p.tags ?? [], 32, 64) ?? []
    if (!displayName || !version || !semver || !licenceId || !licenceSummary) return { ok: false, reason: 'not-catalogue' }
    if (!Number.isSafeInteger(p.bytes) || (p.bytes as number) < 0) return { ok: false, reason: 'not-catalogue' }
    if (typeof p.requiresAttribution !== 'boolean') return { ok: false, reason: 'not-catalogue' }
    if (!Number.isSafeInteger(p.fileCountHint) || (p.fileCountHint as number) < 0) return { ok: false, reason: 'not-catalogue' }
    packs.push({
      id,
      displayName,
      version,
      semver,
      bytes: p.bytes as number,
      sha256,
      urls,
      hostsAllowlist,
      licenceId,
      licenceSummary,
      licenceText,
      requiresAttribution: p.requiresAttribution,
      minAppVersion,
      featureFlag,
      tags,
      fileCountHint: p.fileCountHint as number
    })
  }
  return { ok: true, catalogue: { schemaVersion: 1, packs } }
}
