// npm run sbom - EN-10: CycloneDX 1.5 SBOM from package-lock.json (no extra dependency) plus a licence policy check.
// Usage: npm run sbom -- [--out docs/sbom/sbom.cdx.json] [--check]
// --check exits 1 when a production package has a copyleft (GPL/AGPL) or unknown licence not listed in the allowlist below.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

// Reviewed exceptions: package -> reason. Anything else GPL/AGPL/unknown in production fails the check.
export const LICENCE_ALLOWLIST = {
  'ffmpeg-static': 'npm wrapper is GPL-3.0 metadata; binary is an external process, see docs/CODEC-LICENSING.md',
  'ffprobe-static': 'external process binary, see docs/CODEC-LICENSING.md'
}

// Reviewed licences for packages whose lock entry has no `license` field (checked in node_modules, 2026-11-06).
export const LICENCE_OVERRIDES = {
  'parse-cache-control': 'BSD (legacy "licenses" array in its package.json; LICENSE file present)'
}

const COPYLEFT = /\b(A?GPL)\b|^(A?GPL)-/i

export function nameOf(path) {
  const i = path.lastIndexOf('node_modules/')
  return i < 0 ? path : path.slice(i + 'node_modules/'.length)
}

export function licenceOf(entry) {
  const l = entry.license
  if (!l) return 'UNKNOWN'
  return typeof l === 'string' ? l : String(l.type ?? l)
}

/** Classify production components. Returns { components, problems }. */
export function buildComponents(lock) {
  const components = []
  const problems = []
  for (const [path, e] of Object.entries(lock.packages ?? {})) {
    if (!path) continue
    const name = nameOf(path)
    let licence = licenceOf(e)
    if (licence === 'UNKNOWN' && LICENCE_OVERRIDES[name]) licence = 'BSD'
    const dev = Boolean(e.dev)
    const c = { name, version: e.version ?? 'unknown', licence, dev, integrity: e.integrity ?? null, resolved: e.resolved ?? null, optional: Boolean(e.optional) }
    components.push(c)
    if (dev) continue
    if (licence === 'UNKNOWN' || COPYLEFT.test(licence)) {
      if (!LICENCE_ALLOWLIST[name]) problems.push(`${name}@${c.version}: ${licence}`)
    }
  }
  components.sort((a, b) => a.name.localeCompare(b.name) || a.version.localeCompare(b.version))
  return { components, problems }
}

function hashes(integrity) {
  const m = /^(sha\d+)-(.+)$/.exec(integrity ?? '')
  if (!m) return undefined
  const alg = { sha512: 'SHA-512', sha384: 'SHA-384', sha256: 'SHA-256', sha1: 'SHA-1' }[m[1]]
  return alg ? [{ alg, content: Buffer.from(m[2], 'base64').toString('hex') }] : undefined
}

export function toCycloneDx(components, extra = []) {
  const toC = (c) => ({
    type: 'library',
    name: c.name,
    version: c.version,
    scope: c.dev ? 'excluded' : c.optional ? 'optional' : 'required',
    purl: `pkg:npm/${c.name.replace(/^@/, '%40')}@${c.version}`,
    licenses: c.licence === 'UNKNOWN' ? [] : [{ expression: c.licence }],
    ...(hashes(c.integrity) ? { hashes: hashes(c.integrity) } : {})
  })
  return {
    bomFormat: 'CycloneDX',
    specVersion: '1.5',
    version: 1,
    metadata: { component: { type: 'application', name: 'montage-mirage' } },
    components: [...components.map(toC), ...extra]
  }
}

/** Non-npm components that ship in or build the product (see docs/DEPENDENCIES.md). */
export function nativeComponents() {
  const out = []
  const juce = join(root, 'native/third_party/JUCE/CMakeLists.txt')
  if (existsSync(juce)) {
    const m = /project\(JUCE VERSION ([\d.]+)/.exec(readFileSync(juce, 'utf8'))
    out.push({ type: 'library', name: 'JUCE', version: m?.[1] ?? 'unknown', scope: 'required', description: 'vendored in native/third_party/JUCE (VENDORED.txt, JUCE.spdx.json); licence per owner agreement, see DECISION-2026-11-06-licensing-split.md' })
  }
  return out
}

function main() {
  const args = process.argv.slice(2)
  const lock = JSON.parse(readFileSync(join(root, 'package-lock.json'), 'utf8'))
  const { components, problems } = buildComponents(lock)
  const outIdx = args.indexOf('--out')
  const out = outIdx >= 0 ? args[outIdx + 1] : null
  if (out) {
    const target = join(root, out)
    mkdirSync(dirname(target), { recursive: true })
    writeFileSync(target, JSON.stringify(toCycloneDx(components, nativeComponents()), null, 2) + '\n')
    console.log(`SBOM written: ${out} (${components.length} npm components)`)
  }
  const prod = components.filter((c) => !c.dev)
  console.log(`npm components: ${components.length} (production ${prod.length})`)
  if (problems.length) {
    console.log('Licence problems (production, copyleft/unknown, not allowlisted):')
    for (const p of problems) console.log('  ' + p)
    if (args.includes('--check')) process.exit(1)
  } else console.log('OK: no unreviewed copyleft/unknown production licences')
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main()
