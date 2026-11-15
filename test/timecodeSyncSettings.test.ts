import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DEFAULT_TIMECODE_SYNC_SETTINGS, dbToLevel, formatTimecodeFrames, levelToDb, parseTimecodeText, loadTimecodeSyncSettings, timecodeSyncActive, validateTimecodeSyncSettings, type TimecodeSyncSettings } from '../src/shared/timecodeSyncSettings'
import { registerTimecodeSyncIpc } from '../src/main/timecodeSyncIpc'

const D = DEFAULT_TIMECODE_SYNC_SETTINGS
const ltc = (over: Partial<TimecodeSyncSettings> = {}): TimecodeSyncSettings => ({ ...D, chase: { ...D.chase }, source: 'ltc', ltcInputChannel: 2, ...over })

test('schema: defaults are valid and Off; out-of-range or foreign values are refused; unknown keys are dropped', () => {
  assert.deepEqual(validateTimecodeSyncSettings(D), D)
  assert.equal(timecodeSyncActive(D), false)
  assert.equal(timecodeSyncActive({ ...D, leader: true }), true)
  assert.equal(timecodeSyncActive({ ...D, mtcLeader: true }), true)
  for (const bad of [
    null, [], 'ltc', { ...D, source: 'smpte' }, { ...D, ltcInputChannel: 64 }, { ...D, leaderChannel: -1 }, { ...D, level: 1.5 }, { ...D, userBits: 2 ** 32 },
    { ...D, mtcInputId: '' }, { ...D, mtcInputId: 'x'.repeat(257) }, { ...D, leader: 'yes' },
    { ...D, chase: { ...D.chase, rate: 6 } }, { ...D, chase: { ...D.chase, resolve: 'warp' } }, { ...D, chase: { ...D.chase, sourceOffsetMs: 5000 } },
    { ...D, chase: { ...D.chase, startOffsetFrames: 1.5 } }, { ...D, chase: { ...D.chase, lockFrames: 0 } }, { ...D, chase: null },
  ]) assert.equal(validateTimecodeSyncSettings(bad), null, JSON.stringify(bad))
  const clean = validateTimecodeSyncSettings({ ...D, extra: 1, chase: { ...D.chase, extra: 2 } }) as unknown as Record<string, unknown>
  assert.equal('extra' in clean, false)
  assert.equal('extra' in (clean['chase'] as Record<string, unknown>), false)
})

test('load: nothing stored = defaults; an older partial value keeps its fields and takes defaults for the rest; corrupt = Off + notice', () => {
  assert.deepEqual(loadTimecodeSyncSettings(null), { settings: D })
  const older = loadTimecodeSyncSettings({ source: 'ltc', ltcInputChannel: 4, chase: { rate: 1 } })
  assert.equal(older.notice, undefined)
  assert.equal(older.settings.source, 'ltc')
  assert.equal(older.settings.ltcInputChannel, 4)
  assert.equal(older.settings.chase.rate, 1)
  assert.equal(older.settings.chase.freewheelFrames, D.chase.freewheelFrames)
  assert.equal(older.settings.mtcLeader, false)
  const corrupt = loadTimecodeSyncSettings({ source: 'ltc', level: 'loud' })
  assert.deepEqual(corrupt.settings, D)
  assert.match(String(corrupt.notice), /reset/)
})

test('timecode text: parse/format round trip, drop-frame numbers that do not exist are refused, level dB mapping', () => {
  assert.equal(parseTimecodeText('01:00:00:00', 2), 90000)
  assert.equal(formatTimecodeFrames(90000, 2), '01:00:00:00')
  assert.equal(formatTimecodeFrames(parseTimecodeText('00:10:00;00', 3)!, 3), '00:10:00;00')
  assert.equal(parseTimecodeText('00:01:00;00', 3), null, '00:01:00;00 is dropped at 29.97 DF')
  assert.equal(parseTimecodeText('00:00:00:25', 2), null)
  assert.equal(parseTimecodeText('24:00:00:00', 5), null)
  assert.equal(parseTimecodeText('1:2:3', 5), null)
  assert.equal(levelToDb(dbToLevel(-12)), -12)
})

function ltcReply(s: Record<string, unknown>) {
  return { frames: [], reader: false, readerChannel: 0, leader: false, leaderChannel: 0, loopback: false, rate: 2, userBits: 0, level: 0.25, offsetFrames: 0, ...s, decoded: 0, dropped: 0, errors: 0, dropouts: 0, leaderRunning: false, leaderFrame: 0, nowHostNs: 1e9 }
}

