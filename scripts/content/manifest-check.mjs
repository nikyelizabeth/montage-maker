// npm run content:manifest-check — DAW-GAP-SL1 factory/starter content licence gate.
// Usage:
//   npm run content:manifest-check -- [--root <dir>] [--manifest <file>] [--allowlist <file>] [--require-approved]
//     [--require-credits-capability] [--credits-capability true|false] [--attribution-spec <file>]
// Default --root: content/factory (absent/empty = OK).
// Exit 1 on unknown licence, hash mismatch, orphan file, missing path, schema gaps,
// (with --require-approved) non-approved entries, or (with --require-credits-capability)
// attribution-required licences when creditsCapability is not true (FIL-ATTRIB-1).
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const rootDir = join(dirname(fileURLToPath(import.meta.url)), '../..')
const DEFAULT_ROOT = join(rootDir, 'content', 'factory')
const DEFAULT_ALLOWLIST = join(rootDir, 'docs', 'content', 'licence-allowlist.json')
const DEFAULT_ATTRIBUTION_SPEC = join(rootDir, 'docs', 'spec', 'ATTRIBUTION.md')
const REQUIRED_FIELDS = [
  'path',
  'sha256',
  'originalFilename',
  'source',
  'originalUrl',
  'publisher',
  'creator',
  'library',
  'libraryVersion',
  'licenceId',
  'licenceName',
  'licenceUrl',
  'licenceText',
  'attribution',
  'notices',
  'modifications',
  'destination',
  'approvalStatus',
  'recordedAt'
]
const SKIP_NAMES = new Set([
  'manifest.json',
  'notice',
  'notice.txt',
  'license',
  'license.txt',
  'licence',
  'licence.txt'
])

export function parseArgs(argv) {
  const args = {
    root: DEFAULT_ROOT,
    manifest: null,
    allowlist: DEFAULT_ALLOWLIST,
    requireApproved: false,
    requireCreditsCapability: false,
    creditsCapability: null,
    attributionSpec: DEFAULT_ATTRIBUTION_SPEC
  }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--root') args.root = argv[++i]
    else if (a === '--manifest') args.manifest = argv[++i]
    else if (a === '--allowlist') args.allowlist = argv[++i]
    else if (a === '--require-approved') args.requireApproved = true
    else if (a === '--require-credits-capability') args.requireCreditsCapability = true
    else if (a === '--credits-capability') {
      const v = String(argv[++i] ?? '').toLowerCase()
      args.creditsCapability = v === 'true' || v === '1' || v === 'yes'
    } else if (a === '--attribution-spec') args.attributionSpec = argv[++i]
  }
  return args
}

/** Read `creditsCapability: true|false` from docs/spec/ATTRIBUTION.md (FIL-ATTRIB-1). */
export function loadCreditsCapability(specPath = DEFAULT_ATTRIBUTION_SPEC) {
  if (!existsSync(specPath)) return false
  const text = readFileSync(specPath, 'utf8')
  const m = text.match(/^\s*creditsCapability:\s*(true|false)\s*$/im)
  return Boolean(m && m[1].toLowerCase() === 'true')
}

/** Map SL1 modifications tokens to a single credits label. */
export function formatModificationsLabel(modifications) {
  if (!Array.isArray(modifications) || modifications.length === 0) return 'Unmodified'
  const parts = modifications.map((raw) => {
    const t = String(raw).trim()
    const lower = t.toLowerCase()
    if (lower === 'none') return 'Unmodified'
    if (lower === 'trim') return 'Trimmed'
    if (lower === 'resample') return 'Resampled'
    if (lower === 'loop') return 'Looped'
    if (lower === 'convert' || lower.includes('flac')) {
      return lower.includes('flac') ? (lower.startsWith('convert') ? 'Converted to FLAC' : t) : 'Converted'
    }
    if (lower.startsWith('convert')) return t.replace(/^convert\s*/i, 'Converted ').replace(/^Converted\s*$/i, 'Converted')
    return t
  })
  const filtered = parts.filter((p, i) => !(p === 'Unmodified' && parts.length > 1 && i === 0))
  const uniq = [...new Set(filtered.length ? filtered : parts)]
  if (uniq.length === 1 && uniq[0] === 'Unmodified') return 'Unmodified'
  return uniq.filter((p) => p !== 'Unmodified').join(' · ') || 'Unmodified'
}

