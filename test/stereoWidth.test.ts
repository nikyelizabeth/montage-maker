import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { applyStereoWidth, widthBuffers, widthProblem, WIDTH_DEFAULT, WIDTH_MAX, WIDTH_MIN } from '../src/shared/music/stereoWidth'

const near = (a: number, b: number, eps = 1e-9): void => assert.ok(Math.abs(a - b) <= eps, `${a} != ${b}`)

// Fixture frames: a centred mono pair, a hard-left-only frame, and an anti-phase pair.
const FRAMES: Array<[number, number]> = [[0.5, 0.5], [0.8, 0.2], [-0.3, 0.6]]

test('width 100 % (1) is unity, and a width of 0 folds to mono on the mid', () => {
  assert.equal(WIDTH_DEFAULT, 1)
  for (const [l, r] of FRAMES) {
    const [a, b] = applyStereoWidth(l, r, 1)
    near(a, l)
    near(b, r)
    const [m0, m1] = applyStereoWidth(l, r, 0)
    near(m0, m1)
    near(m0, 0.5 * (l + r))
  }
})

test('width 2 doubles the side and keeps the mid', () => {
  const [l, r] = [0.8, 0.2]
  const [a, b] = applyStereoWidth(l, r, 2)
  near(a, 0.5 * (l + r) + (l - r))
  near(b, 0.5 * (l + r) - (l - r))
  near(0.5 * (a + b), 0.5 * (l + r))
})

test('a mono source (L = R) is unchanged at every width', () => {
  for (const w of [WIDTH_MIN, 0.25, 1, 1.5, WIDTH_MAX]) {
    const [a, b] = applyStereoWidth(0.37, 0.37, w)
    near(a, 0.37)
    near(b, 0.37)
  }
})

test('polarity inverts both channels, before the width scale', () => {
  for (const [l, r] of FRAMES) {
    const [a, b] = applyStereoWidth(l, r, 1, true)
    near(a, -l)
    near(b, -r)
    const [c, d] = applyStereoWidth(l, r, 0.5, true)
    const [e, f] = applyStereoWidth(-l, -r, 0.5)
    near(c, e)
    near(d, f)
  }
})

test('buffers match the per-frame maths and leave the inputs untouched', () => {
  const left = Float32Array.from(FRAMES.map((f) => f[0]))
  const right = Float32Array.from(FRAMES.map((f) => f[1]))
  const [oL, oR] = widthBuffers(left, right, 1.5, true)
  FRAMES.forEach(([l, r], i) => {
    const [a, b] = applyStereoWidth(l, r, 1.5, true)
    near(oL[i], Math.fround(a), 1e-6)
    near(oR[i], Math.fround(b), 1e-6)
  })
  assert.deepEqual(Array.from(left), FRAMES.map((f) => Math.fround(f[0])))
  assert.throws(() => widthBuffers(new Float32Array(2), new Float32Array(3), 1), /lengths differ/)
})

// Exported vectors: the native utility insert (native/audio-service/test/dsp_test.cpp) must reproduce these sample for sample.
// Inputs are float values (the engine runs float buffers); outputs are the float rounding of the double reference.
const VECTOR_FILE = path.join('test', 'fixtures', 'inserts', 'stereo-width-vectors.txt')
const VECTOR_FRAMES: Array<[number, number]> = [[0.5, 0.5], [0.8, 0.2], [-0.3, 0.6], [1, -1], [0.123, -0.987], [0, 0.25], [-0.75, -0.1], [0.333, 0.334]]
const VECTOR_WIDTHS = [0, 25, 50, 100, 137, 150, 200]
function vectorLines(): string[] {
  const lines: string[] = []
  for (const invert of [false, true])
    for (const pct of VECTOR_WIDTHS)
      for (const [l0, r0] of VECTOR_FRAMES) {
        const l = Math.fround(l0)
        const r = Math.fround(r0)
        const [a, b] = applyStereoWidth(l, r, pct / 100, invert)
        lines.push([l, r, pct, invert ? 1 : 0, Math.fround(a), Math.fround(b)].map(String).join(' '))
      }
  return lines
}

test('exported stereo width vectors match the reference maths (native utility insert fixture)', () => {
  const header = [
    '# Stereo width reference vectors: src/shared/music/stereoWidth.ts applyStereoWidth, read by native/audio-service/test/dsp_test.cpp.',
    '# Produced by test/stereoWidth.test.ts (it prints the expected text when this file is missing or stale). Columns: left right widthPercent invert outLeft outRight'
  ]
  const expected = vectorLines()
  const stored = fs.existsSync(VECTOR_FILE) ? fs.readFileSync(VECTOR_FILE, 'utf8').split(/\r?\n/).filter((x) => x !== '' && !x.startsWith('#')) : []
  assert.ok(JSON.stringify(stored) === JSON.stringify(expected), `${VECTOR_FILE} is missing or stale; expected content:\n${[...header, ...expected].join('\n')}\n`)
  assert.equal(stored.length, 2 * VECTOR_WIDTHS.length * VECTOR_FRAMES.length)
})

test('width validation refuses out-of-range and non-finite values', () => {
  assert.equal(widthProblem(0), null)
  assert.equal(widthProblem(2), null)
  assert.match(widthProblem(-0.1) ?? '', /between/)
  assert.match(widthProblem(2.01) ?? '', /between/)
  assert.match(widthProblem(Number.NaN) ?? '', /not a number/)
  assert.match(widthProblem('1') ?? '', /not a number/)
})
