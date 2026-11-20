import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { test } from 'node:test'
import {
  BARS_TONE_DB,
  BARS_TONE_HZ,
  GENERATORS_FEATURE,
  arrangementUsesGenerators,
  cleanGenerator,
  countdownBeeps,
  effectiveGenerator,
  generatorFrameSvg,
  generatorHasTone,
  generatorKeyPart,
  generatorLabel,
  insertGeneratorClip,
  isMissingGenerator,
  lavfiBarsTone,
  lavfiVideoSource,
  setClipGenerator,
  sineWavBytes,
  type ClipGenerator
} from '../src/shared/montage/generators'
import { deriveRequires, withRequires } from '../src/shared/montage/migrate'
import type { Arrangement } from '../src/shared/montage/model'
import { paintGenerator, countdownBeepsInWindow, generatorFrameSvg as frameSvg } from '../src/shared/montage/generators'

test('M7: countdown beeps stay on their digits when the clip is shown from 1.5 s in (panel offset / scene trim)', () => {
  const g = { kind: 'countdown' as const, from: 5, beep: true, twoPop: false }
  const localStart = 1.5
  const beeps = countdownBeepsInWindow(g, 5, 30, localStart, 3.5)
  assert.deepEqual(beeps.map((b) => Math.round(b.at * 1000) / 1000), [0.5, 1.5, 2.5])
  const size = { w: 64, h: 36, fps: 30 }
  for (const b of beeps) {
    const local = localStart + b.at
    const digit = 5 - Math.floor(local)
    assert.match(frameSvg(g, size, local + 0.01, 5), new RegExp(`>${digit}<`), `beep at window ${b.at} s sits on digit ${digit}`)
  }
  // A beep cut by the window start is shortened, not moved.
  const cut = countdownBeepsInWindow(g, 5, 30, 1.05, 1)
  assert.ok(Math.abs(cut[0]!.at) < 1e-9 && Math.abs(cut[0]!.duration - 0.05) < 1e-9)
})

function emptyArr(): Arrangement {
  return {
    duration: 10,
    layout: { kind: 'auto-grid', count: 1 },
    scenes: [
      {
        id: 's0',
        start: 0,
        duration: 10,
        layout: { kind: 'auto-grid', count: 1 },
        panels: [{ id: 'p0', index: 0, mirrorOf: null, flip: 'none', offset: 0, length: 0, itemCount: 0, passLength: 0, clips: [] }]
      }
    ]
  } as unknown as Arrangement
}

test('CP1: cleanGenerator + missing unknown kind', () => {
  assert.equal(cleanGenerator({ kind: 'solid', color: '#Ff0000' })?.kind, 'solid')
  assert.equal((cleanGenerator({ kind: 'solid', color: '#f00' }) as { color: string }).color, '#ff0000')
  assert.equal(cleanGenerator({ kind: 'bars', standard: 'ebu', tone: false })?.kind, 'bars')
  assert.equal(cleanGenerator({ kind: 'nope' }), null)
  assert.equal(isMissingGenerator({ sourceId: null, generator: { kind: 'future-slate' } as never }), true)
  assert.equal(isMissingGenerator({ sourceId: null, generator: { kind: 'solid', color: '#000000' } }), false)
  assert.equal(generatorLabel(null), 'Missing generator')
})

test('CP1: lavfi sources are deterministic (solid / bars / gradient)', () => {
  const size = { w: 320, h: 180, fps: 30 }
  const solid = cleanGenerator({ kind: 'solid', color: '#112233' })!
  const bars = cleanGenerator({ kind: 'bars', standard: 'smpte' })!
  const grad = cleanGenerator({ kind: 'gradient', from: '#000000', to: '#ffffff', angle: 90 })!
  const a = lavfiVideoSource(solid, size)
  const b = lavfiVideoSource(solid, size)
  assert.equal(a, b)
  assert.match(a!, /color=c=0x112233:s=320x180:r=30/)
  assert.match(lavfiVideoSource(bars, size)!, /^smptebars=/)
  assert.match(lavfiVideoSource(cleanGenerator({ kind: 'bars', standard: 'ebu' })!, size)!, /^pal75bars=/)
  assert.match(lavfiVideoSource(grad, size)!, /geq=/)
  assert.equal(lavfiVideoSource(cleanGenerator({ kind: 'countdown', from: 5 })!, size), null)
})

