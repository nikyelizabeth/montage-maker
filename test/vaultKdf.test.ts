import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createCipheriv, randomBytes, scryptSync } from 'node:crypto'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { VaultClient } from '../src/main/vaultClient'
import { deriveArgon2 } from '../src/main/kdf'

const EXE = path.resolve('native/vault/build/Release/mm-vault.exe')
const opts = { skip: process.platform === 'win32' && existsSync(EXE) ? false : 'mm-vault.exe not built (npm run build:vault)' }

// The vault never returns a derived key, so equality is proven through a known-answer AES-GCM seal under it:
// the same (iv, plaintext) sealed in the vault and by node under the reference key must match byte for byte.
const iv = Buffer.alloc(12, 7)
const plain = Buffer.from('mm-vault kdf known answer')
function sealRef(key: Buffer): Buffer {
  const c = createCipheriv('aes-256-gcm', key, iv)
  const ct = Buffer.concat([c.update(plain), c.final()])
  return Buffer.concat([ct, c.getAuthTag()])
}

test('vault Argon2id equals the hash-wasm implementation (several params, contexts, passwords)', opts, async () => {
  const v = await VaultClient.launch(EXE)
  try {
    const cases: { pw: Buffer; salt: Buffer; m: number; t: number; p: number; ctx: Buffer }[] = [
      { pw: Buffer.from('password'), salt: Buffer.from('somesalt'), m: 64, t: 3, p: 1, ctx: Buffer.alloc(0) },
      { pw: Buffer.from('x'), salt: randomBytes(16), m: 32, t: 1, p: 1, ctx: Buffer.alloc(0) },
      { pw: randomBytes(200), salt: randomBytes(32), m: 256, t: 2, p: 2, ctx: Buffer.from('mm:verifier:test') },
      { pw: Buffer.from('p4sswörd'), salt: randomBytes(16), m: 1000, t: 3, p: 4, ctx: randomBytes(40) },
      // the app default: 64 MiB, 3 passes, 1 lane (data-independent first half-pass, 128-index address block rollover)
      { pw: Buffer.from('correct horse'), salt: randomBytes(16), m: 65536, t: 3, p: 1, ctx: Buffer.alloc(0) }
    ]
    for (const c of cases) {
      const ref = await deriveArgon2(Buffer.from(c.pw), c.salt, { alg: 'argon2id', v: 19, m: c.m, t: c.t, p: c.p }, Buffer.from(c.ctx))
      const h = v.argon2id(c.pw, c.salt, c.m, c.t, c.p, c.ctx)
      assert.deepEqual(v.sealDirect(h, iv, plain), sealRef(ref), `m=${c.m} t=${c.t} p=${c.p}`)
      v.revoke(h)
    }
  } finally {
    v.close()
  }
})

test('vault scrypt equals node scrypt, including the legacy N=2^15 r=8 p=1', opts, async () => {
  const v = await VaultClient.launch(EXE)
  try {
    const cases = [
      { pw: Buffer.from('password'), salt: Buffer.from('NaCl'), N: 1024, r: 8, p: 4 },
      { pw: Buffer.alloc(0), salt: Buffer.alloc(0), N: 16, r: 1, p: 1 },
      { pw: randomBytes(100), salt: randomBytes(16), N: 2 ** 15, r: 8, p: 1 }
    ]
    for (const c of cases) {
      const ref = scryptSync(c.pw, c.salt, 32, { N: c.N, r: c.r, p: c.p, maxmem: 128 * 1024 * 1024 })
      const h = v.scrypt(c.pw, c.salt, c.N, c.r, c.p)
      assert.deepEqual(v.sealDirect(h, iv, plain), sealRef(ref), `N=${c.N} r=${c.r} p=${c.p}`)
      v.revoke(h)
    }
  } finally {
    v.close()
  }
})

test('vault KDF refuses out-of-policy parameters and a short Argon2 salt', opts, async () => {
  const v = await VaultClient.launch(EXE)
  try {
    const pw = Buffer.from('x')
    const refused = /status 1/
    assert.throws(() => v.argon2id(pw, randomBytes(16), 1 << 20, 3, 1), refused)
    assert.throws(() => v.argon2id(pw, randomBytes(16), 65536, 11, 1), refused)
    assert.throws(() => v.argon2id(pw, randomBytes(4), 64, 1, 1), refused)
    assert.throws(() => v.scrypt(pw, randomBytes(8), 1000, 8, 1), refused)
    assert.throws(() => v.scrypt(pw, randomBytes(8), 2 ** 20, 8, 1), refused)
    // still alive and authenticated after refusals
    assert.equal(v.ping().protocol, 1)
  } finally {
    v.close()
  }
})
