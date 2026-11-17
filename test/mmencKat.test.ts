import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { JsCryptoBackend, installCryptoBackend } from '../src/main/vault/cryptoBackend'
import { VaultCryptoBackend } from '../src/main/vault/vaultBackend'
import { encryptChunked, decryptChunked } from '../src/main/chunked'
import { encryptBuffer, decryptBuffer } from '../src/main/crypto'
import { VaultClient } from '../src/main/vaultClient'

// Known-answer corpus: files sealed once by the shipped JS code and committed. Both backends must keep
// opening them forever, so a format or backend change that breaks existing user data fails here.
// Generated once when the fixture is missing; adding a case appends with MM_KAT_GEN=1 (never overwrites entries).
const FIXTURE = path.resolve('test/fixtures/mmenc-kat.json')
const KEY = Buffer.from('000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f', 'hex')
const DOM = Buffer.from('a0a1a2a3a4a5a6a7a8a9aaabacadaeaf', 'hex')

const plainOf = (len: number): Buffer => {
  const b = Buffer.alloc(len)
  for (let i = 0; i < len; i++) b[i] = (i * 31 + (i >> 8)) & 0xff
  return b
}
const sha = (b: Buffer): string => createHash('sha256').update(b).digest('hex')

interface Entry { name: string; format: 'mmenc2' | 'mmenc1'; plainLen: number; plainSha: string; fileHex: string }
const CASES: Array<{ name: string; format: Entry['format']; plainLen: number; chunkLog2?: number }> = [
  { name: 'mmenc2-empty', format: 'mmenc2', plainLen: 0 },
  { name: 'mmenc2-one-byte', format: 'mmenc2', plainLen: 1 },
  { name: 'mmenc2-multi-chunk-short-tail', format: 'mmenc2', plainLen: 5 * 4096 + 77, chunkLog2: 12 },
  { name: 'mmenc2-exact-chunks', format: 'mmenc2', plainLen: 3 * 4096, chunkLog2: 12 },
  { name: 'mmenc1-small', format: 'mmenc1', plainLen: 1000 },
]

function load(): Entry[] {
  return existsSync(FIXTURE) ? (JSON.parse(readFileSync(FIXTURE, 'utf8')) as Entry[]) : []
}

if (process.env.MM_KAT_GEN === '1' || !existsSync(FIXTURE)) {
  test('generate KAT corpus (only when the fixture is missing or MM_KAT_GEN=1)', () => {
    const have = load()
    for (const c of CASES) {
      if (have.some((e) => e.name === c.name)) continue
      const plain = plainOf(c.plainLen)
      const file = c.format === 'mmenc2' ? encryptChunked(KEY, DOM, plain, c.chunkLog2) : encryptBuffer(KEY, plain)
      have.push({ name: c.name, format: c.format, plainLen: c.plainLen, plainSha: sha(plain), fileHex: file.toString('hex') })
    }
    mkdirSync(path.dirname(FIXTURE), { recursive: true })
    writeFileSync(FIXTURE, JSON.stringify(have, null, 1) + '\n')
  })
}

const EXE = path.resolve('native/vault/build/Release/mm-vault.exe')
const vaultOpts = { skip: process.platform === 'win32' && existsSync(EXE) ? false : 'mm-vault.exe not built (npm run build:vault)' }

function openAll(entries: Entry[], open: (e: Entry, file: Buffer) => Buffer): void {
  for (const e of entries) {
    const plain = open(e, Buffer.from(e.fileHex, 'hex'))
    assert.equal(plain.length, e.plainLen, e.name)
    assert.equal(sha(plain), e.plainSha, e.name)
    assert.deepEqual(plain, plainOf(e.plainLen), e.name)
  }
}

test('KAT corpus covers every case and opens with raw-key JS code', () => {
  const entries = load()
  assert.deepEqual(entries.map((e) => e.name).sort(), CASES.map((c) => c.name).sort(), 'fixture out of sync (MM_KAT_GEN=1)')
  openAll(entries, (e, f) => (e.format === 'mmenc2' ? decryptChunked(KEY, f) : decryptBuffer(KEY, f)))
})

test('KAT corpus opens through JsCryptoBackend handles', () => {
  const jb = new JsCryptoBackend()
  const h = jb.adopt(DOM.toString('hex'), Buffer.from(KEY))
  installCryptoBackend(jb)
  try {
    openAll(load(), (e, f) => (e.format === 'mmenc2' ? decryptChunked(h, f) : decryptBuffer(h, f)))
  } finally {
    jb.revoke(DOM.toString('hex'))
  }
})

test('KAT corpus opens through the vault backend and a flipped bit is refused', vaultOpts, async () => {
  const v = await VaultClient.launch(EXE)
  try {
    const vb = new VaultCryptoBackend(v)
    const h = vb.adopt(DOM.toString('hex'), Buffer.from(KEY))
    installCryptoBackend(vb)
    try {
      const entries = load()
      openAll(entries, (e, f) => (e.format === 'mmenc2' ? decryptChunked(h, f) : decryptBuffer(h, f)))
      for (const e of entries.filter((x) => x.plainLen > 0)) {
        const bad = Buffer.from(e.fileHex, 'hex')
        bad[bad.length - 3] ^= 1
        assert.throws(() => (e.format === 'mmenc2' ? decryptChunked(h, bad) : decryptBuffer(h, bad)), e.name)
      }
    } finally {
      vb.revoke(DOM.toString('hex'))
    }
  } finally {
    v.close()
  }
})
