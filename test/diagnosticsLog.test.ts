import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, readdirSync, statSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { redactText, redactValue, redactStack } from '../src/shared/logRedact'
import { createLogger, formatRecord } from '../src/main/diagnosticsLog'

const tmp = (): string => mkdtempSync(join(tmpdir(), 'mm-diag-'))

test('redactText hides tokens, stream keys, passwords, addresses, paths and e-mail', () => {
  const s = [
    'Authorization: Bearer abc123def456ghi789',
    'push rtmp://live.example.com/app/live_123456789_abcdefghijKLMNOP',
    'password=hunter2 api_key: "sk-abcdef0123456789"',
    'GET https://cdn.example.com/s/eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.sig/video.mp4?token=zzz',
    'opened C:\\Users\\Nick\\Videos\\My Secret Holiday.mp4 failed',
    'at /home/nick/projects/clip.mov',
    'mail me nick@example.com',
    'session 0123456789abcdef0123456789abcdef'
  ].join('\n')
  const out = redactText(s)
  for (const leak of ['abc123def456', 'live_123456789', 'hunter2', 'sk-abcdef', 'eyJhbGci', 'token=zzz', 'Nick', 'Holiday', 'nick', 'example.com/s/eyJ', '0123456789abcdef0123456789abcdef'])
    assert.ok(!out.includes(leak), `leaked ${leak}: ${out}`)
  assert.match(out, /\[path\]\.mp4/)
})

test('protected profile: no path text at all', () => {
  const out = redactText('cannot read C:\\Users\\Nick\\Private\\clip.mp4 and \\\\nas\\share\\a.wav', { protectedProfile: true })
  assert.ok(!/clip|Private|Nick|nas|\.mp4|\.wav/.test(out), out)
})

test('redactValue drops secret-named and content-named properties', () => {
  const v = redactValue({ ok: 1, password: 'x', streamKey: 'y', title: 'My private movie', lyrics: 'la la', nested: { token: 't', n: 2 }, file: 'D:\\a\\b.wav' }) as Record<string, unknown>
  const j = JSON.stringify(v)
  assert.ok(!/My private|la la|"x"|"y"|"t"|D:/.test(j), j)
  assert.equal(v['ok'], 1)
})

test('redactStack keeps frames but not the user folder', () => {
  const out = redactStack('Error: x\n    at f (C:\\Users\\Nick\\AppData\\Local\\Programs\\app\\resources\\app.asar\\out\\main\\index.js:10:5)')
  assert.ok(!out.includes('Nick'), out)
  assert.match(out, /app\.asar\/out\/main\/index\.js:10:5/)
})

test('logger writes redacted lines, honours level and rotates under the size cap', () => {
  const dir = tmp()
  try {
    let t = 1000
    const lg = createLogger({ dir, maxFileBytes: 4096, maxFiles: 2, level: 'info', now: () => t++ })
    lg.log('debug', 'main', 'noise', 'skipped')
    for (let i = 0; i < 100; i++) lg.log('info', 'main', 'tick', `file C:\\Users\\Nick\\a${i}.mp4 token=abc${i}`, { i }, 'cid1')
    const files = readdirSync(dir)
    assert.ok(files.length <= 3, files.join())
    for (const f of files) assert.ok(statSync(join(dir, f)).size <= 4096 + 400, f)
    const all = files.map((f) => readFileSync(join(dir, f), 'utf8')).join('')
    assert.ok(!all.includes('Nick') && !all.includes('token=abc') && !all.includes('noise'))
    assert.match(all, /"cid":"cid1"/)
    lg.error('renderer', 'boom', new Error('failed at C:\\Users\\Nick\\x.mp4 password=pw'))
    const cur = readFileSync(join(dir, 'mirage.log'), 'utf8')
    assert.ok(cur.includes('"level":"error"') && !cur.includes('Nick') && !cur.includes('=pw'))
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('formatRecord sanitises event and correlation ids', () => {
  const l = formatRecord({ t: 1, level: 'info', proc: 'main', ev: 'a b/c\\d', cid: 'x y' })
  assert.deepEqual(JSON.parse(l), { t: 1, level: 'info', proc: 'main', cid: 'xy', ev: 'a_b_c_d' })
})