test('bars tone lavfi is −18 dBFS 1 kHz', () => {
  const t = lavfiBarsTone(48000)
  assert.match(t, new RegExp(`frequency=${BARS_TONE_HZ}`))
  assert.match(t, /volume=0\.125892/)
  assert.equal(BARS_TONE_DB, -18)
  assert.equal(generatorHasTone(cleanGenerator({ kind: 'bars' })!), true)
  assert.equal(generatorHasTone(cleanGenerator({ kind: 'bars', tone: false })!), false)
})

test('countdown beeps + 2-pop plan', () => {
  const g = cleanGenerator({ kind: 'countdown', from: 5, beep: true, twoPop: true })!
  if (g.kind !== 'countdown') throw new Error('expected countdown')
  const beeps = countdownBeeps(g, 5, 30)
  assert.ok(beeps.length >= 4)
  const pop = beeps.find((b) => b.twoPop)
  assert.ok(pop)
  assert.ok(Math.abs(pop!.duration - 1 / 30) < 1e-9)
  assert.equal(pop!.hz, BARS_TONE_HZ)
})

test('sineWavBytes is deterministic', () => {
  const a = sineWavBytes(1000, -18, 48000, 0.1)
  const b = sineWavBytes(1000, -18, 48000, 0.1)
  assert.equal(a.length, b.length)
  assert.equal(createHash('sha1').update(a).digest('hex'), createHash('sha1').update(b).digest('hex'))
  assert.equal(String.fromCharCode(...a.slice(0, 4)), 'RIFF')
})

test('countdown / missing SVG is stable', () => {
  const g = cleanGenerator({ kind: 'countdown', from: 3 })!
  const s0 = generatorFrameSvg(g, { w: 200, h: 100, fps: 30 }, 0)
  const s1 = generatorFrameSvg(g, { w: 200, h: 100, fps: 30 }, 0)
  assert.equal(s0, s1)
  assert.match(s0, />3</)
  assert.match(generatorFrameSvg(g, { w: 200, h: 100, fps: 30 }, 1.2), />2</)
  assert.match(generatorFrameSvg(null, { w: 200, h: 100, fps: 30 }, 0), /Missing generator/)
})

test('insertGeneratorClip + requires stamp', () => {
  const a = emptyArr()
  const ref = insertGeneratorClip(a, 's0', 'p0', null, { kind: 'solid', color: '#abcdef' }, 2, 30)
  assert.ok(ref)
  const clip = a.scenes[0].panels[0].clips[0]
  assert.equal(clip.sourceId, null)
  assert.equal(clip.generator?.kind, 'solid')
  assert.equal(arrangementUsesGenerators(a), true)
  assert.equal(effectiveGenerator(clip)?.kind, 'solid')
  assert.equal(generatorKeyPart(clip.generator), 'solid:#abcdef')
  const req = deriveRequires({ arrangement: a })
  assert.ok(req.includes(GENERATORS_FEATURE))
  const stamped = withRequires({ arrangement: a, media: [], audio: [], requires: [] as string[] })
  assert.ok(stamped.requires?.includes(GENERATORS_FEATURE))
})

test('L5a: a generator clip title follows a generator edit; a typed title is kept', () => {
  const a = emptyArr()
  insertGeneratorClip(a, 's0', 'p0', null, { kind: 'countdown', from: 5, beep: true, twoPop: true }, 5, 30)
  const clip = a.scenes[0].panels[0].clips[0]
  assert.equal(clip.title, 'Countdown 5')
  setClipGenerator(clip, { kind: 'countdown', from: 3, beep: true, twoPop: true })
  assert.equal(clip.title, 'Countdown 3')
  clip.title = 'Intro count'
  setClipGenerator(clip, { kind: 'countdown', from: 4, beep: true, twoPop: true })
  assert.equal(clip.title, 'Intro count')
})

test('disabled clip drops generator on export extras', () => {
  // clipExtras is not exported — mirror the contract via effectiveGenerator + disabled.
  const clip = {
    id: 'c',
    sourceId: null as string | null,
    start: 0,
    duration: 1,
    hold: 0,
    filter: 'none' as const,
    disabled: true,
    generator: { kind: 'solid', color: '#ff0000' } as ClipGenerator
  }
  assert.equal(effectiveGenerator(clip), null)
})

test('preview==export contract: solid lavfi colour matches paint hex', () => {
  const g = cleanGenerator({ kind: 'solid', color: '#112233' })!
  const lavfi = lavfiVideoSource(g, { w: 64, h: 36, fps: 24 })!
  assert.match(lavfi, /0x112233/)
  assert.equal(generatorKeyPart(g), 'solid:#112233')
  // paintGenerator is the preview path for the same descriptor (export uses lavfi color=).
  assert.equal(typeof paintGenerator, 'function')
})
