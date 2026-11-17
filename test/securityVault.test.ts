import { test } from 'node:test'
import assert from 'node:assert/strict'
import { scryptSync } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { argon2id } from '@noble/hashes/argon2'
import { ARGON2_DEFAULT, checkVerifier, deriveArgon2, isAcceptedArgon2, makeVerifier } from '../src/main/kdf'
import { generateDataKey, isLegacyWrap, unwrapKey, wrapKey, wrapKeyLegacy } from '../src/main/crypto'
import { setClock, setDataDir, setSealer } from '../src/main/platform'
import {
  __resetForTests,
  __settled,
  __vaultForTests,
  getSecurityLog,
  getSecurityState,
  getVaultKey,
  inDecoy,
  initSecurity,
  isLocked,
  lock,
  markExit,
  openSection,
  setAccess,
  setDecoy,
  setEncrypted as setEncryptedForTest,
  setMaster,
  setOptions,
  setPolicy,
  setPrimary,
  unlock,
  unlockSettings,
  verifyAuth
} from '../src/main/security'

// A stand-in for the Windows account seal: reversible, and visibly not plain.
setSealer({
  available: () => true,
  seal: (t) => Buffer.from('SEAL' + Buffer.from(t).toString('base64')),
  unseal: (b) => Buffer.from(b.toString().slice(4), 'base64').toString()
})
const HOUR = 3_600_000
let clockNow = 1_800_000_000_000
setClock(() => clockNow)

const hooks = { onChange: () => {}, onWipe: async () => {}, encryptAll: async () => {}, decryptAll: async () => {} }
const fresh = (): string => {
  const d = mkdtempSync(path.join(os.tmpdir(), 'mm-sec-'))
  setDataDir(d)
  __resetForTests()
  initSecurity(hooks)
  return d
}
/** Simulates quitting and starting again on the same folder. */
const restart = async (): Promise<void> => {
  await __settled()
  __resetForTests()
  initSecurity(hooks)
}
const vaultText = (d: string): string => readFileSync(path.join(d, 'vault.json'), 'utf8')
const NEVER = { passwordAfter: 'never' as const, projectClose: { mode: 'never' as const, minutes: 60 }, sections: { library: false, jobs: false } }

test('the Argon2id used matches the RFC 9106 reference vector (via an independent implementation) and the reviewed WebAssembly build', async () => {
  // RFC 9106 section 5.3 test vector, computed by @noble/hashes (independent JavaScript implementation).
  const ref = argon2id(Buffer.alloc(32, 1), Buffer.alloc(16, 2), { t: 3, m: 32, p: 4, dkLen: 32, key: Buffer.alloc(8, 3), personalization: Buffer.alloc(12, 4) })
  assert.equal(Buffer.from(ref).toString('hex'), '0d640df58d78766c08c037a34a8b53c9d01ef0452d75b65eb52520e96b01e659')
  // The build the app uses agrees with it, with and without the secret input (used for purpose binding).
  const salt = Buffer.alloc(16, 5)
  const spec = { alg: 'argon2id' as const, v: 19 as const, m: 4096, t: 2, p: 1 }
  const plain = await deriveArgon2('pw', salt, spec)
  assert.equal(plain.toString('hex'), Buffer.from(argon2id(Buffer.from('pw'), salt, { t: 2, m: 4096, p: 1, dkLen: 32 })).toString('hex'))
  const keyed = await deriveArgon2('pw', salt, spec, Buffer.from('mm:verifier:x'))
  assert.equal(keyed.toString('hex'), Buffer.from(argon2id(Buffer.from('pw'), salt, { t: 2, m: 4096, p: 1, dkLen: 32, key: Buffer.from('mm:verifier:x') })).toString('hex'))
  assert.notEqual(plain.toString('hex'), keyed.toString('hex'))
})

