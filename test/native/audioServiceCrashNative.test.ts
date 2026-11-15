// PQ-1 cp5: forced crash of the REAL mm-audio-service leaves one content-free native crash record. Skipped if not built.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { devServiceBinaryPath, nativeServiceOptions } from '../../src/main/audioService'
import { filesContainKey, newDumps } from '../vaultDumpScan.test'

const opts = nativeServiceOptions([devServiceBinaryPath(process.cwd())], fs.existsSync)
const skip = opts ? false : 'native binary not built (npm run build:native)'

test('native service: forced crash writes a content-free record into --crash-dir', { skip }, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-crash-secret-name-'))
  try {
    const r = spawnSync(opts!.command, ['--headless', '--test-hooks', '--crash-test', '--crash-dir', dir, '--pipe', '\\\\.\\pipe\\mm-audio-crashtest'], { timeout: 30000, windowsHide: true })
    assert.notEqual(r.status, 0, 'the process must not exit cleanly')
    const files = fs.readdirSync(dir).filter((f) => /^native-crash-\d+-\d+\.txt$/.test(f))
    assert.equal(files.length, 1)
    const text = fs.readFileSync(path.join(dir, files[0]!), 'utf8')
    assert.match(text, /^mm-audio-service native crash \(content-free\)/)
    assert.match(text, /code=0xc0000005/)
    assert.match(text, /at=mm-audio-service\.exe\+0x[0-9a-f]+/)
    assert.ok(!text.includes('secret-name') && !text.includes(os.tmpdir()), 'no path text in the record')
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('native service: real crash holding a planted key leaves no dump anywhere and no key in any new file', { skip }, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-crash-key-'))
  const since = Date.now() - 2000
  try {
    const r = spawnSync(opts!.command, ['--headless', '--test-hooks', '--crash-test', '--crash-dir', dir, '--pipe', '\\\\.\\pipe\\mm-audio-crashkey'], { timeout: 30000, windowsHide: true })
    assert.notEqual(r.status, 0)
    const hex = fs.readFileSync(path.join(dir, 'planted-key.hex'), 'utf8').trim()
    assert.match(hex, /^[0-9a-f]{64}$/)
    const key = Buffer.from(hex, 'hex')
    const local = process.env['LOCALAPPDATA'] ?? ''
    const dirs = [dir, path.dirname(opts!.command), path.join(local, 'CrashDumps'), path.join(local, 'Microsoft', 'Windows', 'WER', 'ReportQueue'), path.join(local, 'Microsoft', 'Windows', 'WER', 'ReportArchive')]
    const dumps = newDumps(dirs, since)
    assert.deepEqual(filesContainKey(dumps, key), [], 'no new dump may contain the planted key')
    // the content-free record is also a new file: it must not hold the key either
    const records = fs.readdirSync(dir).filter((f) => /^native-crash-/.test(f)).map((f) => path.join(dir, f))
    assert.equal(records.length, 1)
    assert.deepEqual(filesContainKey(records, key), [])
    console.log(`dumps found: ${dumps.length}; records: ${records.length}`)
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('native service: --crash-test is refused without --test-hooks (no crash path in product use)', { skip }, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-crash-'))
  try {
    const r = spawnSync(opts!.command, ['--headless', '--crash-test', '--crash-dir', dir, '--pipe', '\\\\.\\pipe\\mm-audio-crashtest2'], { timeout: 30000, windowsHide: true })
    assert.equal(r.status, 2)
    assert.equal(fs.readdirSync(dir).length, 0)
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
