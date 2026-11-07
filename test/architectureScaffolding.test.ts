import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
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
