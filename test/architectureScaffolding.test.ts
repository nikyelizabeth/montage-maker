import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { spawnSync } from 'node:child_process'

const run = (script: string, root: string, args: string[] = []) => spawnSync(process.execPath, [script, '--root', root, ...args], { encoding: 'utf8', timeout: 30000 })
function fixture(work: (root: string, put: (file: string, value: string) => void) => void): void {
  const root = mkdtempSync(path.join(os.tmpdir(), 'mm-architecture-'))
  const put = (file: string, value: string) => { mkdirSync(path.dirname(path.join(root, file)), { recursive: true }); writeFileSync(path.join(root, file), value) }
  try { work(root, put) } finally { rmSync(root, { recursive: true, force: true }) }
}

test('boundary check finds platform/UI inversion, import forms and cycles without failing WARN', () => {
  fixture((root, put) => {
    put('src/shared/a.ts', `import { b } from './b'; export { view } from '../renderer/view'; import fs from 'node:fs'; const x = import('../main/service');`)
    put('src/shared/b.ts', `import type { A } from './a'; export const b=1`)
    put('src/main/service.ts', `const ui = require('../renderer/view'); const runtime=import(variable)`)
    put('src/renderer/view.ts', `export const view=1`)
    const result = run('scripts/check-boundaries.mjs', root, ['--json'])
    assert.equal(result.status, 0, result.stderr)
    const report = JSON.parse(result.stdout)
    assert.equal(report.mode, 'WARN')
    assert.equal(report.violations.length, 5)
    assert.equal(report.cycles.length, 1)
    assert.deepEqual(report.cycles[0], ['src/shared/a.ts', 'src/shared/b.ts'])
    assert.equal(report.unresolved.length, 0)
  })
})

test('boundary parser ignores comment/string pseudo-imports and resolves worker queries', () => {
  fixture((root, put) => {
    put('src/main/host.ts', `// import x from '../renderer/view'\nconst text="require('../renderer/view')"; import worker from './worker?nodeWorker';`)
    put('src/main/worker.ts', 'export default 1')
    const result = run('scripts/check-boundaries.mjs', root, ['--json'])
    assert.equal(result.status, 0, result.stderr)
    const report = JSON.parse(result.stdout)
    assert.deepEqual(report.violations, [])
    assert.deepEqual(report.unresolved, [])
  })
})

// ARCH-ui-layering-and-ownership: renderer layer rules + shrink-only ratchet (docs/ARCHITECTURE-UI.md).
const R = 'src/renderer/src/'
function layerFixture(put: (file: string, value: string) => void): void {
  put(R + 'ui/Button.tsx', `import { s } from '../store/s'; export const B = () => <b>{window.api.x()}</b>`)
  put(R + 'store/s.ts', `import type { V } from '../components/V'; export const s = 1`)
  put(R + 'store/bad.ts', `export const j = () => <div><span/></div>`)
  put(R + 'components/V.tsx', `import { s } from '../store/s'; export type V = 1; export const v = () => { window.api.a(); window.api.b() }`)
  put(R + 'preview/e.ts', `import { v } from '../components/V'`)
  put(R + 'App.tsx', `import { v } from './components/V'`)
  put(R + 'stray.ts', `import App from './App'`)
}
const rules = (report: { layers: { violations: { file: string; rule: string; count: number }[] } }) => report.layers.violations.map((v) => `${v.file.slice(R.length)}|${v.rule.split(' ').slice(0, 4).join(' ')}|${v.count}`)

test('UI layer rules: each wrong-direction import, IPC in ui/view, JSX in model and unclassified files are found', () => {
  fixture((root, put) => {
    layerFixture(put)
    const result = run('scripts/check-boundaries.mjs', root, ['--json'])
    const report = JSON.parse(result.stdout)
    assert.deepEqual(rules(report).sort(), [
      'components/V.tsx|view calls IPC (window.api)|2',
      'preview/e.ts|engine must not import|1',
      'store/bad.ts|model must not contain|1',
      'store/s.ts|model must not import|1',
      'stray.ts|only entry points may|1',
      'stray.ts|renderer file is outside|1',
      'ui/Button.tsx|ui (design system) must|1',
      'ui/Button.tsx|ui (design system) must|1'
    ].sort())
    // No allowlist: every hit is new, so the ratchet fails with exit 1.
    assert.equal(report.layers.failed, true)
    assert.equal(result.status, 1)
    assert.equal(report.layers.total, 9)
  })
})