/** Build one credits-list row from a manifest file entry (FIL-ATTRIB-1 mapping). */
export function buildCreditsRow(entry) {
  const author =
    entry.publisher && entry.publisher !== entry.creator
      ? `${entry.creator} — ${entry.publisher}`
      : String(entry.creator ?? '')
  const title = `${entry.library ?? ''} — ${entry.originalFilename ?? ''}`.replace(/^\s*—\s*/, '').trim()
  return {
    author,
    title,
    licenceName: entry.licenceName ?? '',
    licenceUrl: entry.licenceUrl ?? '',
    licenceId: entry.licenceId ?? '',
    attribution: entry.attribution ?? '',
    modifications: Array.isArray(entry.modifications) ? entry.modifications : [],
    modificationsLabel: formatModificationsLabel(entry.modifications),
    originalUrl: entry.originalUrl ?? ''
  }
}

export function loadAllowlist(path) {
  const raw = JSON.parse(readFileSync(path, 'utf8'))
  const ids = new Set((raw.allow ?? []).map((e) => e.licenceId))
  const attributionRequired = new Map((raw.allow ?? []).map((e) => [e.licenceId, Boolean(e.attributionRequired)]))
  return { ids, attributionRequired, raw }
}

function isSkippedFile(name) {
  const lower = name.toLowerCase()
  if (SKIP_NAMES.has(lower)) return true
  if (lower.endsWith('.license.txt') || lower.endsWith('.licence.txt')) return true
  return false
}

/** Walk media files under root; returns POSIX-relative paths. */
export function listMediaFiles(root) {
  if (!existsSync(root)) return []
  const out = []
  const walk = (dir) => {
    for (const ent of readdirSync(dir, { withFileTypes: true })) {
      const abs = join(dir, ent.name)
      if (ent.isDirectory()) {
        walk(abs)
        continue
      }
      if (!ent.isFile()) continue
      if (isSkippedFile(ent.name)) continue
      const rel = relative(root, abs).split(sep).join('/')
      if (rel.split('/').some((p) => p === '..')) continue
      out.push(rel)
    }
  }
  walk(root)
  out.sort()
  return out
}

export function sha256File(abs) {
  const h = createHash('sha256')
  h.update(readFileSync(abs))
  return h.digest('hex')
}

function problem(code, message) {
  return { code, message }
}

/** Validate one entry shape (required fields + types). */
export function validateEntryShape(entry, index) {
  const problems = []
  if (!entry || typeof entry !== 'object') {
    problems.push(problem('schema', `files[${index}] is not an object`))
    return problems
  }
  for (const key of REQUIRED_FIELDS) {
    if (!(key in entry)) problems.push(problem('schema', `files[${index}] missing ${key}`))
  }
  if (typeof entry.path === 'string') {
    if (!entry.path || entry.path.includes('\\') || entry.path.includes('..') || entry.path.startsWith('/')) {
      problems.push(problem('schema', `files[${index}].path must be a relative POSIX path without ..`))
    }
  }
  if (typeof entry.sha256 === 'string' && !/^[a-f0-9]{64}$/.test(entry.sha256)) {
    problems.push(problem('schema', `files[${index}].sha256 must be 64 lowercase hex`))
  }
  if (entry.approvalStatus && !['approved', 'pending', 'rejected'].includes(entry.approvalStatus)) {
    problems.push(problem('schema', `files[${index}].approvalStatus invalid`))
  }
  if (entry.notices !== undefined && !Array.isArray(entry.notices)) {
    problems.push(problem('schema', `files[${index}].notices must be an array`))
  }
  if (entry.modifications !== undefined && (!Array.isArray(entry.modifications) || entry.modifications.length < 1)) {
    problems.push(problem('schema', `files[${index}].modifications must be a non-empty array`))
  }
  for (const key of REQUIRED_FIELDS) {
    if (key === 'notices' || key === 'modifications' || key === 'attribution' || key === 'destination') continue
    if (typeof entry[key] === 'string' && entry[key].trim() === '') {
      problems.push(problem('provenance', `files[${index}].${key} is empty`))
    }
  }
  return problems
}

/**
 * Check a content root against its manifest + allowlist.
 * @returns {{ ok: boolean, problems: {code:string,message:string}[], mediaCount: number, entryCount: number }}
 */