test('stored Argon2 parameters are bounded before anything is allocated', async () => {
  assert.ok(isAcceptedArgon2(ARGON2_DEFAULT))
  const bads = [
    { ...ARGON2_DEFAULT, m: 2 ** 30 },
    { ...ARGON2_DEFAULT, t: 0 },
    { ...ARGON2_DEFAULT, p: 99 },
    { ...ARGON2_DEFAULT, m: 262144, t: 10, p: 4 },
    { ...ARGON2_DEFAULT, m: 4 },
    { ...ARGON2_DEFAULT, v: 16 },
    { alg: 'argon2d', v: 19, m: 1024, t: 1, p: 1 },
    null
  ]
  for (const bad of bads) assert.equal(isAcceptedArgon2(bad), false, JSON.stringify(bad))
  const key = generateDataKey()
  const w = await wrapKey('secret-one', key, false, 'master', { ...ARGON2_DEFAULT, m: 1024, t: 1 })
  assert.equal(await unwrapKey('secret-one', { ...w, kdf: { ...w.kdf!, m: 2 ** 30 } }, 'master'), null)
})

test('wraps use fresh salts, bind their purpose and parameters, and keep the DPAPI seal', async () => {
  const key = generateDataKey()
  const spec = { ...ARGON2_DEFAULT, m: 1024, t: 1 }
  const a = await wrapKey('same secret', key, true, 'primary', spec)
  const b = await wrapKey('same secret', key, true, 'primary', spec)
  assert.notEqual(a.salt, b.salt)
  assert.equal(a.sealed, true)
  assert.ok((await unwrapKey('same secret', a, 'primary'))!.equals(key))
  assert.equal(await unwrapKey('same secret', a, 'master'), null, 'a wrap cannot be used as another credential')
  assert.equal(await unwrapKey('same secret', { ...a, kdf: { ...a.kdf!, t: 2 } }, 'primary'), null, 'parameters are authenticated')
  assert.equal(await unwrapKey('other', a, 'primary'), null)
  assert.equal(await unwrapKey('same secret', { ...a, data: Buffer.from('x').toString('base64') }, 'primary'), null)
  const legacy = await wrapKeyLegacy('old secret', key, false)
  assert.ok(isLegacyWrap(legacy))
  assert.ok((await unwrapKey('old secret', legacy, 'primary'))!.equals(key))
})

test('decoy verifiers hash with their own salt and open nothing', async () => {
  const spec = { ...ARGON2_DEFAULT, m: 1024, t: 1 }
  const v = await makeVerifier('2468', 'decoy-primary', spec)
  assert.equal(await checkVerifier('2468', 'decoy-primary', v), true)
  assert.equal(await checkVerifier('2468', 'decoy-password', v), false)
  assert.equal(await checkVerifier('2469', 'decoy-primary', v), false)
  assert.notEqual((await makeVerifier('2468', 'decoy-primary', spec)).salt, v.salt)
})

/** Builds the vault.json an older build wrote: scrypt wraps, version 2, no D10 fields. */
async function writeV2(d: string, key: Buffer, opts: { pin: string; master?: string }): Promise<void> {
  const wraps: Record<string, unknown> = { primary: await wrapKeyLegacy(opts.pin, key, true) }
  if (opts.master) wraps['master'] = await wrapKeyLegacy(opts.master, key, false)
  writeFileSync(
    path.join(d, 'vault.json'),
    JSON.stringify({
      version: 2,
      mode: 'pin',
      wraps,
      questions: [],
      options: { lockOnMinimize: false, idleMinutes: 0 },
      policy: { maxAttempts: 0, action: 'wait', wipeScope: 'appData', requireMasterForSettings: false },
      failures: 2,
      lockedOut: false,
      encrypted: true
    })
  )
}

test('an old-format vault unlocks, upgrades the credential used, keeps the data key and a copy from before', async () => {
  const d = fresh()
  const key = generateDataKey()
  await writeV2(d, key, { pin: '4821', master: 'a long old master' })
  await restart()
  assert.equal(getSecurityState().locked, true)
  assert.equal((await unlock('primary', '0000')).ok, false, 'wrong PIN refused')
  assert.equal((await unlock('primary', '4821')).ok, true)
  assert.ok((getVaultKey() as Buffer).equals(key), 'same data key')
  await __settled()
  const v = JSON.parse(vaultText(d))
  assert.equal(v.version, 3)
  assert.equal(v.wraps.primary.kdf.alg, 'argon2id')
  assert.equal(v.wraps.primary.sealed, true)
  assert.equal(isLegacyWrap(v.wraps.master), true, 'a credential whose secret was not entered stays as it was')
  assert.equal(isLegacyWrap(JSON.parse(readFileSync(path.join(d, 'vault.pre-argon2.json'), 'utf8')).wraps.primary), true, 'the copy still holds the old wraps')
  // Restart: the new wrap opens; the copy from before is removed after that second good unlock.
  lock()
  await restart()
  assert.equal((await unlock('primary', '4821')).ok, true)
  assert.ok((getVaultKey() as Buffer).equals(key))
  await __settled()
  assert.equal(existsSync(path.join(d, 'vault.pre-argon2.json')), false)
  // The master password still opens (old form) and is upgraded when used.
  lock()
  await restart()
  assert.equal((await unlock('master', 'a long old master')).ok, true)
  assert.ok((getVaultKey() as Buffer).equals(key))
  await __settled()
  assert.equal(JSON.parse(vaultText(d)).wraps.master.kdf.alg, 'argon2id')
})

