import { test } from 'node:test'
import assert from 'node:assert/strict'
import { LOOP_ANALYSER, findLoop } from '../src/shared/music/sampleSlices'

/** DAW-D13c cp2: the loop analyser finds a fixture loop and reports no loop for silence or noise. Deterministic, no real audio. */

const SR = 48000

/** 480 Hz at 48 kHz repeats every 100 samples exactly, so a loop must be a multiple of 100 samples long. */
const sine = (n: number): number[] => Array.from({ length: n }, (_, i) => Math.sin((2 * Math.PI * 480 * i) / SR))

/** Seeded noise (linear congruential generator): repeatable, and it does not repeat itself. */
function noise(n: number, seed = 12345): number[] {
  let s = seed
  return Array.from({ length: n }, () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    return s / 0x80000000 - 1
  })
}

test('a fixture loop is found: a repeating tone gives a loop a whole number of periods long', () => {
  const loop = findLoop(sine(SR), SR)
  assert.ok(loop, 'a repeating tone has a loop')
  assert.ok(loop.score >= 0.98, `score ${loop.score} is at least the minimum`)
  assert.equal((loop.endSample - loop.startSample) % 100, 0, 'the loop is a whole number of 100-sample periods')
  assert.ok(loop.endSample > loop.startSample)
  assert.ok(loop.endSample < SR, 'the loop ends inside the file')
})

test('a silent file reports no loop, and so does noise', () => {
  assert.equal(findLoop(new Array<number>(SR).fill(0), SR), null, 'silence')
  assert.equal(findLoop(noise(SR), SR), null, 'noise does not repeat')
  assert.equal(findLoop(new Array<number>(SR).fill(Number.NaN), SR), null, 'non-finite samples count as silence')
})

test('a stretch shorter than the minimum loop length is not reported', () => {
  assert.equal(findLoop(sine(1000), SR), null, 'the tone has only a few periods of at least 0.05 s')
})

test('the finder is deterministic and its analyser id and version are fixed', () => {
  assert.deepEqual(findLoop(sine(SR), SR), findLoop(sine(SR), SR))
  assert.deepEqual(LOOP_ANALYSER, { id: 'loop', version: 1 })
  assert.equal(findLoop(sine(SR), 0), null, 'a bad sample rate gives no loop')
})