export function checkContentManifest({
  root,
  manifestPath = null,
  allowlistPath = DEFAULT_ALLOWLIST,
  requireApproved = false,
  requireCreditsCapability = false,
  creditsCapability = null,
  attributionSpecPath = DEFAULT_ATTRIBUTION_SPEC
}) {
  const problems = []
  const allow = loadAllowlist(allowlistPath)
  const media = listMediaFiles(root)
  const manPath = manifestPath ?? join(root, 'manifest.json')
  const capabilityOn =
    typeof creditsCapability === 'boolean' ? creditsCapability : loadCreditsCapability(attributionSpecPath)

  if (media.length === 0 && !existsSync(manPath)) {
    return { ok: true, problems: [], mediaCount: 0, entryCount: 0, creditsCapability: capabilityOn }
  }

  if (!existsSync(manPath)) {
    problems.push(problem('manifest-missing', `manifest not found: ${manPath}`))
    return { ok: false, problems, mediaCount: media.length, entryCount: 0, creditsCapability: capabilityOn }
  }

  let manifest
  try {
    manifest = JSON.parse(readFileSync(manPath, 'utf8'))
  } catch (e) {
    problems.push(problem('manifest-parse', String(e?.message ?? e)))
    return { ok: false, problems, mediaCount: media.length, entryCount: 0, creditsCapability: capabilityOn }
  }

  if (manifest.schemaVersion !== 1) {
    problems.push(problem('schema', `schemaVersion must be 1 (got ${manifest.schemaVersion})`))
  }
  if (!Array.isArray(manifest.files)) {
    problems.push(problem('schema', 'files must be an array'))
    return { ok: false, problems, mediaCount: media.length, entryCount: 0, creditsCapability: capabilityOn }
  }

  let needsCredits = false
  const seen = new Set()
  for (let i = 0; i < manifest.files.length; i++) {
    const entry = manifest.files[i]
    problems.push(...validateEntryShape(entry, i))
    if (!entry || typeof entry !== 'object') continue
    const p = entry.path
    if (typeof p === 'string') {
      if (seen.has(p)) problems.push(problem('duplicate', `duplicate path ${p}`))
      seen.add(p)
    }
    if (typeof entry.licenceId === 'string' && !allow.ids.has(entry.licenceId)) {
      problems.push(problem('unknown-licence', `${p ?? `files[${i}]`}: licenceId ${entry.licenceId} not on allowlist`))
    }
    if (
      typeof entry.licenceId === 'string' &&
      allow.attributionRequired.get(entry.licenceId) &&
      typeof entry.attribution === 'string' &&
      entry.attribution.trim() === ''
    ) {
      problems.push(problem('attribution', `${p ?? `files[${i}]`}: attribution required for ${entry.licenceId}`))
    }
    if (typeof entry.licenceId === 'string' && allow.attributionRequired.get(entry.licenceId)) {
      needsCredits = true
    }
    if (requireApproved && entry.approvalStatus && entry.approvalStatus !== 'approved') {
      problems.push(problem('not-approved', `${p ?? `files[${i}]`}: approvalStatus is ${entry.approvalStatus}`))
    }
    if (typeof p === 'string') {
      const abs = join(root, ...p.split('/'))
      if (!existsSync(abs) || !statSync(abs).isFile()) {
        problems.push(problem('missing-file', `listed path missing: ${p}`))
      } else {
        const hash = sha256File(abs)
        if (typeof entry.sha256 === 'string' && entry.sha256 !== hash) {
          problems.push(problem('hash-mismatch', `${p}: expected ${entry.sha256}, got ${hash}`))
        }
      }
    }
  }

  if (requireCreditsCapability && needsCredits && !capabilityOn) {
    problems.push(
      problem(
        'credits-capability',
        'attribution-required content present but creditsCapability is not true (FIL-ATTRIB-1)'
      )
    )
  }

  for (const rel of media) {
    if (!seen.has(rel)) problems.push(problem('orphan', `file not in manifest: ${rel}`))
  }

  return {
    ok: problems.length === 0,
    problems,
    mediaCount: media.length,
    entryCount: manifest.files.length,
    creditsCapability: capabilityOn
  }
}

function main() {
  const args = parseArgs(process.argv.slice(2))
  const result = checkContentManifest({
    root: args.root,
    manifestPath: args.manifest,
    allowlistPath: args.allowlist,
    requireApproved: args.requireApproved,
    requireCreditsCapability: args.requireCreditsCapability,
    creditsCapability: args.creditsCapability,
    attributionSpecPath: args.attributionSpec
  })
  console.log(
    `content:manifest-check root=${args.root} media=${result.mediaCount} entries=${result.entryCount} requireApproved=${args.requireApproved} requireCreditsCapability=${args.requireCreditsCapability} creditsCapability=${result.creditsCapability}`
  )
  if (result.ok) {
    console.log('OK: content licence manifest')
    process.exit(0)
  }
  console.log('FAIL: content licence manifest')
  for (const p of result.problems) console.log(`  [${p.code}] ${p.message}`)
  process.exit(1)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main()