test('a vault from a newer version is left alone and nothing opens it', async () => {
  const d = fresh()
  writeFileSync(path.join(d, 'vault.json'), JSON.stringify({ version: 9, mode: 'pin', wraps: {} }))
  await restart()
  assert.equal(getSecurityState().locked, true)
  const r = await unlock('primary', '123456')
  assert.equal(r.ok, false)
  assert.match(r.error ?? '', /newer version/)
  assert.equal(JSON.parse(vaultText(d)).version, 9)
})

async function setupPin(pin = '482913', master = 'long master pw'): Promise<string> {
  const d = fresh()
  assert.equal((await setPrimary('', 'pin', pin)).ok, true)
  assert.equal((await setMaster(pin, master)).ok, true)
  return d
}

test('policies: new PINs and passwords are checked, the limit starts on', async () => {
  fresh()
  assert.equal((await setPrimary('', 'pin', '1234')).ok, false)
  assert.equal((await setPrimary('', 'pin', '111111')).ok, false)
  assert.equal((await setPrimary('', 'pin', '12')).ok, false)
  assert.equal((await setPrimary('', 'password', 'short')).ok, false)
  assert.equal((await setPrimary('', 'pin', '482913')).ok, true)
  assert.equal(getSecurityState().policy.maxAttempts, 5)
  assert.equal(getSecurityState().policy.action, 'master')
  assert.equal(getSecurityState().kdf.primary, 'argon2id')
})

test('after N wrong PINs the PIN wrap is gone from the files; a master unlock brings it back; counters survive restarts', async () => {
  const d = await setupPin()
  assert.equal((await setAccess('482913', NEVER)).ok, true)
  assert.equal((await setPolicy('482913', { ...getSecurityState().policy, maxAttempts: 3 }, '')).ok, true)
  lock()
  await restart()
  let r = await unlock('primary', '000000')
  assert.deepEqual([r.ok, r.attemptsLeft], [false, 2])
  await restart() // the count is stored, not in memory
  r = await unlock('primary', '000001')
  assert.equal(r.attemptsLeft, 1)
  r = await unlock('primary', '000002')
  assert.equal(r.lockedOut, true)
  await __settled()
  for (const f of ['vault.json', 'vault.json.bak']) assert.equal(JSON.parse(readFileSync(path.join(d, f), 'utf8')).wraps.primary, undefined, f)
  await restart()
  assert.equal((await unlock('primary', '482913')).ok, false, 'the right PIN no longer works')
  assert.equal(getSecurityState().pinDisabled, true)
  assert.equal((await unlock('master', 'wrong master')).ok, false)
  assert.equal((await unlock('master', 'long master pw')).ok, true)
  assert.equal(getSecurityState().needsNewSecret, false)
  assert.equal(getSecurityState().alert?.count, 4, 'three PINs and one master password were wrong')
  lock()
  assert.equal((await unlock('primary', '482913')).ok, true, 'the PIN works again after the password')
})

test('the escalating wait survives a restart', async () => {
  fresh()
  await setPrimary('', 'password', 'a good password')
  await setPolicy('a good password', { maxAttempts: 0, action: 'wait', wipeScope: 'appData', requireMasterForSettings: false }, '')
  lock()
  await restart()
  let r
  for (let i = 0; i < 5; i++) r = await unlock('primary', 'wrong' + i)
  assert.ok((r!.retryIn ?? 0) > 0)
  await restart()
  assert.ok(((await unlock('primary', 'a good password')).retryIn ?? 0) > 0, 'refused during the wait even with the right password')
  clockNow += 60_000
  assert.equal((await unlock('primary', 'a good password')).ok, true)
})

