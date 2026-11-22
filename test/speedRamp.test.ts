// TL-retime-map (SF-1): pure speed-ramp model, ops, save/reopen defaults, requires-feature.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { deriveRequires, KNOWN_FEATURES, normalizeSpeeds } from '../src/shared/montage/migrate'
import { rampRefusal, setClipRamp, setClipSpeed } from '../src/shared/montage/edit'
import type { Arrangement, ClipInstance } from '../src/shared/montage/model'
import {
  activeRamp,
  clipAudible,
  cleanRamp,
  rampOutputAt,
  rampSourceAt,
  rampSpeedAt,
  remapTime,
  sourceSpan,
  speedBadge,
  SPEED_RAMP_FEATURE
} from '../src/shared/montage/speed'

const FPS = 25
const clip = (extra: Partial<ClipInstance> = {}): ClipInstance =>
  ({ id: 'c1', sourceId: 'm1', start: 0, duration: 4, hold: 0, filter: 'none', ...extra }) as ClipInstance
const arrangementOf = (clips: ClipInstance[]): Arrangement =>
  ({ scenes: [{ panels: [{ id: 'p1', clips }] }] }) as unknown as Arrangement
const RAMP = [
  { t: 0, speed: 1 },
  { t: 2, speed: 3 }
]
const video = { kind: 'video', naturalDuration: 60 } as never

test('cleanRamp: sorts, clamps, dedupes; <2 keys or flat is not a ramp', () => {
  assert.deepEqual(cleanRamp([{ t: 2, speed: 9 }, { t: 0, speed: 0.1 }]), [{ t: 0, speed: 0.25 }, { t: 2, speed: 4 }])
  assert.deepEqual(cleanRamp([{ t: 0, speed: 1 }, { t: 0, speed: 2 }, { t: 1, speed: 1 }]), [{ t: 0, speed: 2 }, { t: 1, speed: 1 }])
  assert.equal(cleanRamp([{ t: 0, speed: 2 }]), undefined)
  assert.equal(cleanRamp([{ t: 0, speed: 2 }, { t: 1, speed: 2 }]), undefined)
  assert.equal(cleanRamp([{ t: -1, speed: 2 }, { t: NaN, speed: 1 }, 'x']), undefined)
  assert.equal(cleanRamp(undefined), undefined)
})

test('rampSpeedAt / rampSourceAt: linear speed, integral, held outside the keys', () => {
  assert.equal(rampSpeedAt(RAMP, -1), 1)
  assert.equal(rampSpeedAt(RAMP, 1), 2)
  assert.equal(rampSpeedAt(RAMP, 5), 3)
  assert.equal(rampSourceAt(RAMP, 0), 0)
  assert.equal(rampSourceAt(RAMP, 2), 4) // avg 2 × 2 s
  assert.equal(rampSourceAt(RAMP, 4), 10) // + 3 × 2 s held
  // a ramp starting after 0 holds its first speed until the first key
  assert.equal(rampSourceAt([{ t: 1, speed: 2 }, { t: 2, speed: 2.5 }], 1), 2)
})

test('rampSourceAt is monotonic and rampOutputAt inverts it (multi-key curve)', () => {
  const ramp = [{ t: 0, speed: 0.5 }, { t: 1, speed: 4 }, { t: 3, speed: 0.25 }, { t: 4, speed: 2 }]
  let prev = -1
  for (let t = 0; t <= 8; t += 0.1) {
    const s = rampSourceAt(ramp, t)
    assert.ok(s > prev)
    prev = s
    assert.ok(Math.abs(rampOutputAt(ramp, s) - t) < 1e-6, `inverse at ${t}`)
  }
})

test('remapTime: a flat-equivalent ramp matches constant speed; a ramp follows the integral', () => {
  const near = { speed: 2, ramp: [{ t: 0, speed: 2 }, { t: 1, speed: 2 }] } // flat: not a ramp, constant 2×
  for (let k = 0; k < 20; k++) assert.equal(remapTime(near, k, 100, FPS, null), remapTime({ speed: 2 }, k, 100, FPS, null))
  const r = { ramp: RAMP }
  // frame 50 = 2 s in: source advanced 4 s (+ half a frame, minus the 0.5 ms guard)
  assert.ok(Math.abs(remapTime(r, 50, 100, FPS, null) - (4 + 0.5 / FPS - 0.0005)) < 1e-9)
  assert.equal(sourceSpan(r, 4, null), 10)
  let prev = -1
  for (let k = 0; k < 100; k++) {
    const t = remapTime(r, k, 100, FPS, null)
    assert.ok(t > prev)
    prev = t
  }
})

