import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
const exe = path.join(process.cwd(), 'native/audio-service/build/Release', process.platform === 'win32' ? 'mm-rack-route-test.exe' : 'mm-rack-route-test')
test('native rack routing: zone gains and voice cap match the TS rack model', { skip: existsSync(exe) ? false : 'native rack route test not built', timeout: 30000 }, (t) => {
  const result = spawnSync(exe, [], { encoding: 'utf8', timeout: 20000, windowsHide: true })
  const out = `${result.stdout ?? ''}${result.stderr ?? ''}`
  for (const line of out.split(/\r?\n/)) if (line.trim()) t.diagnostic(line)
  assert.equal(result.status, 0, out)
  assert.match(out, /rack route: all checks passed/)
})