test('password required after the lock rule: due, not due, clock back, unknown, and never counted', async () => {
  const d = await setupPin()
  clockNow += 1000
  lock()
  await __settled()
  const failuresBefore = __vaultForTests().failures
  clockNow += 2 * HOUR
  assert.equal((await unlock('primary', '482913')).ok, true, 'within the window the PIN works')
  lock()
  clockNow += 9 * HOUR
  await restart()
  assert.equal(getSecurityState().passwordRequired, true)
  const r = await unlock('primary', '482913')
  assert.deepEqual([r.ok, r.passwordRequired], [false, true])
  assert.equal((await unlock('primary', '999999')).passwordRequired, true, 'a wrong PIN gets the same answer')
  assert.equal(__vaultForTests().failures, failuresBefore, 'not counted')
  assert.equal((await unlock('master', 'long master pw')).ok, true)
  lock()
  await restart()
  assert.equal(getSecurityState().passwordRequired, false, 'the clock starts again at the lock')
  assert.equal((await unlock('primary', '482913')).ok, true)
  // Clock moved back: cannot be trusted.
  lock()
  await __settled()
  clockNow -= 3 * HOUR
  await restart()
  assert.equal(getSecurityState().passwordRequired, true)
  clockNow += 3 * HOUR
  // Unknown (crash): lockedAt missing.
  const v = JSON.parse(vaultText(d))
  v.access.lockedAt = null
  writeFileSync(path.join(d, 'vault.json'), JSON.stringify(v))
  await restart()
  assert.equal(getSecurityState().passwordRequired, true)
  // The rule can be changed.
  assert.equal((await unlock('master', 'long master pw')).ok, true)
  assert.equal((await setAccess('long master pw', NEVER)).ok, true)
  lock()
  await restart()
  assert.equal(getSecurityState().passwordRequired, false)
})

test('quitting while unlocked records the time so a restart does not reset the clock', async () => {
  const d = await setupPin()
  markExit()
  assert.equal(JSON.parse(vaultText(d)).access.lockedAt, clockNow)
})

test('checks inside a session have their own wait and never disable the PIN', async () => {
  const d = await setupPin()
  for (let i = 0; i < 8; i++) assert.equal(await verifyAuth('000000'), false)
  assert.equal(__vaultForTests().failures, 0)
  assert.equal(getSecurityState().lockedOut, false)
  const r = await unlockSettings('000000')
  assert.match(r.error ?? '', /Wait/)
  clockNow += 10 * 60_000
  assert.equal(await verifyAuth('482913'), true)
  assert.equal(JSON.parse(vaultText(d)).wraps.primary.kdf.alg, 'argon2id')
})

test('decoy: collisions are refused, a decoy PIN opens a blank neutral session with no key, and leaving needs a lock', async () => {
  fresh()
  await setPrimary('', 'pin', '482913')
  await setMaster('482913', 'long master pw')
  await setAccess('482913', NEVER)
  assert.equal((await setDecoy('482913', 'primary', '482913')).ok, false)
  assert.equal((await setDecoy('482913', 'primary', '1111')).ok, false, 'trivial')
  assert.equal((await setDecoy('482913', 'primary', '135792')).ok, true)
  assert.equal((await setDecoy('482913', 'password', 'long master pw')).ok, false)
  assert.equal((await setDecoy('482913', 'password', 'a decoy password')).ok, true)
  lock()
  await restart()
  assert.equal((await unlock('primary', '135792')).ok, true)
  assert.equal(inDecoy(), true)
  assert.equal(isLocked(), true, 'every real-data guard still sees a locked app')
  assert.equal(getVaultKey(), null)
  const s = getSecurityState()
  assert.deepEqual(
    [s.locked, s.decoy, s.hasMaster, s.hasRecoveryKey, s.alert, s.hasDecoy.primary, s.passwordRequired],
    [false, true, false, false, null, false, false]
  )
  assert.equal(__vaultForTests().failures, 1, 'a decoy entry counts like a try')
  assert.equal((await getSecurityLog('135792')).ok, false)
  lock()
  assert.equal(inDecoy(), false)
  assert.equal(getSecurityState().locked, true)
  assert.equal((await unlock('master', 'a decoy password')).ok, true)
  assert.equal(inDecoy(), true)
  lock()
  assert.equal((await unlock('primary', '482913')).ok, true)
  assert.equal(inDecoy(), false)
  assert.ok(getVaultKey())
  const log = await getSecurityLog('482913')
  assert.ok(log.entries!.some((e) => e.kind === 'decoy-used'), 'decoy use is recorded, visible after a real unlock')
  assert.equal((await setMaster('482913', 'a decoy password')).ok, true)
  assert.equal(getSecurityState().hasDecoy.password, false, 'a real credential that now equals a decoy removes the decoy')
})

