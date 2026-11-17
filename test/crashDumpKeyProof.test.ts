import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { WER_EXCLUDED_KEY, crashDumpsAllowed, excludeFromWer, markProtectedOpen, scrubAfterProtectedRun } from '../src/main/crashSetup'
import { filesContainKey, newDumps } from './vaultDumpScan.test'

test('unlocked protected run: dump with a planted key is gone after the next start, scanner finds none', () => {
  const d = mkdtempSync(join(tmpdir(), 'mm-dumpproof-'))
  try {
    const dumps = join(d, 'Crashpad', 'completed')
    mkdirSync(dumps, { recursive: true })
    const since = Date.now() - 1000
    const key = randomBytes(32)
    markProtectedOpen(d, Date.now())
    // what each process type's crash would leave behind: a dump holding the key
    for (const proc of ['main', 'renderer', 'audio-service', 'plugin-host', 'ffmpeg-wrapper']) {
      writeFileSync(join(dumps, `${proc}.dmp`), Buffer.concat([randomBytes(64), key, randomBytes(64)]))
    }
    assert.equal(filesContainKey(newDumps([d], since), key).length, 5, 'precondition: the scanner sees the key')
    assert.equal(scrubAfterProtectedRun(d, join(d, 'Crashpad')), 5)
    assert.deepEqual(filesContainKey(newDumps([d], since), key), [])
  } finally {
    rmSync(d, { recursive: true, force: true })
  }
})

test('vault folders and profile processes never write native dumps at all', () => {
  const d = mkdtempSync(join(tmpdir(), 'mm-dumpproof-'))
  try {
    writeFileSync(join(d, 'vault.json'), '{}')
    assert.equal(crashDumpsAllowed(d, 'legacy'), false)
    assert.equal(crashDumpsAllowed(mkdtempSync(join(tmpdir(), 'mm-dumpproof2-')), 'profile'), false)
  } finally {
    rmSync(d, { recursive: true, force: true })
  }
})

const win = { skip: process.platform === 'win32' ? false : 'Windows registry only' }

test('excludeFromWer writes the HKCU ExcludedApplications value (read back with reg query)', win, () => {
  const name = `mm-vault-test-${process.pid}.exe`
  try {
    assert.equal(excludeFromWer(name), true)
    const out = execFileSync('reg.exe', ['query', WER_EXCLUDED_KEY, '/v', name], { encoding: 'utf8', windowsHide: true })
    assert.match(out, /REG_DWORD\s+0x1/)
  } finally {
    try { execFileSync('reg.exe', ['delete', WER_EXCLUDED_KEY, '/v', name, '/f'], { stdio: 'ignore', windowsHide: true }) } catch { /* not written */ }
  }
})

test('excludeFromWer rejects odd names and reports registry failure', () => {
  assert.equal(excludeFromWer('..\\evil.exe'), false)
  assert.equal(excludeFromWer('mm-vault.exe', () => { throw new Error('denied') }), process.platform === 'win32' ? false : false)
})