test('UI layer ratchet: seeded allowlist passes, a new or grown violation fails, a fix makes it stale until shrunk; it never grows', () => {
  fixture((root, put) => {
    layerFixture(put)
    put('scripts/.keep', '')
    assert.equal(run('scripts/check-boundaries.mjs', root, ['--seed-ui-allowlist']).status, 0)
    const allowPath = path.join(root, 'scripts', 'ui-layers-allowlist.json')
    const seeded = JSON.parse(readFileSync(allowPath, 'utf8')).entries
    assert.equal(seeded.length, 8)
    assert.equal(run('scripts/check-boundaries.mjs', root).status, 0)
    // Seeding never overwrites an existing allowlist.
    put(R + 'components/W.tsx', `export const w = () => window.api.c()`)
    assert.equal(run('scripts/check-boundaries.mjs', root, ['--seed-ui-allowlist']).status, 1)
    assert.deepEqual(JSON.parse(readFileSync(allowPath, 'utf8')).entries, seeded)
    // Update cannot add the new violation either.
    assert.equal(run('scripts/check-boundaries.mjs', root, ['--update-ui-allowlist']).status, 1)
    assert.equal(JSON.parse(readFileSync(allowPath, 'utf8')).entries.length, 8)
    rmSync(path.join(root, R, 'components/W.tsx'))
    // Grown count fails.
    put(R + 'components/V.tsx', `import { s } from '../store/s'; export type V = 1; export const v = () => { window.api.a(); window.api.b(); window.api.c() }`)
    const grown = JSON.parse(run('scripts/check-boundaries.mjs', root, ['--json']).stdout)
    assert.equal(grown.layers.ratchet.grown.length, 1)
    // A fix makes the allowlist stale (fail) until it is shrunk; shrinking drops fixed entries.
    put(R + 'components/V.tsx', `export type V = 1; export const v = () => { window.api.a() }`)
    const stale = run('scripts/check-boundaries.mjs', root)
    assert.equal(stale.status, 1)
    assert.match(stale.stdout, /allowlist is stale .*components\/V\.tsx/)
    put(R + 'store/bad.ts', `export const j = 1`)
    assert.equal(run('scripts/check-boundaries.mjs', root, ['--update-ui-allowlist']).status, 0)
    const shrunk = JSON.parse(readFileSync(allowPath, 'utf8')).entries as { file: string; rule: string; count: number }[]
    assert.equal(shrunk.length, 7)
    assert.equal(shrunk.find((e) => e.file.endsWith('components/V.tsx'))?.count, 1)
    assert.ok(!shrunk.some((e) => e.file.endsWith('store/bad.ts')))
    assert.equal(run('scripts/check-boundaries.mjs', root).status, 0)
  })
})

test('repository UI layer allowlist is current (ratchet passes on the real tree)', () => {
  const result = spawnSync(process.execPath, ['scripts/check-boundaries.mjs', '--json'], { encoding: 'utf8', timeout: 60000, maxBuffer: 64 * 1024 * 1024 })
  const report = JSON.parse(result.stdout)
  assert.deepEqual(report.layers.ratchet, { added: [], grown: [], stale: [] })
  assert.equal(result.status, 0)
})

test('map check detects source edits, normalizes CRLF and never silently refreshes', () => {
  fixture((root, put) => {
    put('src/shared/example.ts', 'export const n=1\n')
    mkdirSync(path.join(root, 'docs'))
    assert.equal(run('scripts/docs-map.mjs', root).status, 0)
    assert.equal(run('scripts/docs-map.mjs', root, ['--check']).status, 0)
    put('src/shared/example.ts', 'export const n=1\r\n')
    assert.equal(run('scripts/docs-map.mjs', root, ['--check']).status, 0)
    put('src/shared/example.ts', 'export const n=2\n')
    const stale = run('scripts/docs-map.mjs', root, ['--check'])
    assert.equal(stale.status, 1)
    assert.match(stale.stderr, /stale/)
    assert.equal(run('scripts/docs-map.mjs', root, ['--check']).status, 1)
  })
})
