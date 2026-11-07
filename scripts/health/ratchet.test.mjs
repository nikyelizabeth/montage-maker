import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'

const check = fileURLToPath(new URL('./check.mjs', import.meta.url))
const complex = (n) => `export function branches(x: number) { ${'if (x) x--; '.repeat(n)} return x }`

function fixture(run) {
  const root = mkdtempSync(path.join(tmpdir(), 'mm-health-'))
  const put = (name, text) => {
    const target = path.join(root, name)
    mkdirSync(path.dirname(target), { recursive: true })
    writeFileSync(target, text)
  }
  const invoke = (...args) => {
    const result = spawnSync(process.execPath, [check, ...args], { cwd: root, encoding: 'utf8' })
    assert.ifError(result.error)
    return { status: result.status, output: result.stdout + result.stderr }
  }
  try {
    mkdirSync(path.join(root, 'docs/benchmarks'), { recursive: true })
    run(put, invoke)
  } finally { rmSync(root, { recursive: true, force: true }) }
}

test('historical high complexity passes; crossing threshold and growing debt fail', () => fixture((put, invoke) => {
  put('src/shared/a.ts', complex(39))
  assert.equal(invoke('--update').status, 0)
  assert.equal(invoke().status, 0)
  put('src/shared/a.ts', complex(40))
  const growth = invoke()
  assert.equal(growth.status, 1)
  assert.match(growth.output, /Complexity grew/)
  put('src/shared/a.ts', complex(38))
  assert.equal(invoke('--update').status, 0)
  put('src/shared/a.ts', complex(39))
  const crossing = invoke()
  assert.equal(crossing.status, 1)
  assert.match(crossing.output, /NEW high-complexity/)
}))

test('new cycle and boundary violation fail; reviewed historical debt passes', () => fixture((put, invoke) => {
  put('src/shared/a.ts', 'export const a = 1')
  assert.equal(invoke('--update').status, 0)
  put('src/shared/a.ts', "import { b } from './b'; export const a = b")
  put('src/shared/b.ts', "import { a } from './a'; export const b = a")
  const cycle = invoke()
  assert.equal(cycle.status, 1)
  assert.match(cycle.output, /NEW dependency cycle/)
  assert.equal(invoke('--update').status, 0)
  assert.equal(invoke().status, 0)
  put('src/shared/b.ts', "import fs from 'node:fs'; export const b = fs")
  const boundary = invoke()
  assert.equal(boundary.status, 1)
  assert.match(boundary.output, /NEW boundary violation/)
}))
