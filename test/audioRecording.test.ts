// Main-side recording session (DAW-C2b) against a fake service: availability gate, validation before sending, setup resent after a
// service restart, a running take is reported interrupted and never restarted.
import assert from 'node:assert/strict'
import test from 'node:test'
import type { AudioEvent, AudioReply } from '../src/shared/audioProtocol'
import { RecordingSession } from '../src/main/audioRecording'
import type { AudioService } from '../src/main/audioService'

function status(over: Record<string, unknown> = {}, tracks = 1) {
  return {
    recording: false, deviceInputs: 2, samplePosition: 0, startPosition: 0, sinkDroppedFrames: 0,
    tracks: Array.from({ length: tracks }, () => ({ armed: false, gain: 1, monitor: 'off', peak: 0, clipped: false, clippedSamples: 0, recordedFrames: 0, lostFrames: 0 })),
    ...over
  }
}

function fake() {
  const sent: Record<string, unknown>[] = []
  let ready: (() => void) | null = null
  let ev: ((e: AudioEvent) => void) | null = null
  let tracks = 0
  const armed: boolean[] = []
  const gains: number[] = []
  const mons: string[] = []
  const svc = {
    addReadyListener: (f: () => void) => { ready = f },
    addEventListener: (f: (e: AudioEvent) => void) => { ev = f },
    request: async (r: Record<string, unknown>): Promise<AudioReply> => {
      sent.push(r)
      if (r['type'] === 'recConfigure') { tracks = (r['tracks'] as unknown[]).length; armed.length = 0; for (let i = 0; i < tracks; i++) armed.push(false) }
      if (r['type'] === 'recTrack') {
        const i = r['track'] as number
        if (typeof r['armed'] === 'boolean') armed[i] = r['armed']
        if (typeof r['gain'] === 'number') gains[i] = r['gain']
        if (typeof r['monitor'] === 'string') mons[i] = r['monitor']
      }
      const st = status({ recording: r['type'] === 'recStart' }, tracks)
      st.tracks.forEach((t, i) => { t.armed = armed[i] ?? false; t.gain = gains[i] ?? 1; t.monitor = mons[i] ?? 'off' })
      return { type: 'reply', id: 1, ok: true, result: st as unknown as Record<string, unknown> }
    }
  }
  return { svc: svc as unknown as AudioService, sent, ready: () => ready!(), event: (e: AudioEvent) => ev!(e) }
}

test('recording is refused when it is not available, and nothing is sent', async () => {
  const f = fake()
  const s = new RecordingSession(f.svc, { available: () => false })
  const r = await s.start()
  assert.equal(r.ok, false)
  assert.equal(f.sent.length, 0)
  assert.equal(s.state.available, false)
})

test('requests are validated before they reach the service', async () => {
  const f = fake()
  const s = new RecordingSession(f.svc, { available: () => true })
  assert.equal((await s.configure([[0, 1, 2, 3, 4, 5, 6, 7, 8]])).ok, false)
  assert.equal((await s.configure('nope')).ok, false)
  assert.equal((await s.setTrack(99, { armed: true })).ok, false)
  assert.equal((await s.setTrack(0, {})).ok, false)
  assert.equal((await s.setTrack(0, { monitor: 'hardware' as never })).ok, false)
  assert.equal(f.sent.length, 0)
})

test('setup is resent after a restart; a running take is interrupted and never restarted', async () => {
  const f = fake()
  const s = new RecordingSession(f.svc, { available: () => true })
  assert.equal((await s.configure([[0], [1]])).ok, true)
  assert.equal((await s.setTrack(1, { armed: true, gain: 0.5, monitor: 'software' })).ok, true)
  assert.equal((await s.start()).ok, true)
  assert.equal(s.state.recording, true)
  assert.equal((await s.configure([[0]])).ok, false, 'no reconfigure during a take')
  f.sent.length = 0
  f.ready()
  await new Promise((r) => setTimeout(r, 20))
  assert.equal(s.state.recording, false)
  assert.equal(s.state.interrupted, true)
  assert.deepEqual(f.sent.map((r) => r['type']), ['recConfigure', 'recTrack', 'recTrack'])
  assert.equal(f.sent.some((r) => r['type'] === 'recStart'), false, 'the take is not restarted by itself')
  assert.equal(f.sent[2]!['gain'], 0.5)
  assert.equal(f.sent[2]!['armed'], true)
  assert.equal(f.sent[2]!['monitor'], 'software')
  await s.start()
  assert.equal(s.state.interrupted, false)
})

test('status events are validated and update the last status', () => {
  const f = fake()
  const s = new RecordingSession(f.svc, { available: () => true })
  const seen: unknown[] = []
  s.onStatus((x) => seen.push(x))
  f.event({ type: 'event', name: 'recStatus', data: { nonsense: true } })
  assert.equal(seen.length, 0)
  f.event({ type: 'event', name: 'recStatus', data: status({ recording: true }) })
  assert.equal(seen.length, 1)
  assert.equal(s.state.recording, true)
})
