import assert from 'node:assert/strict'
import { test } from 'node:test'
import { randomBytes } from 'node:crypto'
import { deriveArgon2, deriveScrypt, makeVerifier, checkVerifier } from '../src/main/kdf'
import { unwrapDomainKey, wrapDomainKey } from '../src/main/keyring'
import { secretFromDigits, secretFromText, secretsEqual, wipeSecret, withSecretBytes } from '../src/shared/secretBytes'

const CHEAP = { alg: 'argon2id', v: 19, m: 64, t: 1, p: 1 } as const

test('text secrets are NFKC + UTF-8 and bytes derive the same key as the string', async () => {
  const salt = randomBytes(16)
  const text = 'päss１２' // "päss１２" normalises to "päss12"
  const bytes = secretFromText(text)
  assert.deepEqual(Buffer.from(bytes), Buffer.from('päss12', 'utf8'))
  const a = await deriveArgon2(text, salt, CHEAP)
  const b = await deriveArgon2(bytes, salt, CHEAP)
  assert.ok(a.equals(b))
  const c = await deriveScrypt(text, salt)
  const d = await deriveScrypt(bytes, salt)
  assert.ok(c.equals(d))
})

test('callee leaves a caller-owned byte secret intact; caller wipes it', async () => {
  const bytes = secretFromText('1234')
  await deriveArgon2(bytes, randomBytes(16), CHEAP)
  assert.deepEqual(Array.from(bytes), [0x31, 0x32, 0x33, 0x34])
  wipeSecret(bytes)
  assert.ok(bytes.every((x) => x === 0))
})

test('keypad digits become ASCII bytes without a string, and bad digits wipe and throw', () => {
  assert.deepEqual(Array.from(secretFromDigits([1, 2, 3, 0])), [0x31, 0x32, 0x33, 0x30])
  assert.throws(() => secretFromDigits([1, 12]))
  assert.ok(secretsEqual(secretFromDigits([4, 2]), secretFromText('42')))
})

test('withSecretBytes wipes only arrays it created', async () => {
  let seen: Uint8Array | null = null
  await withSecretBytes('abc', (b) => { seen = b })
  assert.ok(seen && (seen as Uint8Array).every((x) => x === 0))
  const own = secretFromText('abc')
  await withSecretBytes(own, () => {})
  assert.equal(own[0], 0x61)
})

test('wrap with a string, unwrap with bytes (and back); verifier agrees', async () => {
  const key = randomBytes(32)
  const id = '1'.repeat(32)
  const w = await wrapDomainKey('hunter2', key, id, CHEAP)
  const got = await unwrapDomainKey(secretFromText('hunter2'), w, id)
  assert.ok(got && got.equals(key))
  assert.equal(await unwrapDomainKey(secretFromText('hunter3'), w, id), null)
  const v = await makeVerifier(secretFromText('pin'), 'x', CHEAP)
  assert.equal(await checkVerifier('pin', 'x', v), true)
  assert.equal(await checkVerifier(secretFromText('nop'), 'x', v), false)
})