test('decoy PIN gets the same refusal as a real PIN when the password is due', async () => {
  fresh()
  await setPrimary('', 'pin', '482913')
  await setMaster('482913', 'long master pw')
  await setDecoy('482913', 'primary', '135792')
  lock()
  await __settled()
  clockNow += 12 * HOUR
  await restart()
  const real = await unlock('primary', '482913')
  const dec = await unlock('primary', '135792')
  assert.deepEqual(real, dec)
  assert.equal(inDecoy(), false)
})

test('PIN length for the keypad: stored at setup (never the PIN), shown while locked, gone for passwords', async () => {
  const d = fresh()
  assert.equal(getSecurityState().pinLength, undefined, 'no lock, no length')
  assert.equal((await setPrimary('', 'pin', '482913')).ok, true)
  assert.equal(getSecurityState().pinLength, 6)
  lock()
  await restart()
  assert.equal(getSecurityState().locked, true)
  assert.equal(getSecurityState().pinLength, 6, 'readable before unlock')
  assert.doesNotMatch(vaultText(d), /482913/, 'the PIN itself is never written')
  assert.equal((await unlock('primary', '48291')).ok, false, 'a wrong (short) try')
  assert.equal(getSecurityState().pinLength, 6, 'a wrong try never changes it')
  assert.equal(__vaultForTests().failures, 1, 'the wrong try is counted as before')
  assert.equal((await unlock('primary', '482913')).ok, true)
  assert.equal((await setPrimary('482913', 'pin', '5820174')).ok, true)
  assert.equal(getSecurityState().pinLength, 7, 'a changed PIN updates it')
  assert.equal((await setPrimary('5820174', 'password', 'a good password')).ok, true)
  assert.equal(getSecurityState().pinLength, undefined, 'password locks have no length')
  assert.equal(JSON.parse(vaultText(d)).pinLength, undefined)
})

test('PIN length on an older vault: unknown until a successful PIN unlock, never set by a wrong try', async () => {
  const d = fresh()
  await writeV2(d, generateDataKey(), { pin: '4821', master: 'a long old master' })
  await restart()
  assert.equal(getSecurityState().pinLength, undefined, 'legacy: ✓ only')
  assert.equal((await unlock('primary', '9999')).ok, false)
  assert.equal(getSecurityState().pinLength, undefined, 'wrong try sets nothing')
  assert.equal((await unlock('master', 'a long old master')).ok, true)
  assert.equal(getSecurityState().pinLength, undefined, 'a master unlock does not learn it')
  lock()
  assert.equal((await unlock('primary', '4821')).ok, true)
  assert.equal(getSecurityState().pinLength, 4)
  lock()
  await restart()
  assert.equal(getSecurityState().pinLength, 4, 'kept in vault.json')
})

test('PIN length with a decoy PIN: shown only when both have the same length; a bad stored value is ignored', async () => {
  const d = fresh()
  await setPrimary('', 'pin', '482913')
  await setMaster('482913', 'long master pw')
  await setAccess('482913', NEVER)
  assert.equal((await setDecoy('482913', 'primary', '135792')).ok, true)
  assert.equal(getSecurityState().pinLength, 6, 'same length: still shown')
  assert.equal((await setDecoy('482913', 'primary', '1357924')).ok, true)
  assert.equal(getSecurityState().pinLength, undefined, 'different length: hidden (no early auto-submit of the decoy)')
  lock()
  assert.equal(getSecurityState().pinLength, undefined)
  assert.equal((await unlock('primary', '1357924')).ok, true)
  assert.equal(inDecoy(), true)
  assert.equal(getSecurityState().pinLength, undefined, 'decoy session shows the same as the lock screen')
  lock()
  assert.equal((await unlock('primary', '482913')).ok, true)
  assert.equal((await setDecoy('482913', 'primary', null)).ok, true)
  assert.equal(getSecurityState().pinLength, 6, 'decoy removed: shown again')
  lock()
  await __settled()
  const v = JSON.parse(vaultText(d))
  assert.equal(v.pinLength, 6)
  writeFileSync(path.join(d, 'vault.json'), JSON.stringify({ ...v, pinLength: 99 }))
  await restart()
  assert.equal(getSecurityState().pinLength, undefined, 'out-of-range stored value is not exposed')
})

