import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DEFAULT_TIMECODE_SYNC, TimecodeSyncPump, type TimecodeSyncConfig, type TimecodeSyncStep, type TransportSnapshot } from '../src/main/timecodeSyncPump'
import { MidiSyncPump } from '../src/main/midiSyncPump'
import { encodeQuarterFrames, type Timecode } from '../src/shared/music/midiSync'
import { frameCountToTc, tcToFrameCount } from '../src/shared/music/timecodeChase'

/** Fake service: ltcSet stores the settings, ltcPull returns the LTC frames whose bit 0 is before "now" (25 fps from 10:00:00:00). */
function fakeService() {
  const sets: Record<string, unknown>[] = []
  let settings: Record<string, unknown> = { reader: false, readerChannel: 0, leader: false, leaderChannel: 0, loopback: false, rate: 5, userBits: 0, level: 0.25, offsetFrames: 0 }
  let nowNs = 1e9
  let sent = 0
  const start = tcToFrameCount([10, 0, 0, 0], 2)
  const reply = (frames: unknown[]) => ({ frames, ...settings, decoded: sent, dropped: 0, errors: 0, dropouts: 0, leaderRunning: settings['leader'] === true, leaderFrame: 0, nowHostNs: nowNs })
  return {
    sets, advance(ms: number) { nowNs += ms * 1e6 },
    request: async (m: Record<string, unknown>) => {
      if (m['type'] === 'ltcSet') { const { type: _t, ...rest } = m; settings = { ...settings, ...rest }; sets.push(rest); return reply([]) }
      const frames: unknown[] = []
      if (settings['reader']) while (1e9 + sent * 40e6 <= nowNs - 1e6) {
        frames.push({ tc: frameCountToTc(start + sent, 2), userBits: 0, dir: 1, drop: false, parityOk: true, hostNs: 1e9 + sent * 40e6, frameSamples: 1920 })
        sent++
      }
      return reply(frames)
    },
  }
}

test('LTC source: reader + leader settings reach the service once, the chase locks and starts the transport at the timecode', async () => {
  const svc = fakeService()
  let cfg: TimecodeSyncConfig = { ...DEFAULT_TIMECODE_SYNC, source: 'ltc', ltcInputChannel: 3, leader: true, leaderChannel: 5, userBits: 0xdeadbeef, chase: { ...DEFAULT_TIMECODE_SYNC.chase, rate: 2, startOffsetFrames: tcToFrameCount([10, 0, 0, 0], 2) } }
  let tr: TransportSnapshot = { playing: false, samplePosition: 0, sampleRate: 48000, hostTimeNs: 1e9 }
  const steps: TimecodeSyncStep[] = []
  const pump = new TimecodeSyncPump({
    request: svc.request, config: () => cfg, transport: () => tr,
    apply: (s) => {
      steps.push(s)
      if (s.command.kind === 'locate') tr = { ...tr, playing: s.command.play, samplePosition: Math.round(s.command.sec * 48000), hostTimeNs: 0 }
    },
  })
  for (let i = 0; i < 50; i++) {
    svc.advance(20)
    if (tr.playing && tr.hostTimeNs === 0) tr = { ...tr, hostTimeNs: 1e9 + i * 20e6 } // transport applied the locate at this tick
    await pump.tick()
  }
  assert.equal(svc.sets.length, 1, 'ltcSet only when settings change')
  assert.deepEqual(svc.sets[0], { reader: true, readerChannel: 3, leader: true, leaderChannel: 5, rate: 2, userBits: 0xdeadbeef, level: 0.25, offsetFrames: tcToFrameCount([10, 0, 0, 0], 2), loopback: false })
  const locates = steps.filter((s) => s.command.kind === 'locate')
  assert.equal(locates.length, 1)
  assert.equal(pump.status().state, 'locked')
  assert.match(pump.status().timecode ?? '', /^10:00:00:\d\d$/)
  assert.ok(tr.playing)
  // Source Off: reader + leader off, idle.
  cfg = { ...cfg, source: 'off', leader: false }
  await pump.tick()
  assert.deepEqual({ reader: svc.sets.at(-1)!['reader'], leader: svc.sets.at(-1)!['leader'] }, { reader: false, leader: false })
  assert.equal(pump.status().state, 'idle')
})

test('MTC source: completed quarter-frame sets from MidiSyncPump feed the chase (one consumer of the MIDI sync queue)', async () => {
  let cfg: TimecodeSyncConfig = { ...DEFAULT_TIMECODE_SYNC, source: 'mtc', chase: { ...DEFAULT_TIMECODE_SYNC.chase, rate: 5 } }
  const timecode = new TimecodeSyncPump({ request: async () => null, config: () => cfg, transport: () => null, apply: () => {} })
  // 30 fps MTC: 8 quarter frames per 2 frames, one every 1/120 s, from 00:00:10:00.
  const packets: { data: number[]; receivedHostNs: number }[] = []
  for (let pair = 0; pair < 8; pair++) {
    const f = 300 + pair * 2
    const tc: Timecode = { hours: 0, minutes: 0, seconds: Math.floor(f / 30), frames: f % 30, rate: 30 }
    encodeQuarterFrames(tc).forEach((q, i) => packets.push({ data: q, receivedHostNs: Math.round(5e9 + (pair * 8 + i) * 1e9 / 120) }))
  }
  let pulled = false
  const midi = new MidiSyncPump({
    config: () => ({ mode: 'follower', inputId: 'in1', mtc: true, clock: false }),
    request: async (m) => {
      if (m['type'] === 'midiSyncSet') return { packets: [], enabled: true, accepted: 0, dropped: 0, nowHostNs: 5e9 }
      const p = pulled ? [] : packets
      pulled = true
      return { packets: p, enabled: true, accepted: p.length, dropped: 0, nowHostNs: 6e9 }
    },
    onMtc: (tc, t) => timecode.observeMtc(tc, t),
  })
  await midi.tick()
  await midi.tick()
  assert.equal(timecode.chase.state(), 'locked', 'locked after 8 sets')
  assert.equal(timecode.status().timecode, '00:00:10:16', 'last set (frames 14-15) is valid 2 frames later')
  cfg = { ...cfg, source: 'ltc' }
  timecode.observeMtc({ hours: 0, minutes: 0, seconds: 20, frames: 0, rate: 30, dir: 1 }, 7)
  assert.equal(timecode.status().timecode, '00:00:10:16', 'ignored when the source is not MTC')
})