function rig(opts: { stored?: unknown; service?: boolean; envelope?: boolean } = {}) {
  const handlers = new Map<string, (e: unknown, ...a: unknown[]) => unknown>()
  const requests: Record<string, unknown>[] = []
  const state = { unlocked: true, stored: opts.stored ?? null as unknown, service: opts.service ?? true }
  let applied: Record<string, unknown> = {}
  const raw = (m: Record<string, unknown>) => { requests.push(m); if (m['type'] === 'midiOutputSystem') return { queued: (m['packets'] as unknown[]).length, refused: 0, sent: 0, nowHostNs: 1e9 }; if (m['type'] === 'ltcSet') { const { type: _t, ...rest } = m; applied = { ...applied, ...rest } } return m['type'] === 'midiSyncSet' || m['type'] === 'midiSyncPull' ? { packets: [], enabled: m['on'] !== false, accepted: 0, dropped: 0, nowHostNs: 1e9 } : ltcReply(applied) }
  // The real AudioService answers { type: 'reply', id, ok, result }.
  const service = { request: async (m: Record<string, unknown>) => (opts.envelope ? { type: 'reply', id: 1, ok: true, result: raw(m) } : raw(m)) }
  const reg = registerTimecodeSyncIpc((c, fn) => { handlers.set(c, fn) }, {
    enabled: () => true, unlocked: () => state.unlocked,
    storage: { read: async () => state.stored, write: async v => { state.stored = v } },
    service: () => (state.service ? service : null),
    transport: () => ({ playing: false, samplePosition: 0, sampleRate: 48000, hostTimeNs: 1e9 }),
    apply: () => undefined, intervalMs: 5,
  })
  const call = (c: string, ...a: unknown[]) => handlers.get(c)!(null, ...a) as Promise<any> // eslint-disable-line @typescript-eslint/no-explicit-any
  return { call, requests, state, reg }
}
const wait = (ms: number) => new Promise(r => setTimeout(r, ms))
/** Waits until `cond` holds (5 s cap); the assertion that follows reports the failure if it never does. */
async function until(cond: () => boolean, capMs = 5000): Promise<void> {
  const end = Date.now() + capMs
  while (!cond() && Date.now() < end) await wait(5)
}

test('registration: Off (the default) sends nothing to the service; no service = nothing started', async () => {
  const r = rig()
  const none = rig({ stored: ltc(), service: false })
  try {
    await wait(60)
    assert.equal(r.requests.length, 0)
    assert.equal(none.requests.length, 0)
    assert.equal((await none.call('timecodeSync:status')).running, false)
  } finally { await r.reg.stop(); await none.reg.stop() }
})

test('registration: source LTC starts the reader; back to Off sends ltcSet reader:false leader:false and the pump goes idle', async () => {
  const r = rig()
  try {
    assert.equal((await r.call('timecodeSync:set', ltc({ leader: true, leaderChannel: 5 }))).ok, true)
    await wait(60)
    const set = r.requests.find(m => m['type'] === 'ltcSet')
    assert.equal(set?.['reader'], true)
    assert.equal(set?.['readerChannel'], 2)
    assert.equal(set?.['leader'], true)
    assert.ok(r.requests.some(m => m['type'] === 'ltcPull'))
    assert.equal((await r.call('timecodeSync:status')).running, true)
    assert.equal((r.state.stored as TimecodeSyncSettings).source, 'ltc')
    assert.equal((await r.call('timecodeSync:set', { ...D })).ok, true)
    await wait(40)
    const last = r.requests.filter(m => m['type'] === 'ltcSet').at(-1)!
    assert.deepEqual({ reader: last['reader'], leader: last['leader'] }, { reader: false, leader: false })
    const n = r.requests.length
    await wait(40)
    assert.equal(r.requests.length, n, 'nothing more while Off')
    assert.equal((await r.call('timecodeSync:status')).running, false)
  } finally { await r.reg.stop() }
})

test('registration: AudioReply envelopes from the real service are unwrapped (settings applied once, status from the pull)', async () => {
  const r = rig({ stored: ltc({ leader: true }), envelope: true })
  try {
    await wait(80)
    assert.equal(r.requests.filter(m => m['type'] === 'ltcSet').length, 1, 'applied once, not retried every tick')
    assert.ok(r.requests.some(m => m['type'] === 'ltcPull'))
  } finally { await r.reg.stop() }
})

