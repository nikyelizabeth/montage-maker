import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { mkdtempSync } from 'node:fs'
import { ProfileRegistry } from '../src/main/profileRegistry'
import { keyring } from '../src/main/keyring'
import { setDataDir } from '../src/main/platform'
import { secretArg, secretLength, wipingSecrets } from '../src/shared/secretBytes'

// projects.ts reads app data through `electron`; the test stub supplies a userData folder.
process.env.MM_STUB_USERDATA = path.join(mkdtempSync(path.join(os.tmpdir(), 'mm-sb-ud-')), 'data')
const { changeProjectPassword, protectProject, recoverProjectFile, recoverSession, unlockProjectFile, unlockSession, unprotectProject } = await import('../src/main/projects')

const bytesOf = (s: string): Uint8Array => new TextEncoder().encode(s)
const allZero = (b: Uint8Array): boolean => b.every((x) => x === 0)
const CHEAP = { alg: 'argon2id', v: 19, m: 64, t: 1, p: 1 } as const
const LOC = 'C:\\Users\\x\\Profiles\\aaaaaaaaaaaaaaaa'

test('secretArg accepts text and bytes only, bounded; wipingSecrets zeroes bytes on success and on throw', async () => {
  assert.equal(secretArg('abc'), 'abc')
  assert.throws(() => secretArg(42))
  assert.throws(() => secretArg(new Uint8Array(5000)))
  const a = bytesOf('secret')
  await wipingSecrets([a, 'text', null], () => 1)
  assert.ok(allZero(a))
  const b = bytesOf('secret')
  await assert.rejects(wipingSecrets([b], () => { throw new Error('boom') }))
  assert.ok(allZero(b))
})

test('secretLength matches String.length for ASCII, accents and astral characters', () => {
  for (const s of ['abcdefgh', 'pässwörd', 'ｐａｓｓ', 'pw😀😀ab']) assert.equal(secretLength(bytesOf(s)), s.length)
})

test('profile registry: hidden-profile passwords as bytes open the same slot as text and are zeroed on every path', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'mm-reg-'))
  try {
    const reg = new ProfileRegistry(root, { kdf: CHEAP, lockTimeoutMs: 5000 })
    const pw = bytesOf('correct horse battery')
    const h = await reg.createHidden('alice', pw, { displayName: 'Alice', location: LOC })
    h.zero()
    assert.ok(allZero(pw), 'zeroed after success')

    const short = bytesOf('short')
    await assert.rejects(reg.createHidden('bob', short, { displayName: 'Bob', location: LOC }))
    assert.ok(allZero(short), 'zeroed after a refusal')

    // Bytes and text derive the same slot, in both directions.
    const again = bytesOf('correct horse battery')
    const found = await reg.openHidden('alice', again)
    assert.ok(found, 'bytes open the slot made from bytes')
    found!.zero()
    assert.ok(allZero(again))
    const byText = await reg.openHidden('alice', 'correct horse battery')
    assert.ok(byText, 'text opens the slot made from bytes')
    byText!.zero()

    const wrong = bytesOf('wrong horse battery')
    assert.equal(await reg.openHidden('alice', wrong), null)
    assert.ok(allZero(wrong), 'zeroed after a wrong password')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('projects: password bytes are zeroed after success and after failure for every entry point', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'mm-sb-'))
  setDataDir(dir)
  keyring.setKdf(CHEAP)
  try {
    const pw = bytesOf('project password 1')
    const made = await protectProject(pw, false, null)
    assert.ok(allZero(pw), 'protect: zeroed')

    const wrongCur = bytesOf('not the password')
    const next = bytesOf('project password 2')
    assert.equal(await changeProjectPassword(made.record, wrongCur, next, null), null)
    assert.ok(allZero(wrongCur) && allZero(next), 'changePassword: both zeroed after a wrong current password')

    const cur = bytesOf('project password 1')
    const next2 = bytesOf('project password 2')
    const updated = await changeProjectPassword(made.record, cur, next2, null)
    assert.ok(updated)
    assert.ok(allZero(cur) && allZero(next2), 'changePassword: both zeroed after success')

    const wrong = bytesOf('nope nope nope')
    assert.equal(await unprotectProject(updated!, wrong, null), false)
    assert.ok(allZero(wrong), 'unprotect: zeroed after a wrong password')
    const right = bytesOf('project password 2')
    assert.equal(await unprotectProject(updated!, right, null), true)
    assert.ok(allZero(right), 'unprotect: zeroed after success')

    const gone = path.join(dir, 'missing.montage.json')
    const a = bytesOf('whatever one')
    await assert.rejects(unlockProjectFile(gone, a))
    assert.ok(allZero(a), 'unlockFile: zeroed when the file cannot be read')
    const b = bytesOf('whatever two')
    await assert.rejects(recoverProjectFile(gone, 'AAAA', b))
    assert.ok(allZero(b), 'recoverFile: new password zeroed on failure')

    const s1 = bytesOf('session password')
    assert.equal(await unlockSession(s1).catch(() => null), (await unlockSession(bytesOf('x')).catch(() => null)))
    assert.ok(allZero(s1), 'unlockSession: zeroed')
    const s2 = bytesOf('session next pw')
    await recoverSession('AAAA', s2).catch(() => null)
    assert.ok(allZero(s2), 'recoverSession: new password zeroed')
  } finally {
    keyring.setKdf(null)
    await rm(dir, { recursive: true, force: true })
  }
})

