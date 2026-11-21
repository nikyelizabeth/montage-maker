import assert from 'node:assert/strict'
import { test } from 'node:test'
import { MidiClockLeaderPump, CLOCK_LOOKAHEAD_MS, clockPreamble, type MidiClockLeaderConfig } from '../src/main/midiClockLeaderPump'
import { MidiClockFollower, MIDI_CLOCK, MIDI_CONTINUE, MIDI_SPP, MIDI_START, MIDI_STOP } from '../src/shared/music/midiSync'
import { TempoMap } from '../src/shared/music/timebase'
import { validateRequest } from '../src/shared/audioProtocol'

const SR = 48000
type Sent = { bytes: number[]; dueNs: number; cancel: boolean; at: number }

function rig(bpm = 120) {
  let t = 5e9
  const sent: Sent[] = []
  let cfg: MidiClockLeaderConfig = { on: true, outputId: 'out-1' }
  let tr = { playing: false, base: 0, at: t }
  const tempo = new TempoMap({ tempo: [{ tick: 0, bpm }], sig: [{ bar: 1, num: 4, den: 4 }] } as never, SR)
  const pump = new MidiClockLeaderPump({
    nowMs: () => t / 1e6,
    config: () => cfg,
    tempoMap: () => tempo,
    transport: () => {
      const pos = tr.playing ? tr.base + (t - tr.at) / 1e9 : tr.base
      return { playing: tr.playing, samplePosition: Math.round(pos * SR), sampleRate: SR, hostTimeNs: t }
    },
    request: async (m) => {
      assert.equal(validateRequest({ ...m, id: 1 }).ok, true, 'every request is a valid midiOutputSystem')
      for (const p of m['packets'] as Array<{ bytes: number[]; dueNs: number }>) sent.push({ ...p, cancel: m['cancel'] === true, at: t })
      return { type: 'reply', ok: true, result: { queued: (m['packets'] as unknown[]).length, refused: 0, sent: sent.length, nowHostNs: Math.round(t) } }
    },
  })
  const run = async (ms: number) => { for (const end = t + ms * 1e6; t < end; t += 25e6) await pump.tick() }
  return {
    pump, sent, run,
    play: (base: number) => { tr = { playing: true, base, at: t } },
    stop: () => { tr = { playing: false, base: tr.playing ? tr.base + (t - tr.at) / 1e9 : tr.base, at: t } },
    set: (c: Partial<MidiClockLeaderConfig>) => { cfg = { ...cfg, ...c } },
  }
}

test('clock leader: play from 0 sends Start then 24 ppqn pulses (48 in 1 s at 120 bpm), on time, strictly increasing', async () => {
  const r = rig(120)
  await r.run(100)
  assert.equal(r.sent.length, 0, 'stopped and never played: nothing is sent')
  r.play(0)
  await r.run(1000)
  assert.equal(r.sent[0]!.bytes[0], MIDI_START)
  assert.equal(r.sent[0]!.cancel, true)
  const pulses = r.sent.filter(p => p.bytes[0] === MIDI_CLOCK)
  assert.ok(pulses.length >= 47 && pulses.length <= 50, `pulses in ~1 s at 120 bpm: ${pulses.length}`)
  let last = -Infinity
  for (const p of pulses) {
    assert.ok(p.dueNs > last); last = p.dueNs
    assert.ok(p.dueNs <= p.at + CLOCK_LOOKAHEAD_MS * 1e6 + 1e6, 'never queued later than the look-ahead')
  }
  const gaps = pulses.slice(1).map((p, i) => p.dueNs - pulses[i]!.dueNs)
  for (const g of gaps) assert.ok(Math.abs(g - 1e9 / 48) < 2, `pulse gap ${g} ns ~ 20.83 ms`)
})

test('clock leader: a follower fed the sent messages recovers tempo and position', async () => {
  const r = rig(100)
  r.play(0)
  await r.run(2000)
  const f = new MidiClockFollower(); f.setEnabled(true)
  for (const p of r.sent) f.onMessage(p.bytes, p.dueNs / 1e9)
  assert.ok(Math.abs(f.tempo() - 100) < 0.2, `tempo ${f.tempo()}`)
  assert.equal(f.isRunning, true)
  assert.ok(f.positionTicks >= 78 && f.positionTicks <= 84, `2 s at 100 bpm = 80 pulses, got ${f.positionTicks}`)
})

test('clock leader: play from the middle sends SPP then Continue at the next 16th, pulses continue from there; stop sends Stop', async () => {
  const r = rig(120)
  r.play(1.01) // 1.01 s = 2.02 beats = 8.08 sixteenths
  await r.run(300)
  const [spp, cont] = r.sent
  assert.deepEqual(spp!.bytes, [MIDI_SPP, 9, 0], 'SPP = next 16th (9)')
  assert.equal(cont!.bytes[0], MIDI_CONTINUE)
  const first = r.sent.find(p => p.bytes[0] === MIDI_CLOCK)!
  assert.ok(Math.abs(first.dueNs - cont!.dueNs) < 2, 'the first pulse coincides with Continue')
  r.stop()
  r.sent.length = 0
  await r.run(100)
  assert.equal(r.sent[0]!.bytes[0], MIDI_STOP)
  assert.equal(r.sent[0]!.cancel, true)
  assert.equal(r.sent.filter(p => p.bytes[0] === MIDI_CLOCK).length, 0, 'no pulses while stopped')
})

test('clock leader: Off or a lost output cancels queued messages and a running follower gets Stop', async () => {
  const r = rig(120)
  r.play(0)
  await r.run(200)
  r.sent.length = 0
  r.set({ on: false })
  await r.run(50)
  assert.deepEqual(r.sent.map(p => p.bytes[0]), [MIDI_STOP])
  assert.equal(r.sent[0]!.cancel, true)
  assert.equal(r.pump.status().outputId, null)
})

test('clockPreamble: position 0 starts at pulse 0; exact 16th keeps its position', () => {
  const tempo = new TempoMap({ tempo: [{ tick: 0, bpm: 120 }], sig: [{ bar: 1, num: 4, den: 4 }] } as never, SR)
  assert.equal(clockPreamble(tempo, 0).first, 0)
  const sixteenth = tempo.ticksToSamples(120)
  assert.deepEqual(clockPreamble(tempo, sixteenth).spp, [MIDI_SPP, 1, 0])
  assert.equal(clockPreamble(tempo, sixteenth).first, 6)
})
