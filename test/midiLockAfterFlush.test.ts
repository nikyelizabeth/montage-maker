// GATE-MIDI-lock cp4: security.lockAfterFlush runs the bounded MIDI flush while the key is still held, then locks;
// a plain lock() revokes synchronously; a stalled flush fails closed at the deadline.
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { registerMidiFlusher, MIDI_LOCK_FLUSH_DEADLINE_MS } from '../src/main/midiLockFlush'
import { setDataDir, setSealer } from '../src/main/platform'
import { __resetForTests, __settled, getDataKey, initSecurity, isLocked, lock, lockAfterFlush, setEncrypted, setPrimary } from '../src/main/security'

async function setup(): Promise<void> {
  const root = mkdtempSync(path.join(tmpdir(), 'mm-midi-lockflush-'))
  setDataDir(root); setSealer({ available: () => true, seal: t => Buffer.from('sealed:' + t), unseal: b => b.toString().slice(7) })
  __resetForTests()
  initSecurity({ onChange: () => {}, onWipe: async () => {}, encryptAll: async () => {}, decryptAll: async () => {} })
  assert.equal((await setPrimary('', 'password', 'midi lock test password')).ok, true)
  assert.equal((await setEncrypted('midi lock test password', true)).ok, true)
}

test('lockAfterFlush flushes while unlocked with the key held, then locks', async () => {
  await setup()
  let keyHeldDuringFlush = false, unlockedDuringFlush = false, revoked = 0
  const off = registerMidiFlusher({ flush: async () => { keyHeldDuringFlush = getDataKey() !== null; unlockedDuringFlush = !isLocked() }, revoke: () => { revoked++ } })
  try {
    await lockAfterFlush()
    assert.equal(keyHeldDuringFlush, true); assert.equal(unlockedDuringFlush, true)
    assert.equal(isLocked(), true); assert.equal(getDataKey(), null)
    assert.ok(revoked >= 1, 'lock() also revokes synchronously after the flush')
  } finally { off(); await __settled() }
})

test('intentional tray lock and shutdown go through the bounded MIDI flush', () => {
  const src = readFileSync('src/main/index.ts', 'utf8')
  assert.match(src, /lock: \(\) => \{ void lockAfterFlush\(\) \}/)
  assert.match(src, /const flushed = invalidateAfterMidiFlush\(\)/)
})

test('auto-lock and sign-out/quit paths flush before revocation and audio shutdown', () => {
  const sec = readFileSync('src/main/security.ts', 'utf8')
  assert.match(sec, /void lockAfterFlush\('auto-lock'\)/)
  const idx = readFileSync('src/main/index.ts', 'utf8')
  const at = idx.indexOf('function shutDown(')
  const body = idx.slice(at, at + 1200)
  assert.ok(body.indexOf('invalidateAfterMidiFlush()') > 0 && body.indexOf('invalidateAfterMidiFlush()') < body.indexOf('await stopAudioService()'))
  assert.match(body, /shutdown \?\?= /, 'a second shutDown (sign-out then quit) reuses the single shutdown run')
  assert.match(idx, /await shutDown\('logout'\)/)
})

test('a stalled flush fails closed at the deadline: revoked, then locked', async () => {
  await setup()
  let revoked = 0
  const off = registerMidiFlusher({ flush: () => new Promise<void>(() => {}), revoke: () => { revoked++ } })
  try {
    const t0 = Date.now()
    await lockAfterFlush()
    assert.ok(Date.now() - t0 < MIDI_LOCK_FLUSH_DEADLINE_MS + 400)
    assert.ok(revoked >= 1); assert.equal(isLocked(), true); assert.equal(getDataKey(), null)
  } finally { off(); await __settled() }
})

test('a failing flush still locks, and a plain lock() revokes synchronously', async () => {
  await setup()
  let revoked = 0
  const off = registerMidiFlusher({ flush: async () => { throw new Error('encrypt failed') }, revoke: () => { revoked++ } })
  try {
    await lockAfterFlush(); assert.equal(isLocked(), true); assert.ok(revoked >= 1)
    await setup(); revoked = 0
    lock(); assert.equal(revoked, 1); assert.equal(isLocked(), true)
  } finally { off(); await __settled() }
})