test('registration: MTC source enables the MIDI sync queue on the chosen input (one consumer)', async () => {
  const r = rig({ stored: { ...ltc(), source: 'mtc', mtcInputId: 'in1' } })
  try {
    await wait(60)
    assert.ok(r.requests.some(m => m['type'] === 'midiSyncSet' && m['deviceId'] === 'in1' && m['on'] === true))
    assert.ok(r.requests.some(m => m['type'] === 'midiSyncPull'))
    assert.equal(r.requests.filter(m => m['type'] === 'ltcSet').at(-1)?.['reader'], false, 'LTC reader stays off for MTC')
  } finally { await r.reg.stop() }
})

test('loopback self-test: only with source LTC + leader; sends ltcSet loopback:true and ends when sync goes Off', async () => {
  const r = rig({ stored: ltc() })
  try {
    await wait(30)
    assert.equal((await r.call('timecodeSync:loopback', true)).ok, false, 'no leader: refused')
    assert.equal((await r.call('timecodeSync:set', ltc({ leader: true }))).ok, true)
    assert.equal((await r.call('timecodeSync:loopback', true)).ok, true)
    await wait(40)
    assert.equal(r.requests.filter(m => m['type'] === 'ltcSet').at(-1)?.['loopback'], true)
    assert.equal((await r.call('timecodeSync:status')).loopback, true)
    await r.call('timecodeSync:set', { ...D })
    await wait(40)
    assert.equal((await r.call('timecodeSync:status')).loopback, false)
  } finally { await r.reg.stop() }
})

test('registration: Send MTC queues a full frame on the chosen output; lock cancels it and sends nothing more', async () => {
  const r = rig({ stored: { ...D, chase: { ...D.chase }, mtcLeader: true, mtcOutputId: 'out-1' }, envelope: true })
  try {
    const mtc = () => r.requests.filter(m => m['type'] === 'midiOutputSystem')
    const fullFrames = () => mtc().flatMap(m => m['packets'] as Array<{ bytes: number[] }>).filter(p => p.bytes.length === 10).length
    // Poll instead of a fixed sleep: under a loaded full-suite run the 5 ms pump timer can fire late (release run saw 0 after 60 ms).
    await until(() => fullFrames() > 0)
    await wait(40)
    assert.ok(mtc().every(m => m['deviceId'] === 'out-1'))
    assert.equal(fullFrames(), 1, 'stopped transport: one full frame')
    assert.equal((await r.call('timecodeSync:status')).mtcSend.outputId, 'out-1')
    r.state.unlocked = false
    // The full frame itself goes out with cancel:true; the lock's cancel is the one with no packets.
    await until(() => { const l = mtc().at(-1); return l?.['cancel'] === true && (l['packets'] as unknown[]).length === 0 })
    const last = mtc().at(-1)!
    assert.deepEqual([last['cancel'], (last['packets'] as unknown[]).length], [true, 0])
    const n = mtc().length
    await wait(40)
    assert.equal(mtc().length, n)
  } finally { await r.reg.stop() }
})

test('registration: lock stops reader/leader, forgets the settings and refuses changes; a hostile value is refused', async () => {
  const r = rig({ stored: ltc() })
  try {
    assert.equal((await r.call('timecodeSync:set', { ...ltc(), level: 9 })).ok, false)
    // Poll instead of a fixed sleep: storage load is async and the 5 ms pump may fire late under a loaded full-suite run
    // (laneb-check FAILED-827ff163a6 saw no reader:true after 60 ms; same file's MTC test already uses until() for that).
    await until(() => r.requests.some(m => m['type'] === 'ltcSet' && m['reader'] === true))
    assert.ok(r.requests.some(m => m['type'] === 'ltcSet' && m['reader'] === true))
    r.state.unlocked = false
    await until(() => {
      const last = r.requests.filter(m => m['type'] === 'ltcSet').at(-1)
      return last?.['reader'] === false && last?.['leader'] === false
    })
    const last = r.requests.filter(m => m['type'] === 'ltcSet').at(-1)!
    assert.deepEqual({ reader: last['reader'], leader: last['leader'] }, { reader: false, leader: false })
    assert.deepEqual((await r.call('timecodeSync:get')).settings, D)
    assert.equal((await r.call('timecodeSync:set', ltc())).ok, false)
    assert.equal((await r.call('timecodeSync:status')).source, 'off')
  } finally { await r.reg.stop() }
})
