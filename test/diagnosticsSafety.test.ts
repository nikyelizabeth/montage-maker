import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { dirname } from 'node:path'
import { createLogger } from '../src/main/diagnosticsLog'
import { buildBundleEntries } from '../src/main/diagnosticsBundle'

const here = dirname(fileURLToPath(import.meta.url))
const SRC =['diagnosticsLog.ts', 'diagnosticsBundle.ts', 'crashSetup.ts', 'crashNotice.ts']

test('zero network: diagnostics modules import no network API and name no URL scheme to call', () => {
  for (const f of SRC) {
    const s = readFileSync(join(here, '..', 'src', 'main', f), 'utf8')
    assert.ok(!/from\s+['"](node:)?(http|https|net|tls|dgram|dns|http2)['"]/.test(s), `${f} imports a network module`)
    assert.ok(!/\b(fetch|XMLHttpRequest|WebSocket|net\.request)\s*\(/.test(s), `${f} calls a network API`)
    assert.ok(!/from\s+['"]electron['"][\s\S]{0,0}net\b/.test(s), `${f} uses electron net`)
    assert.ok(!/\bimport\s*\{[^}]*\bnet\b[^}]*\}\s*from\s*['"]electron['"]/.test(s), `${f} imports electron net`)
  }
})

test('protected profile disk scan: logs and bundle hold no plaintext names or paths', () => {
  const dir = mkdtempSync(join(tmpdir(), 'mm-diag-prot-'))
  const log = createLogger({ dir, protectedProfile: true })
  const secrets = ['Secret Holiday', 'nickh', 'hidden-profile-42', 'Private Clip']
  log.log('error', 'main', 'job.failed', 'cannot open C:\\Users\\nickh\\Videos\\Secret Holiday.mp4', {
    file: 'C:\\Users\\nickh\\Videos\\Secret Holiday.mp4',
    profile: 'hidden-profile-42',
    title: 'Private Clip'
  })
  log.error('main', 'crash', new Error('failed on D:\\nickh\\Secret Holiday.wav'))
  const files = log.files()
  assert.ok(files.length > 0)
  const all = readdirSync(dir).map((n) => readFileSync(join(dir, n), 'utf8')).join('\n')
  const bundle = buildBundleEntries({ versions: { app: '1' }, hardware: {}, logFiles: files, dumpFiles: [], now: 0 })
    .map((e) => e.text ?? '').join('\n')
  for (const s of secrets) {
    assert.ok(!all.includes(s), `log leaked ${s}: ${all}`)
    assert.ok(!bundle.includes(s), `bundle leaked ${s}`)
  }
  writeFileSync(join(dir, 'done.txt'), 'ok')
})
