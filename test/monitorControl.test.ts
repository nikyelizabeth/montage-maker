import { test } from 'node:test'
import assert from 'node:assert/strict'
import { MonitorControl, applyMonitorPatch, cleanMonitorPatch, defaultMonitorState, monitorRequests, parseMonitorStatus } from '../src/main/audio/monitorControl'
import { validateMonitorRequest } from '../src/shared/monitorProtocol'
import { monitorSoloMode, onMonitorSoloMode, registerMonitorControl, resetMonitorBridge, setMonitorSoloActive } from '../src/main/audio/monitorBridge'

function fake(protocolVersion: number) {
  const sent: Record<string, unknown>[] = []
  let ready: (restarted: boolean) => void = () => {}
  const svc = {
    protocolVersion,
    request: async (r: Record<string, unknown>) => { sent.push(r); return r['type'] === 'monitorStatus' || r['type'] === 'monitorTalkback' ? { type: 'reply', id: 0, ok: true, active: true, talkback: r['action'] === 'press', feedback: false, latency: { totalMs: 7.5 }, warnings: [] } : { type: 'reply', id: 0, ok: true } },
    addReadyListener: (fn: (restarted: boolean) => void) => { ready = fn; return () => {} },
  }
  return { svc: svc as never, sent, fireReady: (r: boolean) => ready(r) }
}

test('default state: every request passes the shared validator; cue limiter on, cues silent, talkback off, feedback auto-mute on', () => {
  const s = defaultMonitorState()
  const reqs = monitorRequests(s)
  for (const r of reqs) assert.equal(validateMonitorRequest({ ...r, id: 0 } as Record<string, unknown>), null, JSON.stringify(r))
  const cue0 = reqs.find((r) => r.type === 'monitorCue' && r.cue === 0) as Record<string, unknown>
  assert.equal(cue0['limiter'], true)
  assert.equal(cue0['outL'], -1)
  assert.deepEqual(reqs[0], { type: 'monitorSection', gain: 1, mono: false, autoMute: true })
  assert.equal((reqs.at(-1) as Record<string, unknown>)['input'], -1)
})

test('cleanMonitorPatch drops unknown fields, clamps numbers, refuses a bad cue index and half output pairs', () => {
  assert.equal(cleanMonitorPatch(null), null)
  assert.equal(cleanMonitorPatch({ cue: { index: 9 } }), null)
  const p = cleanMonitorPatch({ evil: 1, section: { dim: true, dimDb: -500, speakers: 'x', trimDb: { main: 99 } }, cue: { index: 1, outL: 2, outR: -1, levelDb: 3, limiter: false }, talkback: { cues: [1, 1, 7, 0], latch: 'yes' } })!
  assert.deepEqual(p.section, { dim: true, dimDb: -60, trimDb: { main: 12 } })
  assert.deepEqual(p.cue, { index: 1, levelDb: 3, limiter: false })
  assert.deepEqual(p.talkback, { cues: [0, 1] })
  assert.equal('evil' in p, false)
})

test('dim, mute and mono resolve into the monitorSection request; solo active keeps gain', () => {
  let s = applyMonitorPatch(defaultMonitorState(), { section: { dim: true, monoCheck: true } })
  const r = monitorRequests(s)[0] as Record<string, unknown>
  assert.ok(Math.abs((r['gain'] as number) - 0.1) < 1e-9)
  assert.equal(r['mono'], true)
  s = applyMonitorPatch(s, { section: { mute: true } })
  assert.equal((monitorRequests(s)[0] as Record<string, unknown>)['gain'], 0)
})

test('client sends only changes, nothing below protocol 22, and everything again after a restart', async () => {
  const old = fake(21)
  const c0 = new MonitorControl(old.svc)
  await c0.update({ section: { dim: true } })
  assert.equal(old.sent.length, 0)

  const f = fake(22)
  const c = new MonitorControl(f.svc)
  f.fireReady(false)
  await c.update({})
  const first = f.sent.length
  assert.equal(first, 6) // section + 4 cues + talkback config
  await c.update({ cue: { index: 2, mute: true } })
  assert.equal(f.sent.length, first + 1)
  assert.deepEqual({ ...f.sent.at(-1), outL: undefined, outR: undefined, level: undefined, limiter: undefined, ceilingDb: undefined }, { type: 'monitorCue', cue: 2, mute: true, outL: undefined, outR: undefined, level: undefined, limiter: undefined, ceilingDb: undefined })
  f.fireReady(true)
  await c.update({})
  assert.equal(f.sent.length, first + 1 + 6)

  // R12b-monitoring: a protocol 37 service also gets the selected speaker set; a speaker change sends only that request
  const g = fake(37)
  const c37 = new MonitorControl(g.svc)
  g.fireReady(false)
  await c37.update({})
  assert.equal(g.sent.length, 7)
  assert.ok(g.sent.some((r) => r['type'] === 'monitorSpeakers'))
  await c37.update({ speakerMap: { set: 'main', sub: { out: 2 }, bassManagement: true } })
  assert.equal(g.sent.length, 8)
  assert.deepEqual(g.sent.at(-1)?.['outs'], [0, 1, 2])
})

