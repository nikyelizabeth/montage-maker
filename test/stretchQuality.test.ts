import { test } from 'node:test'
import assert from 'node:assert/strict'
import { MIRAGE_BACKEND } from '../src/shared/music/stretchDsp'
import { CONDITIONS, attackShare, corpusSignal, hitTimes, measure, offsetMs, pitchError, spectralDistance, type BenchEntry } from '../scripts/bench/stretchCorpus'
import { loadSignalsmithBackends } from '../scripts/bench/signalsmithStretch'

// DAW-E9b: the objective quality corpus. The full table is `npm run bench:stretch`; this test checks the metrics themselves and
// a small slice of the table so a quality regression of the shipped backend shows up in `npm test`.

const SECONDS = 1

test('metrics: a reference scored against itself is perfect', () => {
  for (const kind of ['speech', 'polyphonic', 'transients'] as const) {
    const x = corpusSignal(kind, SECONDS, 1.25, 1)
    const d = spectralDistance(x, x)
    assert.ok(d.lsd < 1e-9 && d.sc < 1e-9, `${kind}: ${JSON.stringify(d)}`)
    assert.ok(Math.abs(offsetMs(x, x)) < 0.5)
  }
  const chord = corpusSignal('polyphonic', SECONDS, 1, 2 ** (7 / 12))
  assert.ok(Math.abs(pitchError('polyphonic', chord, 2 ** (7 / 12))!) < 1)
  const drums = corpusSignal('transients', SECONDS, 2, 1)
  assert.ok(attackShare(drums, hitTimes(SECONDS, 2)) > 0.3)
})

test('alignment: every backend output lines up with the reference (drums, 1x and 2x)', async () => {
  const entries: BenchEntry[] = [{ name: 'mirage-normal', backend: MIRAGE_BACKEND, quality: 'normal' }]
  for (const b of (await loadSignalsmithBackends()) ?? []) entries.push({ name: b.id, backend: b, quality: 'normal' })
  for (const e of entries) {
    for (const ratio of [1, 2]) {
      const x = corpusSignal('transients', SECONDS)
      const job = e.backend.create({ channels: [x], map: [{ src: 0, dst: 0 }, { src: x.length, dst: x.length * ratio }], semitones: 0, quality: e.quality, sampleRate: 48000 })
      while (!job.step(1 << 16)) { /* run */ }
      const off = offsetMs(job.result()[0]!, corpusSignal('transients', SECONDS, ratio))
      console.log(`  ${e.name} ${ratio}x: offset ${off.toFixed(2)} ms`)
      assert.ok(Math.abs(off) < (ratio === 1 ? 1 : 20), `${e.name} ${ratio}x offset ${off} ms`)
    }
  }
})

test('mirage high: speech 2x stays close to the ideal reference (LSD < 1 dB)', () => {
  const r = measure({ name: 'mirage-high', backend: MIRAGE_BACKEND, quality: 'high' }, 'speech', CONDITIONS.find((c) => c.id === '2x')!, SECONDS)
  console.log(`  speech 2x: LSD ${r.lsd.toFixed(2)} dB, SC ${r.sc.toFixed(3)}`)
  assert.ok(r.lsd < 1, `LSD ${r.lsd}`)
})

test('mirage high: polyphonic 2x and +12 st keep pitch within 2 cents', () => {
  for (const id of ['2x', '+12 st']) {
    const r = measure({ name: 'mirage-high', backend: MIRAGE_BACKEND, quality: 'high' }, 'polyphonic', CONDITIONS.find((c) => c.id === id)!, SECONDS)
    console.log(`  ${id}: LSD ${r.lsd.toFixed(2)} dB, SC ${r.sc.toFixed(3)}, pitch ${r.pitchCents!.toFixed(2)} cents`)
    assert.ok(Math.abs(r.pitchCents!) < 2)
  }
})
