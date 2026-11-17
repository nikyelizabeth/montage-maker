import test from 'node:test'
import assert from 'node:assert/strict'
import {
  NO_USE_MESSAGE,
  nextUseTime,
  programLocalsForSource,
  sameSourceFrame,
  sourceTimeAtProgram,
  sourceUsesOnClips,
  type MatchClip
} from '../src/shared/montage/matchFrame'
import { editFrameLen } from '../src/shared/montage/edit'

const FPS = 30
const frame = editFrameLen(FPS)

const base = (over: Partial<MatchClip> = {}): MatchClip => ({
  sourceId: 'v1',
  start: 0,
  duration: 4,
  hold: 0,
  in: 1,
  ...over
})

test('speed 1: source advances with program from the in-point', () => {
  const c = base()
  const t0 = sourceTimeAtProgram(c, 0, FPS, 60)!
  const t1 = sourceTimeAtProgram(c, 1, FPS, 60)!
  assert.ok(sameSourceFrame(t0, 1, FPS) || t0 >= 1 && t0 < 1 + frame * 2)
  assert.ok(t1 > t0)
  assert.ok(Math.abs(t1 - (t0 + 1)) < frame * 2)
})

test('speed 0.25 and 4: source spans shrink and stretch', () => {
  const slow = base({ speed: 0.25, duration: 4, in: 0 })
  const fast = base({ speed: 4, duration: 4, in: 0 })
  const s0 = sourceTimeAtProgram(slow, 0, FPS, 100)!
  const sEnd = sourceTimeAtProgram(slow, 4 - frame, FPS, 100)!
  const f0 = sourceTimeAtProgram(fast, 0, FPS, 100)!
  const fEnd = sourceTimeAtProgram(fast, 4 - frame, FPS, 100)!
  // Slow: ~1 s of source over 4 s of program; fast: ~16 s of source.
  assert.ok(sEnd - s0 < 1.2, `slow span ${sEnd - s0}`)
  assert.ok(fEnd - f0 > 14, `fast span ${fEnd - f0}`)
})

test('reverse: source time falls as program advances', () => {
  const c = base({ reverse: true, in: 0, duration: 2, speed: 1 })
  const a = sourceTimeAtProgram(c, 0, FPS, 10)!
  const b = sourceTimeAtProgram(c, 1, FPS, 10)!
  assert.ok(a > b, `reverse should fall: ${a} then ${b}`)
})

test('freeze: every program time shows the in-point frame', () => {
  const c = base({ freeze: true, in: 3.5, duration: 2 })
  const a = sourceTimeAtProgram(c, 0, FPS, 20)!
  const b = sourceTimeAtProgram(c, 1.5, FPS, 20)!
  assert.ok(sameSourceFrame(a, b, FPS))
  assert.ok(sameSourceFrame(a, 3.5, FPS) || Math.abs(a - 3.5) < frame)
})

test('hold: trailing hold keeps the last play frame', () => {
  const c = base({ duration: 3, hold: 1, in: 0, speed: 1 })
  const lastPlay = sourceTimeAtProgram(c, 2 - frame, FPS, 60)!
  const inHold = sourceTimeAtProgram(c, 2.5, FPS, 60)!
  assert.ok(sameSourceFrame(lastPlay, inHold, FPS), `hold ${inHold} vs last ${lastPlay}`)
})

test('in-offset: source starts at clip.in', () => {
  const c = base({ in: 5, duration: 1, speed: 1 })
  const t = sourceTimeAtProgram(c, 0, FPS, 60)!
  assert.ok(t >= 5 - frame && t < 5 + frame * 2, `got ${t}`)
})

test('inverse: programLocalsForSource round-trips with sourceTimeAtProgram (speed 1)', () => {
  const c = base({ in: 2, duration: 2, speed: 1 })
  const src = sourceTimeAtProgram(c, 0.5, FPS, 60)!
  const locals = programLocalsForSource(c, src, FPS, 60)
  assert.ok(locals.length >= 1, 'expected at least one local hit')
  for (const loc of locals) {
    const back = sourceTimeAtProgram(c, loc, FPS, 60)!
    assert.ok(sameSourceFrame(back, src, FPS), `local ${loc}: ${back} vs ${src}`)
  }
})

test('multiple uses: two clips of the same media list both locals', () => {
  const a = base({ id: 'a', start: 0, duration: 1, in: 0 } as MatchClip & { id: string })
  const b = { ...base({ start: 5, duration: 1, in: 0 }), id: 'b' }
  // Force a known source frame near in=0.
  const src = sourceTimeAtProgram(a, 0, FPS, 30)!
  const uses = sourceUsesOnClips([a, b], 'v1', src, FPS, 30)
  assert.equal(uses.length, 2)
  assert.deepEqual(
    uses.map((u) => u.clipId).sort(),
    ['a', 'b']
  )
})

test('no use: empty list and the user message constant', () => {
  const c = base({ in: 0, duration: 1 })
  assert.deepEqual(programLocalsForSource(c, 50, FPS, 10), [])
  assert.equal(sourceUsesOnClips([c], 'v1', 50, FPS, 10).length, 0)
  assert.match(NO_USE_MESSAGE, /not used/i)
})

test('nextUseTime: picks the next after the playhead, then wraps', () => {
  assert.equal(nextUseTime([1, 3, 5], 2), 3)
  assert.equal(nextUseTime([1, 3, 5], 5), 1)
  assert.equal(nextUseTime([], 0), null)
})

test('black filler and outside the clip return null', () => {
  assert.equal(sourceTimeAtProgram(base({ sourceId: null }), 0, FPS, 10), null)
  assert.equal(sourceTimeAtProgram(base(), -1, FPS, 10), null)
  assert.equal(sourceTimeAtProgram(base(), 99, FPS, 10), null)
})

test('fixture: both directions land on the same source frame (speed 4, reverse, freeze, hold)', () => {
  const cases: MatchClip[] = [
    base({ speed: 4, in: 0, duration: 2, hold: 0 }),
    base({ reverse: true, in: 0, duration: 2, hold: 0 }),
    base({ freeze: true, in: 1.25, duration: 2, hold: 0 }),
    base({ speed: 1, in: 0, duration: 3, hold: 1 })
  ]
  for (const c of cases) {
    const local = c.freeze ? 0.5 : Math.min(0.4, Math.max(0, c.duration - c.hold - frame))
    const src = sourceTimeAtProgram(c, local, FPS, 60)!
    const locals = programLocalsForSource(c, src, FPS, 60)
    assert.ok(locals.length >= 1, `no inverse for ${JSON.stringify(c)}`)
    const back = sourceTimeAtProgram(c, locals[0]!, FPS, 60)!
    assert.ok(sameSourceFrame(src, back, FPS), `round-trip ${src} vs ${back} for ${JSON.stringify(c)}`)
  }
})