test('auto-unlock setting: default on, persists, refused while locked', async () => {
  fresh()
  assert.equal(getSecurityState().autoUnlockPin, true, 'default on')
  assert.equal(getSecurityState().shuffleKeypad, false, 'shuffle keypad default off')
  await setPrimary('', 'pin', '482913')
  await setOptions({ ...getSecurityState(), autoUnlockPin: false })
  assert.equal(getSecurityState().autoUnlockPin, false)
  lock()
  await restart()
  assert.equal(getSecurityState().autoUnlockPin, false, 'kept and readable while locked')
  await setOptions({ lockOnMinimize: false, idleMinutes: 0, autoUnlockPin: true })
  assert.equal(getSecurityState().autoUnlockPin, false, 'cannot be changed while locked')
  assert.equal((await unlock('primary', '482913')).ok, true)
  await setOptions({ lockOnMinimize: false, idleMinutes: 0, autoUnlockPin: true })
  assert.equal(getSecurityState().autoUnlockPin, true)
  await setOptions({ ...getSecurityState(), shuffleKeypad: true })
  assert.equal(getSecurityState().shuffleKeypad, true)
  lock()
  await restart()
  assert.equal(getSecurityState().shuffleKeypad, true, 'shuffle kept while locked')
  assert.equal((await unlock('primary', '482913')).ok, true)
  await setOptions({ ...getSecurityState(), shuffleKeypad: false })
  assert.equal(getSecurityState().shuffleKeypad, false)
})

test('capture-protection options: lock screen default on, protected default off, both persist and are readable while locked', async () => {
  fresh()
  assert.equal(getSecurityState().hideFromCapture, true, 'default on')
  assert.equal(getSecurityState().hideProtectedFromCapture, false, 'default off')
  await setPrimary('', 'pin', '482913')
  await setOptions({ ...getSecurityState(), hideFromCapture: false, hideProtectedFromCapture: true })
  lock()
  await restart()
  assert.equal(getSecurityState().hideFromCapture, false)
  assert.equal(getSecurityState().hideProtectedFromCapture, true)
  assert.equal((await unlock('primary', '482913')).ok, true)
  await setOptions({ ...getSecurityState(), shuffleKeypad: true })
  assert.equal(getSecurityState().hideFromCapture, false, 'unrelated option changes keep it')
})

test('section locks need a counted PIN/password check and close when the app locks', async () => {
  fresh()
  await setPrimary('', 'password', 'a good password')
  assert.equal((await setAccess('a good password', { passwordAfter: 8, projectClose: { mode: 'never', minutes: 60 }, sections: { library: true, jobs: false } })).ok, true)
  assert.equal(getSecurityState().sections.library.open, false)
  assert.equal((await openSection('library', 'nope')).ok, false)
  assert.equal(getSecurityState().sections.library.open, false)
  assert.equal((await openSection('library', 'a good password')).ok, true)
  assert.equal(getSecurityState().sections.library.open, true)
  lock()
  await restart()
  await unlock('primary', 'a good password')
  assert.equal(getSecurityState().sections.library.open, false)
})

test('project auto-close is due at unlock by the rule', async () => {
  fresh()
  await setPrimary('', 'password', 'a good password')
  await setAccess('a good password', { passwordAfter: 'never', projectClose: { mode: 'after', minutes: 30 }, sections: { library: false, jobs: false } })
  lock()
  await __settled()
  clockNow += 10 * 60_000
  await unlock('primary', 'a good password')
  assert.equal(getSecurityState().closeProject, false)
  lock()
  clockNow += 31 * 60_000
  await unlock('primary', 'a good password')
  assert.equal(getSecurityState().closeProject, true)
})