test('talkback: nothing without an input; momentary follows press/release; latch toggles on press', async () => {
  const f = fake(22)
  const c = new MonitorControl(f.svc)
  assert.equal(await c.talkback('press'), null)
  await c.update({ talkback: { input: 1, cues: [0] } })
  const st = await c.talkback('press')
  assert.equal(st?.talkback, true)
  assert.equal(c.state.talkbackOn, true)
  await c.talkback('release')
  assert.equal(c.state.talkbackOn, false)
  await c.update({ talkback: { latch: true } })
  await c.talkback('press'); await c.talkback('release')
  assert.equal(c.state.talkbackOn, true)
  await c.talkback('press')
  assert.equal(c.state.talkbackOn, false)
})

test('clearFeedback sends a pure feedback request; the bridge forwards AFL/PFL solo activity', async () => {
  const f = fake(22)
  const c = new MonitorControl(f.svc)
  await c.clearFeedback()
  assert.deepEqual(f.sent.at(-1), { type: 'monitorSection', clearFeedback: true })
  resetMonitorBridge()
  setMonitorSoloActive(true)
  registerMonitorControl(c)
  await c.update({})
  assert.equal(c.state.soloActive, true)
  resetMonitorBridge()
})

test('cue sends: a send patch adds/updates one source, goes out as monitorSend (post by default, -60 dB = silent)', async () => {
  assert.equal(cleanMonitorPatch({ cue: { index: 0, send: { source: 40 } } }), null)
  const f = fake(22)
  const c = new MonitorControl(f.svc)
  await c.update({})
  const base = f.sent.length
  await c.update(cleanMonitorPatch({ cue: { index: 1, send: { source: 2, levelDb: 0 } } })!)
  assert.deepEqual(f.sent.at(-1), { type: 'monitorSend', cue: 1, source: 2, level: 1, post: true, mute: false })
  await c.update(cleanMonitorPatch({ cue: { index: 1, send: { source: 2, pre: true, levelDb: -80 } } })!)
  assert.deepEqual(f.sent.at(-1), { type: 'monitorSend', cue: 1, source: 2, level: 0, post: false, mute: false })
  assert.equal(f.sent.length, base + 2)
  assert.equal(c.state.cues[1]!.sends.length, 1)
  for (const r of monitorRequests(c.state)) assert.equal(validateMonitorRequest({ ...r, id: 0 } as Record<string, unknown>), null)
})

test('MX2j solo mode: in place by default, cleaned (bad values dropped), applied, sends no engine request, reaches the playback bridge', async () => {
  resetMonitorBridge()
  const d = defaultMonitorState()
  assert.equal(d.soloMode, 'in-place')
  assert.equal(d.soloExclusive, false)
  assert.deepEqual(cleanMonitorPatch({ soloMode: 'afl', soloExclusive: true }), { soloMode: 'afl', soloExclusive: true })
  assert.deepEqual(cleanMonitorPatch({ soloMode: 'solo-in-front', soloExclusive: 'yes' }), {})
  const s = applyMonitorPatch(d, { soloMode: 'pfl', soloExclusive: true })
  assert.equal(s.soloMode, 'pfl')
  assert.equal(s.soloExclusive, true)
  assert.equal(d.soloMode, 'in-place') // pure
  assert.deepEqual(monitorRequests(s), monitorRequests(d)) // a playback setting, not a monitor-section request
  const seen: string[] = []
  onMonitorSoloMode((m) => seen.push(m))
  const f = fake(22)
  const c = new MonitorControl(f.svc)
  await c.update({})
  const base = f.sent.length
  await c.update({ soloMode: 'afl' })
  await c.update({ soloMode: 'afl', soloExclusive: true })
  assert.equal(f.sent.length, base)
  assert.deepEqual(seen, ['afl'])
  assert.equal(monitorSoloMode(), 'afl')
  // a new control (service replaced) carries the state over and re-announces it
  resetMonitorBridge()
  registerMonitorControl(new MonitorControl(fake(22).svc, c.state))
  assert.equal(monitorSoloMode(), 'afl')
  resetMonitorBridge()
})

test('parseMonitorStatus keeps numbers, flags and bounded warnings only', () => {
  assert.equal(parseMonitorStatus({ ok: false }), null)
  const v = parseMonitorStatus({ ok: true, active: true, feedback: true, latency: { totalMs: 4 }, warnings: ['a', 3, 'x'.repeat(400)] })
  assert.deepEqual(v, { active: true, talkback: false, feedback: true, latencyMs: 4, warnings: ['a'] })
})
