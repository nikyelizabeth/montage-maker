import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { electronSealer, safeStorageProblem, setDataDir, setSealer, sealerProblem, type SafeStorageLike } from '../src/main/platform'
import { CLOUD_FILE, saveCloudKey } from '../src/main/ai/cloud'
import { __resetForTests, initSecurity, setPrimary } from '../src/main/security'

const CFG = { provider: 'openai-compatible', baseUrl: 'https://api.example.com/v1', model: 'gpt-x' }
const KEY ='sk-test-0123456789abcdefghijklmnop'
const mock = (available: boolean, backend?: string): SafeStorageLike & { encryptString: (t: string) => Buffer; decryptString: (b: Buffer) => string } => ({
  isEncryptionAvailable: () => available,
  ...(backend === undefined ? {} : { getSelectedStorageBackend: () => backend }),
  encryptString: (t) => Buffer.from(t, 'utf8').reverse(),
  decryptString: (b) => Buffer.from(b).reverse().toString('utf8')
})

test('Linux: keyring backends are accepted, basic_text / unknown / unavailable are refused with a keyring message', () => {
  for (const b of ['gnome_libsecret', 'kwallet', 'kwallet5', 'kwallet6']) assert.equal(safeStorageProblem(mock(true, b), 'linux'), null, b)
  for (const b of ['basic_text', 'unknown']) assert.match(safeStorageProblem(mock(true, b), 'linux') ?? '', /GNOME Keyring or KWallet/, b)
  assert.match(safeStorageProblem(mock(false, 'gnome_libsecret'), 'linux') ?? '', /GNOME Keyring or KWallet/)
  assert.match(safeStorageProblem(mock(true), 'linux') ?? '', /GNOME Keyring or KWallet/)
  assert.match(safeStorageProblem({ isEncryptionAvailable: () => { throw new Error('x') } }, 'linux') ?? '', /keyring/)
})

test('Windows and macOS: only isEncryptionAvailable matters', () => {
  for (const p of ['win32', 'darwin']) {
    assert.equal(safeStorageProblem(mock(true), p), null)
    assert.equal(safeStorageProblem(mock(true, 'basic_text'), p), null)
    assert.match(safeStorageProblem(mock(false), p) ?? '', /not available/)
  }
})

const dirs: string[] = []
const tmp = (): string => {
  const d = mkdtempSync(path.join(os.tmpdir(), 'mm-ssg-'))
  dirs.push(d)
  return d
}
test.after(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })))
const files = (d: string): string[] => readdirSync(d).filter((f) => statSync(path.join(d, f)).isFile())

test('AI key: refused on every bad backend with nothing written; sealed (not plain) on a keyring', async () => {
  for (const [ok, backend] of [[true, 'basic_text'], [false, 'gnome_libsecret'], [true, 'unknown']] as const) {
    const d = tmp()
    setDataDir(d)
    setSealer(electronSealer(mock(ok, backend), 'linux'))
    assert.ok(sealerProblem())
    const r = await saveCloudKey(CFG, KEY)
    assert.equal(r.ok, false, backend)
    if (!r.ok) assert.match(r.error, /keyring/)
    assert.deepEqual(files(d), [], 'no file written')
  }
  const d = tmp()
  setDataDir(d)
  setSealer(electronSealer(mock(true, 'kwallet6'), 'linux'))
  assert.equal(sealerProblem(), null)
  const r = await saveCloudKey(CFG, KEY)
  assert.equal(r.ok, true)
  assert.ok(!readFileSync(path.join(d, CLOUD_FILE)).toString('utf8').includes(KEY))
})

test('protected profiles: creating and unlocking are refused without a real keyring; no plaintext or vault written', async () => {
  const d = tmp()
  setDataDir(d)
  setSealer(electronSealer(mock(true, 'basic_text'), 'linux'))
  __resetForTests()
  initSecurity({ onChange: () => {}, onWipe: async () => {}, encryptAll: async () => {}, decryptAll: async () => {} })
  const r = await setPrimary('', 'password', 'Correct-horse-battery-9')
  assert.equal(r.ok, false)
  assert.match(r.error ?? '', /keyring/)
  for (const f of files(d)) assert.ok(!readFileSync(path.join(d, f)).toString('utf8').includes('Correct-horse'), f)
  setSealer(null)
})
