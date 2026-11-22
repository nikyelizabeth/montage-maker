/**
 * BC-markers-schedule / SF-28: fake-clock schedule fixtures (DST, miss, lock, duplicate, auth, cancel, store).
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import {
  applyScheduleDecision,
  decideScheduleFire,
  emptyLiveScheduleDoc,
  newLiveExecutionId,
  parseLiveScheduleDoc,
  upsertLiveScheduleEntry,
  zonedLocalToUtcMs,
  type LiveScheduleEntry
} from '../src/shared/live/schedule'
import { LiveScheduleHost, type LiveScheduleTimerHandle } from '../src/main/liveScheduleHost'
import { loadLiveSchedule, saveLiveSchedule } from '../src/main/liveScheduleStore'
import type { BufferKey } from '../src/main/crypto'

function clock(start = 1_700_000_000_000) {
  let t = start
  return { now: () => t, tick: (ms: number) => { t += ms }, set: (ms: number) => { t = ms } }
}

function entry(partial: Partial<LiveScheduleEntry> & Pick<LiveScheduleEntry, 'atMs'>): LiveScheduleEntry {
  return {
    id: partial.id ?? 's1',
    executionId: partial.executionId ?? 'ex-1',
    name: partial.name ?? 'Show',
    kind: partial.kind ?? 'stream',
    atMs: partial.atMs,
    timeZone: partial.timeZone ?? 'UTC',
    profileId: partial.profileId ?? 'main',
    serverUrl: partial.serverUrl ?? 'rtmps://ingest.example/live',
    consent: true,
    missedRunPolicy: partial.missedRunPolicy ?? 'skip',
    status: partial.status ?? 'scheduled',
    cancelled: partial.cancelled ?? false,
    graceMs: partial.graceMs ?? 5 * 60 * 1000
  }
}

const plainCrypto = { encrypted: () => false, key: () => null as BufferKey | null }

test('fake-clock-dst-spring-forward: gap local time yields null; a real instant fires once', () => {
  // US Pacific 2024-03-10 02:30 does not exist (spring forward).
  const gap = zonedLocalToUtcMs({ year: 2024, month: 3, day: 10, hour: 2, minute: 30 }, 'America/Los_Angeles')
  assert.equal(gap, null)
  const ok = zonedLocalToUtcMs({ year: 2024, month: 3, day: 10, hour: 3, minute: 0 }, 'America/Los_Angeles')
  assert.ok(ok !== null)
  const e = entry({ atMs: ok!, timeZone: 'America/Los_Angeles', executionId: 'ex-dst-spring' })
  const before = decideScheduleFire(e, ok! - 1, { locked: false, hasCredential: true, alreadyAttempted: false })
  assert.equal(before.action, 'wait')
  const fire = decideScheduleFire(e, ok!, { locked: false, hasCredential: true, alreadyAttempted: false })
  assert.equal(fire.action, 'fire')
  assert.equal(fire.action === 'fire' && fire.executionId, 'ex-dst-spring')
  const again = decideScheduleFire(applyScheduleDecision(e, fire), ok! + 1000, {
    locked: false, hasCredential: true, alreadyAttempted: true
  })
  assert.equal(again.action, 'noop')
})

test('fake-clock-dst-fall-back: repeated civil hour maps once; no duplicate fire for one executionId', async () => {
  // 2024-11-03 01:30 America/Los_Angeles is ambiguous; helper picks the earlier occurrence.
  const first = zonedLocalToUtcMs({ year: 2024, month: 11, day: 3, hour: 1, minute: 30 }, 'America/Los_Angeles')
  assert.ok(first !== null)
  const e = entry({ atMs: first!, timeZone: 'America/Los_Angeles', executionId: 'ex-dst-fall' })
  const k = clock(first! - 1000)
  const fires: string[] = []
  const host = new LiveScheduleHost({
    now: k.now,
    setTimer: () => ({}) as LiveScheduleTimerHandle,
    clearTimer: () => undefined,
    isLocked: () => false,
    hasCredential: () => true,
    onFire: async (ent) => { fires.push(ent.executionId) }
  })
  host.load({ ...emptyLiveScheduleDoc(k.now()), entries: [e] })
  k.tick(1000)
  await host.tickNow()
  // Second evaluate after the repeated hour must not fire again.
  k.tick(3_600_000)
  await host.tickNow()
  assert.deepEqual(fires, ['ex-dst-fall'])
})

test('sleep-wake-missed-run: past grace → explicit missed, never a catch-up fire', async () => {
  const k = clock()
  const e = entry({ atMs: k.now() - 10 * 60 * 1000, graceMs: 60_000, missedRunPolicy: 'skip', executionId: 'ex-miss' })
  const fires: string[] = []
  const host = new LiveScheduleHost({
    now: k.now,
    isLocked: () => false,
    hasCredential: () => true,
    onFire: async (ent) => { fires.push(ent.executionId) }
  })
  host.load({ ...emptyLiveScheduleDoc(), entries: [e] })
  const { decisions } = await host.tickNow()
  assert.equal(decisions[0]?.action, 'missed')
  assert.equal(fires.length, 0)
  assert.equal(host.snapshot().entries[0]?.status, 'missed')
})

test('restart-rearm-from-store + duplicate-execution-id', () => {
  const doc = emptyLiveScheduleDoc()
  const a = entry({ id: 'a', executionId: 'ex-dup', atMs: Date.now() + 60_000 })
  const once = upsertLiveScheduleEntry(doc, a, Date.now())
  assert.ok(!('error' in once))
  const twice = upsertLiveScheduleEntry(once, entry({ id: 'b', executionId: 'ex-dup', atMs: Date.now() + 120_000 }), Date.now())
  assert.ok('error' in twice)
  assert.match(twice.error, /execution id/i)
})

test('expired-auth-refuse + lock-refuse-silent', () => {
  const e = entry({ atMs: Date.now() - 1000, executionId: 'ex-auth' })
  const noKey = decideScheduleFire(e, Date.now(), { locked: false, hasCredential: false, alreadyAttempted: false })
  assert.equal(noKey.action, 'refuse')
  assert.match(noKey.action === 'refuse' ? noKey.reason : '', /stream key|expired/i)
  const locked = decideScheduleFire(e, Date.now(), { locked: true, hasCredential: true, alreadyAttempted: false })
  assert.equal(locked.action, 'refuse')
  assert.match(locked.action === 'refuse' ? locked.reason : '', /locked/i)
})

test('cancel-before-fire-zero', async () => {
  const k = clock()
  const e = entry({ atMs: k.now() + 10_000, executionId: 'ex-cancel' })
  let fires = 0
  const host = new LiveScheduleHost({
    now: k.now,
    isLocked: () => false,
    hasCredential: () => true,
    onFire: async () => { fires++ }
  })
  host.load({ ...emptyLiveScheduleDoc(k.now()), entries: [e] })
  host.cancel('s1')
  k.tick(20_000)
  await host.tickNow()
  assert.equal(fires, 0)
  assert.equal(host.snapshot().entries[0]?.status, 'cancelled')
})

test('atomic-backup-newer-refusal', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'mm-livesched-'))
  const doc = {
    ...emptyLiveScheduleDoc(1000),
    revision: 1,
    entries: [entry({ atMs: 2000, executionId: newLiveExecutionId() })]
  }
  const saved = await saveLiveSchedule(dir, plainCrypto, doc, 0, 1000)
  assert.equal(saved.ok, true)
  const newer = { ...doc, revision: 5, updatedAt: 2000, entries: doc.entries }
  await writeFile(path.join(dir, 'liveschedule.json'), JSON.stringify(newer), 'utf8')
  const refused = await saveLiveSchedule(dir, plainCrypto, { ...doc, revision: 2 }, 1, 3000)
  assert.equal(refused.ok, false)
  if (!refused.ok) assert.equal(refused.refused, 'newer-revision')
  const onDisk = JSON.parse(await readFile(path.join(dir, 'liveschedule.json'), 'utf8')) as { revision: number }
  assert.equal(onDisk.revision, 5)
  const loaded = await loadLiveSchedule(dir, plainCrypto)
  assert.equal(loaded.state, 'ok')
  assert.equal(loaded.doc.revision, 5)
  const parsed = parseLiveScheduleDoc({ ...newer, formatVersion: 99 })
  assert.deepEqual(parsed, { refused: 'newer-format' })
})

test('host fires exactly once with userInitiated true', async () => {
  const k = clock()
  const e = entry({ atMs: k.now() + 5_000, executionId: 'ex-once' })
  const seen: Array<{ id: string; userInitiated: boolean }> = []
  const host = new LiveScheduleHost({
    now: k.now,
    isLocked: () => false,
    hasCredential: () => true,
    onFire: async (ent, d) => { seen.push({ id: ent.executionId, userInitiated: d.userInitiated }) }
  })
  host.load({ ...emptyLiveScheduleDoc(k.now()), entries: [e] })
  k.tick(5_000)
  await host.tickNow()
  await host.tickNow()
  assert.deepEqual(seen, [{ id: 'ex-once', userInitiated: true }])
  assert.equal(host.snapshot().entries[0]?.status, 'fired')
})
