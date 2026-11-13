import { test } from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { mkdirSync, existsSync, utimesSync } from 'node:fs'
import {
  PROTECTED_OPEN_MARKER,
  crashDumpsAllowed,
  createProtectedDumpGuard,
  logProcessGone,
  scrubAfterProtectedRun,
  startDiagnostics
} from '../src/main/crashSetup'

test('crash dumps are local only: start options never upload and name no server', () => {
  const d = mkdtempSync(join(tmpdir(), 'mm-crash-'))
  try {
    const seen: Array<{ uploadToServer: boolean; submitURL: string }> = []
    startDiagnostics({ dataDir: d, roleKind: 'legacy', crash: { start: (o) => void seen.push(o) }, processRef: new EventEmitter() as unknown as NodeJS.Process })
    assert.equal(seen.length, 1)
    assert.equal(seen[0]!.uploadToServer, false)
    assert.equal(seen[0]!.submitURL, '')
  } finally {
    rmSync(d, { recursive: true, force: true })
  }
})

test('protected-unlocked rule: a crash while a protected area was open scrubs dumps from that period at next start', () => {
  const d = mkdtempSync(join(tmpdir(), 'mm-crash-'))
  const dumps = join(d, 'Crashpad')
  try {
    mkdirSync(join(dumps, 'completed'), { recursive: true })
    const old = join(dumps, 'completed', 'before.dmp')
    const during = join(dumps, 'completed', 'during.dmp')
    const duringMeta = join(dumps, 'completed', 'during.meta')
    const other = join(dumps, 'settings.dat')
    for (const f of [old, during, duringMeta, other]) writeFileSync(f, 'x')
    const t0 = 1_700_000_000
    utimesSync(old, t0 - 3600, t0 - 3600) // an hour before the area opened
    for (const f of [during, duringMeta, other]) utimesSync(f, t0 + 60, t0 + 60)
    let clock = t0 * 1000
    const guard = createProtectedDumpGuard(d, () => clock)
    guard(false)
    assert.equal(existsSync(join(d, PROTECTED_OPEN_MARKER)), false, 'nothing unlocked: no marker')
    guard(true)
    assert.equal(existsSync(join(d, PROTECTED_OPEN_MARKER)), true)
    clock += 5000
    guard(true) // no change: the first time is kept
    // process "crashes" here: marker stays; next start:
    assert.equal(scrubAfterProtectedRun(d, dumps), 2)
    assert.equal(existsSync(old), true, 'a dump from before the area opened is kept')
    assert.equal(existsSync(during), false)
    assert.equal(existsSync(duringMeta), false)
    assert.equal(existsSync(other), true, 'only .dmp/.meta files are touched')
    assert.equal(existsSync(join(d, PROTECTED_OPEN_MARKER)), false, 'marker consumed')
    assert.equal(scrubAfterProtectedRun(d, dumps), 0, 'nothing to do without a marker')
  } finally {
    rmSync(d, { recursive: true, force: true })
  }
})

test('locking every protected area clears the marker, so nothing is scrubbed later', () => {
  const d = mkdtempSync(join(tmpdir(), 'mm-crash-'))
  try {
    const guard = createProtectedDumpGuard(d)
    guard(true)
    guard(false)
    assert.equal(existsSync(join(d, PROTECTED_OPEN_MARKER)), false)
    assert.equal(scrubAfterProtectedRun(d, join(d, 'none')), 0)
  } finally {
    rmSync(d, { recursive: true, force: true })
  }
})

test('a garbled marker scrubs everything (safe side) and is removed', () => {
  const d = mkdtempSync(join(tmpdir(), 'mm-crash-'))
  try {
    mkdirSync(join(d, 'dumps'))
    writeFileSync(join(d, 'dumps', 'a.dmp'), 'x')
    writeFileSync(join(d, PROTECTED_OPEN_MARKER), '{not json')
    assert.equal(scrubAfterProtectedRun(d, join(d, 'dumps')), 1)
    assert.equal(existsSync(join(d, PROTECTED_OPEN_MARKER)), false)
  } finally {
    rmSync(d, { recursive: true, force: true })
  }
})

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
