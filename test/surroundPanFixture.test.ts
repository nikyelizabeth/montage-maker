import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { SURROUND_PAN_FORMATS, surroundPanMatrix, type SurroundPan } from '../src/shared/music/surroundPan'

// R12b-surround-pan-wire cp2: the native kernel (native/audio-service/src/SurroundPanner.h, test/surround_test.cpp) must reproduce
// these matrices within 1e-6. The file is committed; this test only reads it and prints the expected text when it is stale.
const SURROUND_FIXTURE = path.join('test', 'fixtures', 'surround-pan-matrix.txt')
/** Per format: [sourceCount, azimuth, elevation, spread, width, lfe]. Covers on-speaker, between speakers, the wrap at +-180,
 *  elevation (heights on 7.1.4, ignored elsewhere), spread, stereo width and the LFE send. */
const CASES: Array<[1 | 2, number, number, number, number, number]> = [
  [1, -110, 0, 0, 60, 0],
  [1, 17.5, 60, 0.5, 60, 0.5],
  [1, 180, 0, 0, 60, 1],
  [2, 45, 60, 0, 100, 0.5],
  [2, 150, 0, 0.5, 100, 0],
  [2, -170, 30, 0.25, 170, 1]
]
/** 10 significant digits: far below the 1e-6 parity tolerance, and keeps the committed table small. */
const num = (x: number | string): string => (typeof x === 'string' ? x : String(Number(x.toPrecision(10))))

function surroundFixtureLines(): string[] {
  const lines: string[] = []
  for (const format of SURROUND_PAN_FORMATS)
    for (const [sourceCount, azimuth, elevation, spread, width, lfe] of CASES) {
      const pan: SurroundPan = { azimuth, elevation, spread, width, lfe }
      const m = surroundPanMatrix(format, pan, sourceCount)
      lines.push([format, sourceCount, azimuth, elevation, spread, width, lfe, m.destCount, ...m.gains].map(num).join(' '))
    }
  return lines
}

test('exported surround pan matrices match the reference (native SurroundPanner fixture)', () => {
  const header = [
    '# Surround pan matrices: src/shared/music/surroundPan.ts surroundPanMatrix, read by native/audio-service/test/surround_test.cpp.',
    '# Produced by test/surroundPanFixture.test.ts. Columns: format sourceCount azimuth elevation spread width lfe destCount gains[to*sourceCount+from]...'
  ]
  const expected = surroundFixtureLines()
  const stored = fs.existsSync(SURROUND_FIXTURE) ? fs.readFileSync(SURROUND_FIXTURE, 'utf8').split(/\r?\n/).filter((x) => x !== '' && !x.startsWith('#')) : []
  assert.ok(JSON.stringify(stored) === JSON.stringify(expected), `${SURROUND_FIXTURE} is missing or stale; expected content:\n${[...header, ...expected].join('\n')}\n`)
  assert.equal(stored.length, SURROUND_PAN_FORMATS.length * CASES.length)
})
