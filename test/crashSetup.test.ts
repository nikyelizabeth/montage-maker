import { test } from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { crashDumpsAllowed, logProcessGone, startDiagnostics } from '../src/main/crashSetup'

test('native dumps only for an ordinary data folder (no vault, legacy role)', () => {
  const d = mkdtempSync(join(tmpdir(), 'mm-crash-'))
  try {
    assert.equal(crashDumpsAllowed(d, 'legacy'), true)
    assert.equal(crashDumpsAllowed(d, 'profile'), false)
    writeFileSync(join(d, 'vault.json'), '{}')
    assert.equal(crashDumpsAllowed(d, 'legacy'), false)
  } finally {
    rmSync(d, { recursive: true, force: true })
  }
})

test('startDiagnostics: never uploads, logs uncaught errors and process-gone content-free', () => {
  const d = mkdtempSync(join(tmpdir(), 'mm-crash-'))
  try {
    const started: Array<{ uploadToServer: boolean }> = []
    const fakeProc = new EventEmitter() as unknown as NodeJS.Process
    startDiagnostics({ dataDir: d, roleKind: 'legacy', crash: { start: (o) => void started.push(o) }, processRef: fakeProc })
    assert.deepEqual(started.map((s) => s.uploadToServer), [false])
    fakeProc.emit('uncaughtException', new Error('bad C:\\Users\\Nick\\a.mp4 token=abc'))
    fakeProc.emit('unhandledRejection', 'nope')
    logProcessGone('renderer', { reason: 'crashed', exitCode: 5 })
    const log = readFileSync(join(d, 'logs', 'mirage.log'), 'utf8')
    assert.match(log, /uncaught-exception/)
    assert.match(log, /unhandled-rejection/)
    assert.match(log, /"reason":"crashed"/)
    assert.ok(!log.includes('Nick') && !log.includes('token=abc'), log)
    // A protected folder: no native dump at all.
    writeFileSync(join(d, 'vault.json'), '{}')
    const started2: unknown[] = []
    startDiagnostics({ dataDir: d, roleKind: 'legacy', crash: { start: (o) => void started2.push(o) }, processRef: new EventEmitter() as unknown as NodeJS.Process })
    assert.equal(started2.length, 0)
  } finally {
    rmSync(d, { recursive: true, force: true })
  }
})
