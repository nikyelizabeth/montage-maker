import { test } from 'node:test'
import assert from 'node:assert/strict'
import { MonitorClient } from '../src/main/audio/monitorClient'

function fake(protocolVersion: number) {
  const sent: Record<string, unknown>[] = []
  let ready: (restarted: boolean) => void = () => {}
  const svc = {
    protocolVersion,
    request: async (r: Record<string, unknown>) => { sent.push(r); return { type: 'reply', id: 0, ok: true } },
    addReadyListener: (fn: (restarted: boolean) => void) => { ready = fn; return () => {} },
  }
  return { svc: svc as never, sent, fireReady: (r: boolean) => ready(r) }
}
const settle = () => new Promise((r) => setTimeout(r, 5))

test('armed software-monitor track sends monitorSource with its channels', async () => {
  const f = fake(22)
  const c = new MonitorClient(f.svc)
  c.syncRecording([[0, 1], [2]], [{ armed: true, monitor: 'software' }, { armed: false, monitor: 'off' }])
  await settle()
  assert.deepEqual(f.sent[0], { type: 'monitorSource', source: 0, mode: 'auto', armed: true, inL: 0, inR: 1 })
  assert.deepEqual(f.sent[1], { type: 'monitorSource', source: 1, mode: 'off', armed: false, inL: 2, inR: -1 })
})

test('unchanged setup is not resent; an arm change sends only that source', async () => {
  const f = fake(22)
  const c = new MonitorClient(f.svc)
  c.syncRecording([[0]], [{ armed: false, monitor: 'software' }])
  c.syncRecording([[0]], [{ armed: false, monitor: 'software' }])
  await settle()
  assert.equal(f.sent.length, 1)
  c.syncRecording([[0]], [{ armed: true, monitor: 'software' }])
  await settle()
  assert.equal(f.sent.length, 2)
  assert.deepEqual(f.sent[1], { type: 'monitorSource', source: 0, mode: 'auto', armed: true })
})

test('service restart sends the whole mirror again', async () => {
  const f = fake(22)
  const c = new MonitorClient(f.svc)
  c.syncRecording([[0]], [{ armed: true, monitor: 'software' }])
  await settle()
  f.fireReady(true)
  await settle()
  assert.equal(f.sent.length, 2)
  assert.equal(f.sent[1]!['inL'], 0)
})

test('older service (protocol < 22) or no setup sends nothing', async () => {
  const f = fake(21)
  const c = new MonitorClient(f.svc)
  c.syncRecording([[0]], [{ armed: true, monitor: 'software' }])
  const g = fake(22)
  new MonitorClient(g.svc) // video-only project: never given a setup
  await settle()
  assert.equal(f.sent.length, 0)
  assert.equal(g.sent.length, 0)
})

test('MX-2d: PDC latency of the mapped track goes out as extraFrames, only when it changes', async () => {
  const f = fake(22)
  const c = new MonitorClient(f.svc)
  c.setPathTracks(new Map([[0, 'a']]))
  c.syncRecording([[0], [1]], [{ armed: true, monitor: 'software' }, { armed: true, monitor: 'software' }])
  await settle()
  assert.equal(f.sent.length, 2)
  assert.equal(f.sent[0]!['extraFrames'], undefined, 'no latency known yet: nothing extra sent')
  c.applyPdc({ tracks: [{ track: 'a', latencySamples: 1024 }, { track: 'b', latencySamples: 7 }] })
  await settle()
  assert.equal(f.sent.length, 3, 'only the mapped source is updated')
  assert.deepEqual(f.sent[2], { type: 'monitorSource', source: 0, mode: 'auto', armed: true, extraFrames: 1024 })
  c.applyPdc({ tracks: [{ track: 'a', latencySamples: 1024 }] })
  await settle()
  assert.equal(f.sent.length, 3, 'same figure is not resent')
  c.applyPdc({ tracks: [] }) // plugin removed: back to 0
  await settle()
  assert.equal(f.sent[3]!['extraFrames'], 0)
})

test('a dropped track is silenced', async () => {
  const f = fake(22)
  const c = new MonitorClient(f.svc)
  c.syncRecording([[0], [1]], [{ armed: true, monitor: 'software' }, { armed: true, monitor: 'software' }])
  c.syncRecording([[0]], [{ armed: true, monitor: 'software' }])
  await settle()
  const last = f.sent[f.sent.length - 1]!
  assert.equal(last['source'], 1)
  assert.equal(last['mode'], 'off')
})
