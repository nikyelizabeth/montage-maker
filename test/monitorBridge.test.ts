import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { MonitorClient } from '../src/main/audio/monitorClient'
import { monitorPdcNotice, registerMonitorClient, resetMonitorBridge, setMonitorPathTracks } from '../src/main/audio/monitorBridge'

function fake() {
  const sent: Record<string, unknown>[] = []
  const svc = {
    protocolVersion: 22,
    request: async (r: Record<string, unknown>) => { sent.push(r); return { type: 'reply', id: 0, ok: true } },
    addReadyListener: () => () => {},
  }
  return { svc: svc as never, sent }
}
const settle = () => new Promise((r) => setTimeout(r, 5))
const notice = (latencySamples: number) => ({ tracks: [{ track: 't1', latencySamples }] })

beforeEach(() => resetMonitorBridge())

test('a pdc notice reaches MonitorClient.applyPdc and becomes extraFrames for the mapped source', async () => {
  const f = fake()
  const c = new MonitorClient(f.svc)
  registerMonitorClient(c)
  setMonitorPathTracks(new Map([[0, 't1']]))
  c.syncRecording([[0]], [{ armed: true, monitor: 'software' }])
  await settle()
  f.sent.length = 0
  monitorPdcNotice(notice(480))
  await settle()
  assert.equal(f.sent.length, 1)
  assert.equal(f.sent[0]!['source'], 0)
  assert.equal(f.sent[0]!['extraFrames'], 480)
})

test('a client registered after the first notice still gets the latest figures', async () => {
  const f = fake()
  monitorPdcNotice(notice(96))
  setMonitorPathTracks(new Map([[0, 't1']]))
  const c = new MonitorClient(f.svc)
  c.syncRecording([[0]], [{ armed: true, monitor: 'software' }])
  registerMonitorClient(c)
  await settle()
  assert.ok(f.sent.some((r) => r['extraFrames'] === 96))
})

test('unmapped sources and a removed client get nothing', async () => {
  const f = fake()
  const c = new MonitorClient(f.svc)
  registerMonitorClient(c)
  c.syncRecording([[0]], [{ armed: true, monitor: 'software' }])
  await settle()
  f.sent.length = 0
  monitorPdcNotice(notice(300))
  await settle()
  assert.equal(f.sent.length, 0) // no path map: no extra latency
  registerMonitorClient(null)
  assert.doesNotThrow(() => monitorPdcNotice(notice(10)))
})
