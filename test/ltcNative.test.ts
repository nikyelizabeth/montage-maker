import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
const exe = path.join(process.cwd(), 'native/audio-service/build/Release', process.platform === 'win32' ? 'mm-ltc-test.exe' : 'mm-ltc-test')
test('native LTC: every rate encode->decode, varispeed, reverse, level, dropout, no RT allocation', { skip: existsSync(exe) ? false : 'native LTC test not built', timeout: 60000 }, (t) => {
  const result = spawnSync(exe, [], { encoding: 'utf8', timeout: 50000, windowsHide: true })
  const out = `${result.stdout ?? ''}${result.stderr ?? ''}`
  for (const line of out.split(/\r?\n/)) if (line.trim()) t.diagnostic(line)
  assert.equal(result.status, 0, out)
  assert.match(out, /LTC rates: 18 rate\/sample-rate runs pass/)
  assert.match(out, /LTC varispeed: .* pass/)
  assert.match(out, /LTC reverse: .* pass/)
  assert.match(out, /LTC dropout: .*no false frames/)
  assert.match(out, /LTC RT: .*allocations=0/)
  assert.match(out, /LtcPort: .*allocations=0/)
  assert.match(out, /LTC all pass/)
})