test('the security log keeps events without secrets, merges failures made while locked, and is encrypted', async () => {
  const d = await setupPin()
  await setAccess('482913', NEVER)
  lock()
  await restart()
  await unlock('primary', '000000')
  await unlock('primary', '000001')
  await unlock('primary', '482913')
  await __settled()
  assert.ok(existsSync(path.join(d, 'security-log.bin')))
  const raw = readFileSync(path.join(d, 'security-log.bin'))
  assert.equal(raw.includes(Buffer.from('unlock')), false, 'not readable')
  assert.equal(existsSync(path.join(d, 'security-pending.bin')), false, 'pending list merged and removed')
  assert.equal(getSecurityState().alert?.count, 2)
  const r = await getSecurityLog('482913')
  const text = JSON.stringify(r.entries)
  assert.ok(r.entries!.some((e) => e.kind === 'unlock-failed' && (e.n ?? 1) === 2))
  for (const secret of ['000000', '482913', 'long master pw']) assert.equal(text.includes(secret), false)
})

test('the log keeps earlier events across several lock and unlock cycles', async () => {
  await setupPin()
  await setAccess('482913', NEVER)
  lock()
  await restart()
  await unlock('primary', '000000')
  await unlock('master', 'long master pw')
  lock()
  await __settled()
  assert.equal((await unlock('primary', '482913')).ok, true)
  const kinds = (await getSecurityLog('482913')).entries!.map((e) => e.kind as string)
  for (const k of ['unlock-failed', 'lock', 'unlock']) assert.ok(kinds.includes(k), k + ' in ' + kinds.join(','))
  assert.ok(kinds.filter((k) => k === 'unlock').length >= 2)
})

test('locking while encryption is running does not hand the job a zeroed key', async () => {
  fresh()
  let seen: Buffer | null = null
  __resetForTests()
  initSecurity({
    ...hooks,
    encryptAll: async (k) => {
      lock()
      await new Promise((r) => setTimeout(r, 20))
      seen = Buffer.from(k as Buffer) // JS path: always a raw Buffer
    }
  })
  await setPrimary('', 'password', 'a good password')
  await setAccess('a good password', NEVER)
  const r = await setEncryptedForTest('a good password', true)
  assert.equal(r.ok, true, JSON.stringify(r))
  assert.ok(seen && (seen as Buffer).some((b) => b !== 0), 'the key given to encryptAll stays intact')
})

test('a throwing before-lock flush hook still zeros its borrowed key and delivers the locked state', async () => {
  fresh(); __resetForTests()
  let borrowed: Buffer | null = null, delivered = false
  initSecurity({ ...hooks, onChange: state => { delivered ||= state.locked }, beforeLock: handed => {
    const key = handed as Buffer | null // JS path: always a raw Buffer
    assert.equal(isLocked(), true); assert.equal(getVaultKey(), null)
    assert.ok(key?.some(byte => byte !== 0)); borrowed = key
    throw new Error('injected trusted cleanup failure')
  } })
  await setPrimary('', 'password', 'recording flush test password')
  delivered = false
  assert.throws(() => lock(), /injected trusted cleanup failure/)
  assert.equal(isLocked(), true); assert.equal(getVaultKey(), null); assert.equal(delivered, true)
  assert.ok(borrowed && (borrowed as Buffer).every(byte => byte === 0))
  assert.equal((await unlock('primary', 'recording flush test password')).ok, true)
})

