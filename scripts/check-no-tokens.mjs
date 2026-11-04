// Build-time check (requirements 2026-11-03 §8): fails if a GitHub access token appears anywhere in the packaged app.
// Usage: node scripts/check-no-tokens.mjs <folder-or-file> [more ...]   (default: out and the unpacked app in dist / dist-dev)
// It looks for the real token formats (ghp_, gho_, ghu_, ghs_, ghr_, github_pat_) and for a `token:` line in an update
// config (app-update.yml). Mentions of the variable name GH_TOKEN (electron-updater reads it from the environment) are not tokens.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const TOKEN_PATTERNS = [
  { name: 'GitHub personal/OAuth/app token', re: /\bgh[pousr]_[A-Za-z0-9]{36,255}\b/ },
  { name: 'GitHub fine-grained token', re: /\bgithub_pat_[A-Za-z0-9_]{22,255}\b/ }
]
const CONFIG_TOKEN = /^\s*token\s*:\s*\S+/m

/** Findings in one file's bytes: [{ name }] (never the token itself, so a log cannot leak it). */
export function findTokens(buf, fileName = '') {
  const text = Buffer.isBuffer(buf) ? buf.toString('latin1') : String(buf)
  const out = TOKEN_PATTERNS.filter((p) => p.re.test(text)).map((p) => ({ name: p.name }))
  if (/app-update\.yml$|dev-app-update\.yml$|latest\.yml$|preview\.yml$/.test(fileName) && CONFIG_TOKEN.test(text)) out.push({ name: 'token in update config' })
  return out
}

const MAX_BYTES = 512 * 1024 * 1024

function* walk(p) {
  const st = statSync(p)
  if (st.isDirectory()) {
    for (const n of readdirSync(p)) yield* walk(path.join(p, n))
  } else if (st.isFile() && st.size <= MAX_BYTES) yield p
}

/** Scans paths; returns [{ file, name }]. app.asar is stored uncompressed, so scanning its bytes covers what is inside. */
export function scanPaths(paths) {
  const hits = []
  for (const root of paths) {
    if (!existsSync(root)) continue
    for (const f of walk(root)) for (const h of findTokens(readFileSync(f), f)) hits.push({ file: f, name: h.name })
  }
  return hits
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  const args = process.argv.slice(2)
  const targets = args.length ? args : ['out', 'dist/win-unpacked', 'dist-dev/win-unpacked']
  const existing = targets.filter((t) => existsSync(t))
  if (!existing.length) {
    console.error(`check-no-tokens: nothing to scan (${targets.join(', ')}). Build first.`)
    process.exit(2)
  }
  const hits = scanPaths(existing)
  if (hits.length) {
    for (const h of hits) console.error(`check-no-tokens: ${h.name} found in ${h.file}`)
    console.error('check-no-tokens: FAILED. A token must never be packaged. Remove it and rotate it.')
    process.exit(1)
  }
  console.log(`check-no-tokens: OK (scanned ${existing.join(', ')})`)
}