test('reverse + ramp walks the used stretch backwards and stays in range', () => {
  const r = { ramp: RAMP, reverse: true, in: 1 }
  const first = remapTime(r, 0, 100, FPS, 60)
  const last = remapTime(r, 99, 100, FPS, 60)
  assert.ok(first > last)
  assert.ok(first <= 1 + 10 && last >= 1)
})

test('a freeze ignores its ramp; ramped clips are silent; badge shows the range', () => {
  assert.equal(activeRamp({ ramp: RAMP, freeze: true }), undefined)
  assert.equal(remapTime({ ramp: RAMP, freeze: true, in: 2 }, 10, 100, FPS, null), remapTime({ freeze: true, in: 2 }, 10, 100, FPS, null))
  assert.equal(clipAudible({}), true)
  assert.equal(clipAudible({ ramp: RAMP }), false)
  assert.equal(speedBadge({ ramp: RAMP }), 'Ramp 1–3×')
  assert.equal(speedBadge({ speed: 2 }), '2×') // constant unchanged
})

test('setClipRamp: ripple re-fits length to the same source; clear restores constant; undo-by-clone round trips', () => {
  const c = clip({ speed: 2 })
  const before = structuredClone(c)
  setClipRamp(c, RAMP, true, FPS)
  assert.deepEqual(c.ramp, RAMP)
  assert.equal(c.speed, 2) // constant fallback kept for older builds
  // 4 s at 2× = 8 source s; the ramp reaches 8 s of source at t where 4 + 3(t-2) = 8 → t = 3.333
  assert.ok(Math.abs(c.duration - 3.32) <= 0.04, `duration ${c.duration}`)
  setClipRamp(c, null, true, FPS)
  assert.equal(c.ramp, undefined)
  assert.ok(Math.abs(c.duration - before.duration) <= 0.1, `duration ${c.duration}`) // frame-grid rounding of the ramp length
  const noRipple = clip()
  setClipRamp(noRipple, RAMP, false, FPS)
  assert.equal(noRipple.duration, 4)
})

test('a constant speed replaces a ramp (never both)', () => {
  const c = clip({ ramp: RAMP })
  setClipSpeed(c, { speed: 2 }, false, FPS)
  assert.equal(c.ramp, undefined)
  assert.equal(c.speed, 2)
})

test('rampRefusal: video only, no freeze, valid keys, reverse limit', () => {
  assert.equal(rampRefusal(clip(), RAMP, video), null)
  assert.equal(rampRefusal(clip(), null, undefined), null)
  assert.match(rampRefusal(clip(), RAMP, { kind: 'image' } as never)!, /videos/)
  assert.match(rampRefusal(clip({ freeze: true }), RAMP, video)!, /freeze/)
  assert.match(rampRefusal(clip(), [{ t: 0, speed: 1 }], video)!, /needs 2 to 32 keys/)
  assert.match(rampRefusal(clip({ reverse: true, duration: 20 }), [{ t: 0, speed: 3 }, { t: 1, speed: 4 }], video)!, /reversed/)
})

test('requires: speed-ramp is known and stamped only when a valid ramp is used; old projects unchanged', () => {
  assert.ok(KNOWN_FEATURES.includes(SPEED_RAMP_FEATURE))
  const req = (clips: ClipInstance[]): string[] => deriveRequires({ arrangement: arrangementOf(clips) })
  assert.deepEqual(req([clip()]), [])
  assert.deepEqual(req([clip({ speed: 2 })]), ['speed'])
  assert.deepEqual(req([clip({ ramp: RAMP })]), [SPEED_RAMP_FEATURE])
  assert.deepEqual(req([clip({ ramp: [{ t: 0, speed: 1 }] })]), []) // junk ramp: not stamped
  assert.deepEqual(req([clip({ ramp: RAMP, freeze: true })]), ['speed']) // freeze ignores the ramp
})

test('normalizeSpeeds repairs / drops a stored ramp, leaves valid and old data identical', () => {
  const ok = arrangementOf([clip({ ramp: RAMP }), clip({ speed: 2 })])
  assert.equal(normalizeSpeeds(ok), ok)
  const messy = arrangementOf([clip({ ramp: [{ t: 2, speed: 9 }, { t: 0, speed: 1 }] }), clip({ id: 'c2', ramp: [{ t: 0, speed: 1 }] })])
  const out = normalizeSpeeds(messy).scenes[0].panels[0].clips
  assert.deepEqual(out[0].ramp, [{ t: 0, speed: 1 }, { t: 2, speed: 4 }])
  assert.equal(out[1].ramp, undefined)
})
