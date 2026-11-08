// Design-standard check: raw colours and raw font sizes in renderer code must not grow beyond the recorded allowlist.
// Usage: npm run design:check            (fails when a file has more raw literals than scripts/design-check-allowlist.json allows)
//        npm run design:check -- --update (rewrites the allowlist from the current code; only do this when lowering counts
//                                          or when a new exception is justified, e.g. a canvas painter)
// Rules (counted per line): raw colour = #hex, rgb(), rgba(), hsl(), hsla(); raw font size = font-size: <n>px / fontSize: <n>.
// Use tokens (var(--...)) from src/renderer/src/ui/tokens.css instead. A line containing "design-check-allow" is ignored.
// tokens.css is generated from src/shared/designTokens.ts and is the one place raw values live.
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = 'src/renderer/src'
const ALLOWLIST = 'scripts/design-check-allowlist.json'
const EXTS = new Set(['.css', '.ts', '.tsx'])
const SKIP_FILES = new Set(['src/renderer/src/ui/tokens.css'])
const RULES = {
  colour: /#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?)\(/,
  fontSize: /font-size:\s*\d+(?:\.\d+)?px|fontSize:\s*\d+/
}

/** Counts lines that break each rule in a source text: { colour, fontSize }. */
export function countViolations(text) {
  const out = { colour: 0, fontSize: 0 }
  for (const line of String(text).split(/\r?\n/)) {
    if (line.includes('design-check-allow')) continue
    for (const k of Object.keys(RULES)) if (RULES[k].test(line)) out[k]++
  }
  return out
}

/** Compares current counts with the allowlist: returns [{ file, rule, count, allowed }] for every excess. */
export function findExcess(current, allowlist) {
  const bad = []
  for (const [file, counts] of Object.entries(current)) {
    for (const rule of Object.keys(RULES)) {
      const allowed = allowlist[file]?.[rule] ?? 0
      if (counts[rule] > allowed) bad.push({ file, rule, count: counts[rule], allowed })
    }
  }
  return bad
}

function* walk(p) {
  const st = statSync(p)
  if (st.isDirectory()) for (const n of readdirSync(p)) yield* walk(path.join(p, n))
  else if (st.isFile() && EXTS.has(path.extname(p))) yield p
}

/** Scans the renderer; returns { 'src/renderer/src/x.css': { colour, fontSize } } for files with any violation. */
export function scanRenderer(root = ROOT) {
  const res = {}
  for (const f of walk(root)) {
    const key = f.split(path.sep).join('/')
    if (SKIP_FILES.has(key)) continue
    const c = countViolations(readFileSync(f, 'utf8'))
    if (c.colour || c.fontSize) res[key] = c
  }
  return res
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  const current = scanRenderer()
  if (process.argv.includes('--update')) {
    const sorted = Object.fromEntries(Object.entries(current).sort(([a], [b]) => a.localeCompare(b)))
    writeFileSync(ALLOWLIST, JSON.stringify(sorted, null, 2) + '\n')
    console.log(`design:check: allowlist rewritten (${Object.keys(sorted).length} files)`)
  } else {
    const allowlist = existsSync(ALLOWLIST) ? JSON.parse(readFileSync(ALLOWLIST, 'utf8')) : {}
    const bad = findExcess(current, allowlist)
    if (bad.length) {
      for (const b of bad) console.error(`design:check: ${b.file} has ${b.count} raw ${b.rule} line(s), allowed ${b.allowed}. Use a token (var(--...)).`)
      console.error('design:check: FAILED')
      process.exit(1)
    }
    const total = Object.values(current).reduce((n, c) => n + c.colour + c.fontSize, 0)
    console.log(`design:check: OK (${total} allowlisted raw literal lines in ${Object.keys(current).length} files, none above the allowlist)`)
  }
}
