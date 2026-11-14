import assert from 'node:assert/strict'
import { test } from 'node:test'
import { MtcLeader, mtcRateFor } from '../src/shared/music/mtcLeader'
import { MtcDecoder, decodeFullFrame, timecodeToFrames, MIDI_QUARTER_FRAME } from '../src/shared/music/midiSync'
import { LTC_RATES, type LtcRateId } from '../src/shared/ltcProtocol'
import { tcToFrameCount } from '../src/shared/music/timecodeChase'

for (const r of LTC_RATES) {
  const rate = r.id as LtcRateId
  test(`MTC leader ${r.label}: a 2 s play gives consecutive quarter-frame sets the decoder reads, from the start offset`, () => {
    const { fps } = mtcRateFor(rate)
    const offset = tcToFrameCount([1, 0, 0, 0], rate)
    const leader = new MtcLeader(rate, offset)
    const full = leader.locate(0)
    const ff = decodeFullFrame(full.bytes)
    assert.ok(ff)
    assert.deepEqual([ff.hours, ff.minutes, ff.seconds, ff.frames], [1, 0, 0, 0])
    const dec = new MtcDecoder()
    const decoded: number[] = []
    let lastAt = -Infinity
    for (let t = 0; t <= 2; t += 0.01) {
      for (const m of leader.advance(t)) {
        assert.equal(m.bytes[0], MIDI_QUARTER_FRAME)
        assert.ok(m.atSec > lastAt, 'strictly increasing due times')
        lastAt = m.atSec
        const tc = dec.onQuarterFrame(m.bytes[1]!)
        if (tc) decoded.push(timecodeToFrames(tc))
      }
    }
    assert.equal(dec.dropped, 0, 'no gaps or invalid sets')
    const expectedSets = Math.floor((2 * fps) / 2)
    assert.ok(Math.abs(decoded.length - expectedSets) <= 1, `${decoded.length} sets vs ${expectedSets}`)
    for (let i = 1; i < decoded.length; i++) assert.equal(decoded[i]! - decoded[i - 1]!, 2, 'each set advances 2 frames')
    // First set describes 01:00:00:00 and is valid (decoder +2) at its last piece.
    const first = decoded[0]!
    const mtcTcFrames = timecodeToFrames({ hours: 1, minutes: 0, seconds: 0, frames: 0, rate: mtcRateFor(rate).mtc })
    assert.equal(first, mtcTcFrames + 2)
  })
}

test('MTC leader: a locate sends one full frame and quarter frames resume on the next cycle; stop sends nothing more', () => {
  const leader = new MtcLeader(2, 0)
  assert.deepEqual(leader.advance(1), [], 'not running before a locate')
  leader.locate(0)
  assert.ok(leader.advance(0.5).length > 0)
  const ff = leader.locate(10.03) // frame 250.75 -> 250
  const tc = decodeFullFrame(ff.bytes)!
  assert.deepEqual([tc.seconds, tc.frames], [10, 0])
  const next = leader.advance(10.2)
  assert.equal(next[0]!.bytes[1]! >> 4, 0, 'resumes on piece 0')
  assert.ok(next[0]!.atSec >= 10, 'not before the locate position')
  leader.stop()
  assert.deepEqual(leader.advance(11), [])
})
