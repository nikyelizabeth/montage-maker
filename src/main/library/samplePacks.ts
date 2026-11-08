/**
 * Sample pack manifest reader (DAW-D13c2). Pure: takes the text of a pack's `pack.json`, does no I/O.
 * Only the manifest is ever read; packs are never extracted or read in full. See planning/reports/DAW-D13c2-design.md.
 */
export const PACK_CAPS = {
  manifestBytes: 262_144,
  files: 20_000,
  pathChars: 260,
  nameChars: 120,
  licenceChars: 2000
} as const

export interface PackIndex {
  name: string
  fileCount: number
  totalBytes: number
  /** null = the manifest states none; the UI shows "Licence not stated". Never guessed. */
  licence: string | null
}

export type PackIndexResult = { ok: true; index: PackIndex } | { ok: false; reason: PackRefusal }

/** Fixed reason codes: no path, no raw error text. */
export type PackRefusal = 'too-large' | 'not-json' | 'not-manifest' | 'bad-name' | 'bad-licence' | 'too-many-files' | 'bad-file' | 'bad-path' | 'duplicate-path' | 'too-big-total'

export const PACK_REFUSAL_TEXT: Record<PackRefusal, string> = {
  'too-large': 'The pack manifest is too large.',
  'not-json': 'The pack manifest is not valid JSON.',
  'not-manifest': 'The pack manifest does not have the expected fields.',
  'bad-name': 'The pack name is missing or invalid.',
  'bad-licence': 'The pack licence text is invalid.',
  'too-many-files': 'The pack lists too many files.',
  'bad-file': 'A file entry in the pack manifest is invalid.',
  'bad-path': 'A file path in the pack manifest is not allowed.',
  'duplicate-path': 'The pack manifest lists the same path twice.',
  'too-big-total': 'The pack total size is out of range.'
}

const RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i
// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u001f\u007f]/

function safeText(v: unknown, max: number): string | null {
  if (typeof v !== 'string') return null
  const t = v.trim()
  if (t.length < 1 || t.length > max || CONTROL.test(t.replace(/[\n\r\t]/g, ' '))) return null
  return t
}

function safePath(p: unknown): boolean {
  if (typeof p !== 'string' || p.length < 1 || p.length > PACK_CAPS.pathChars) return false
  if (CONTROL.test(p) || p.includes(':') || p.startsWith('/') || p.startsWith('\\')) return false
  for (const seg of p.split(/[\\/]/)) {
    if (seg === '' || seg === '.' || seg === '..' || /[. ]$/.test(seg) || RESERVED.test(seg)) return false
  }
  return true
}

/** Parses manifest text. Refuses (never partially accepts) malformed or over-cap input. `byteLength` is the file size if known. */
export function parsePackManifest(text: string, byteLength?: number): PackIndexResult {
  const bad = (reason: PackRefusal): PackIndexResult => ({ ok: false, reason })
  if ((byteLength ?? text.length) > PACK_CAPS.manifestBytes) return bad('too-large')
  let raw: unknown
  try {
    raw = JSON.parse(text.charCodeAt(0) === 0xfeff ? text.slice(1) : text)
  } catch {
    return bad('not-json')
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return bad('not-manifest')
  const o = raw as Record<string, unknown>
  const name = safeText(o.name, PACK_CAPS.nameChars)
  if (name === null) return bad('bad-name')
  let licence: string | null = null
  if (o.licence !== undefined && o.licence !== null && !(typeof o.licence === 'string' && o.licence.trim() === '')) {
    licence = safeText(o.licence, PACK_CAPS.licenceChars)
    if (licence === null) return bad('bad-licence')
  }
  if (!Array.isArray(o.files)) return bad('not-manifest')
  if (o.files.length > PACK_CAPS.files) return bad('too-many-files')
  const seen = new Set<string>()
  let total = 0
  for (const f of o.files as unknown[]) {
    if (typeof f !== 'object' || f === null || Array.isArray(f)) return bad('bad-file')
    const e = f as Record<string, unknown>
    if (!Number.isSafeInteger(e.size) || (e.size as number) < 0) return bad('bad-file')
    if (!safePath(e.path)) return bad('bad-path')
    const key = (e.path as string).replace(/\\/g, '/').toLowerCase()
    if (seen.has(key)) return bad('duplicate-path')
    seen.add(key)
    total += e.size as number
    if (total > Number.MAX_SAFE_INTEGER) return bad('too-big-total')
  }
  return { ok: true, index: { name, fileCount: o.files.length, totalBytes: total, licence } }
}