test('decoy PIN on the limiting attempt matches a wrong PIN (no decoy session, no key)', async () => {
  fresh()
  await setPrimary('', 'pin', '482913')
  await setMaster('482913', 'long master pw')
  await setAccess('482913', NEVER)
  assert.equal((await setPolicy('482913', { ...getSecurityState().policy, maxAttempts: 3 }, '')).ok, true)
  assert.equal((await setDecoy('482913', 'primary', '135792')).ok, true)
  lock()
  await restart()
  assert.equal((await unlock('primary', '000000')).attemptsLeft, 2)
  assert.equal((await unlock('primary', '000001')).attemptsLeft, 1)
  const wrong = await unlock('primary', '000002')
  // Fresh vault again so the decoy is the limiting try (same counters).
  fresh()
  await setPrimary('', 'pin', '482913')
  await setMaster('482913', 'long master pw')
  await setAccess('482913', NEVER)
  assert.equal((await setPolicy('482913', { ...getSecurityState().policy, maxAttempts: 3 }, '')).ok, true)
  assert.equal((await setDecoy('482913', 'primary', '135792')).ok, true)
  lock()
  await restart()
  assert.equal((await unlock('primary', '000000')).attemptsLeft, 2)
  assert.equal((await unlock('primary', '000001')).attemptsLeft, 1)
  const dec = await unlock('primary', '135792')
  assert.deepEqual(dec, wrong)
  assert.equal(inDecoy(), false)
  assert.equal(getVaultKey(), null)
  assert.equal(dec.lockedOut, true)
})

test('legacy security.json primary unlock installs pinEscrow', async () => {
  const d = fresh()
  const salt = 'legacy-salt-bytes!!'
  const pin = '4821'
  writeFileSync(
    path.join(d, 'security.json'),
    JSON.stringify({
      mode: 'pin',
      salt,
      hash: scryptSync(pin, salt, 32).toString('hex'),
      lockOnMinimize: false,
      idleMinutes: 0
    })
  )
  await restart()
  assert.equal(getSecurityState().locked, true)
  assert.equal((await unlock('primary', pin)).ok, true)
  await __settled()
  assert.ok(__vaultForTests().pinEscrow, 'legacy installPrimary seals escrow while dataKey is set')
  assert.ok(getVaultKey())
})

// ---- secrets as bytes: the setters and settings auth take Uint8Array and zero it on every path ----

const bytesOf = (s: string): Uint8Array => new TextEncoder().encode(s)
const allZero = (b: Uint8Array): boolean => b.every((x) => x === 0)

test('setPrimary/setMaster/setDecoy/unlockSettings take bytes and zero every array, on success and on failure', async () => {
  fresh()
  const pin = bytesOf('482913')
  assert.equal((await setPrimary(bytesOf(''), 'pin', pin)).ok, true)
  assert.ok(allZero(pin), 'new PIN zeroed after success')
  const weak = bytesOf('111111')
  assert.equal((await setPrimary(bytesOf('482913'), 'pin', weak)).ok, false)
  assert.ok(allZero(weak), 'new PIN zeroed after a policy refusal')

  const auth1 = bytesOf('482913')
  const master = bytesOf('long master pw')
  assert.equal((await setMaster(auth1, master)).ok, true)
  assert.ok(allZero(auth1) && allZero(master), 'auth and master zeroed after success')

  const wrongAuth = bytesOf('000000')
  const m2 = bytesOf('another master pw')
  assert.equal((await setMaster(wrongAuth, m2)).ok, false)
  assert.ok(allZero(wrongAuth) && allZero(m2), 'auth and new master zeroed after a wrong auth')

  const decoy = bytesOf('135792')
  assert.equal((await setDecoy(bytesOf('482913'), 'primary', decoy)).ok, true)
  assert.ok(allZero(decoy), 'decoy zeroed')
  const decoy2 = bytesOf('246813')
  const badAuth = bytesOf('999999')
  assert.equal((await setDecoy(badAuth, 'primary', decoy2)).ok, false)
  assert.ok(allZero(badAuth) && allZero(decoy2), 'decoy and auth zeroed after a refusal')

  const okAuth = bytesOf('482913')
  assert.equal((await unlockSettings(okAuth)).ok, true)
  assert.ok(allZero(okAuth), 'settings auth zeroed after success')
  const badSettings = bytesOf('777777')
  assert.equal((await unlockSettings(badSettings)).ok, false)
  assert.ok(allZero(badSettings), 'settings auth zeroed after failure')

  lock()
  assert.equal((await unlock('primary', '482913')).ok, true, 'a PIN set from bytes unlocks from text')
})

test('a non-ASCII master password set from raw bytes is NFKC-normalised like text', async () => {
  fresh()
  assert.equal((await setPrimary('', 'pin', '482913')).ok, true)
  assert.equal((await setMaster('482913', bytesOf('Ｐａｓｓｗｏｒｄ１２３４'))).ok, true)
  lock()
  assert.equal((await unlock('master', 'Password1234')).ok, true)
})
