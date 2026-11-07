// Runs only the test files affected by changes: committed changes since --base (default HEAD~1) plus uncommitted
// and untracked work. Conservative by design: a change to test helpers, config, scripts, native code or any
// changed source file that no test reaches runs the full top-level suite (same files as `npm test`).
// Usage: npm run test:changed [-- --base=<ref>] [-- --all]
import { spawnSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

const root = process.cwd()
const args = process.argv.slice(2)
const baseArg = args.find((a) => a.startsWith('--base='))
const base = baseArg ? baseArg.slice('--base='.length) : 'HEAD~1'
const SCAN_EXT = ['.ts', '.tsx', '.mjs', '.js', '.cjs']
const TEST_RUN_ARGS = ['--import', './test/ts-hooks.mjs', '--test', '--test-timeout=60000', '--test-concurrency=8']

const git = (gitArgs) => {
  const r = spawnSync('git', gitArgs, { encoding: 'utf8', windowsHide: true })
  return r.status === 0 ? r.stdout.split(/\r?\n/).filter(Boolean).map((f) => f.replace(/\\/g, '/')) : null
}
const walk = (dir) => {
  const out = []
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = `${dir}/${e.name}`
    if (e.isDirectory()) out.push(...walk(p))
    else out.push(p)
  }
  return out
}
const topLevelTests = () =>
  readdirSync(path.join(root, 'test'))
    .filter((n) => n.endsWith('.test.ts'))
    .map((n) => `test/${n}`)

const runAllTests = (why) => {
  console.log(`test:changed: ${why}; running the full top-level suite.`)
  return topLevelTests()
}

const finish = (files) => {
  if (files.length === 0) {
    console.log('test:changed: no test is affected by the changes; nothing to run.')
    process.exit(0)
  }
  console.log(`test:changed: ${files.length} test file(s):\n  ${files.join('\n  ')}`)
  if (args.includes('--dry-run')) process.exit(0)
  const r = spawnSync(process.execPath, [...TEST_RUN_ARGS, ...files], { stdio: 'inherit', windowsHide: true, cwd: root })
  process.exit(r.status ?? 1)
}

// 1. Changed files.
const committed = git(['diff', '--name-only', base])
const untracked = git(['ls-files', '--others', '--exclude-standard'])
if (committed === null || untracked === null) finish(runAllTests(`cannot diff against ${base}`))
const changed = [...new Set([...committed, ...untracked])]
if (args.includes('--all') || changed.length === 0) finish(runAllTests(args.includes('--all') ? '--all given' : 'no changes detected'))

// 2. Classify. Docs, planning and markdown cannot change test results.
const selected = new Set()
const sources = []
let runAll = null
for (const f of changed) {
  if (f.startsWith('docs/') || f.startsWith('planning/') || f.startsWith('.claude/') || f.endsWith('.md')) continue
  if (/^test\/.+\.test\.ts$/.test(f)) selected.add(f)
  else if (f.startsWith('test/')) runAll = `test helper ${f} changed`
  else if (f.startsWith('src/')) sources.push(f)
  else runAll = `non-source file ${f} changed`
}
if (runAll) finish(runAllTests(runAll))

// 3. Import graph over src/ and test/ (relative imports only; package imports need no mapping).
const files = [...walk('src'), ...walk('test')]
const fileSet = new Set(files)
const resolve = (fromFile, spec) => {
  if (!spec.startsWith('.')) return null
  const target = path.posix.normalize(path.posix.join(path.posix.dirname(fromFile), spec))
  const stripped = target.replace(/\.(m|c)?js$/, '')
  const candidates = [target, stripped, ...SCAN_EXT.flatMap((e) => [stripped + e, `${stripped}/index${e}`])]
  return candidates.find((c) => fileSet.has(c)) ?? null
}
const reverse = new Map()
const specRe = /\b(?:from|import|require)\s*\(?\s*['"]([^'"\n]+)['"]/g
for (const f of files) {
  if (!SCAN_EXT.some((e) => f.endsWith(e))) continue
  const text = readFileSync(path.join(root, f), 'utf8')
  for (const m of text.matchAll(specRe)) {
    const target = resolve(f, m[1])
    if (!target) continue
    if (!reverse.has(target)) reverse.set(target, [])
    reverse.get(target).push(f)
  }
}

// 4. Walk importers of each changed source; a changed source that reaches no test forces the full suite.
const reached = new Set()
for (const src of sources) {
  const seen = new Set([src])
  const queue = [src]
  while (queue.length) {
    const cur = queue.shift()
    for (const importer of reverse.get(cur) ?? []) {
      if (seen.has(importer)) continue
      seen.add(importer)
      queue.push(importer)
    }
  }
  // Only top-level tests are reached through imports: test/native/* run via test:native, not npm test.
  const tests = [...seen].filter((f) => /^test\/[^/]+\.test\.ts$/.test(f))
  if (tests.length === 0) finish(runAllTests(`changed source ${src} is not reached by any test`))
  for (const f of seen) reached.add(f)
  tests.forEach((t) => selected.add(t))
}

// 5. Tests that read source files by path (fs reads, not imports): match on basename of any reached file.
const names = [...reached].map((f) => path.posix.basename(f)).filter((n) => n.length >= 6 && !/^index\./.test(n))
for (const t of topLevelTests()) {
  if (selected.has(t)) continue
  const text = readFileSync(path.join(root, t), 'utf8')
  if (names.some((n) => text.includes(n))) selected.add(t)
}

finish([...selected].filter((f) => fileSet.has(f)).sort())
