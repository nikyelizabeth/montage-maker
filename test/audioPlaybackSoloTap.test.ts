// MX2j cp2: AFL/PFL solo reaches the live graph (playbackSoloPlan) and the engine taps (AudioEngineSession.setSoloTaps).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { emptyMusicSection, type MusicSection } from '../src/shared/music/model'
import { playbackSoloPlan, sectionToGraph } from '../src/shared/audioPlayback'
import { AudioEngineSession } from '../src/main/audioEngine'
import type { AudioService } from '../src/main/audioService'
import type { GraphDescription } from '../src/shared/audioGraph'

const track = (id: string, extra: Record<string, unknown> = {}) => ({ id, type: 'audio', name: id, gainDb: 0, pan: 0, mute: false, solo: false, clips: [], ...extra })
const section = (tracks: Record<string, unknown>[]): MusicSection => ({ ...emptyMusicSection(), tracks }) as unknown as MusicSection
const graphOf = (s: MusicSection): GraphDescription => {
  const g = sectionToGraph(s, () => undefined)
  assert.equal(g.ok, true)
  return (g as { value: GraphDescription }).value
}
const muted = (g: GraphDescription): Record<string, boolean> => Object.fromEntries(g.tracks.map((t) => [t.id, t.mute === true]))

test('in place: the section and graph are exactly today\'s (solo applied in the graph), no taps', () => {
  const s = section([track('a', { solo: true }), track('b')])
  const p = playbackSoloPlan(s, 'in-place')
  assert.equal(p.section, s)
  assert.equal(p.taps.size, 0)
  assert.deepEqual(graphOf(p.section), graphOf(s))
  assert.deepEqual(muted(graphOf(p.section)), { a: false, b: true })
})

test('AFL/PFL: the main graph has no solo applied (mute still does); soloed tracks get tap 1 (AFL) / 2 (PFL); folders tap their members', () => {
  const s = section([track('a', { solo: true }), track('b'), track('c', { mute: true }), { id: 'f', type: 'folder', name: 'F', gainDb: 0, pan: 0, mute: false, solo: true }, track('d', { parent: 'f' })])
  const afl = playbackSoloPlan(s, 'afl')
  assert.deepEqual(muted(graphOf(afl.section)), { a: false, b: false, c: true, f: false, d: false })
  assert.deepEqual([...afl.taps], [['a', 1], ['d', 1]])
  assert.equal(s.tracks[0]!.solo, true) // the project section is not changed
  const pfl = playbackSoloPlan(s, 'pfl')
  assert.deepEqual([...pfl.taps], [['a', 2], ['d', 2]])
  assert.deepEqual(graphOf(pfl.section), graphOf(afl.section))
  // nothing soloed: the same section object, no taps
  const none = section([track('a')])
  assert.equal(playbackSoloPlan(none, 'afl').section, none)
  assert.equal(playbackSoloPlan(none, 'afl').taps.size, 0)
})

function fakeService(protocolVersion = 22) {
  const sent: Record<string, unknown>[] = []
  let ready: () => void = () => {}
  const service = {
    status: 'ready',
    protocolVersion,
    addReadyListener: (fn: () => void) => { ready = fn },
    addEventListener: () => {},
    request: async (r: Record<string, unknown>) => { sent.push(r); return { type: 'reply', id: 1, ok: true, result: {} } }
  } as unknown as AudioService
  return { service, sent, fireReady: () => ready() }
}
const taps = (sent: Record<string, unknown>[]) => sent.filter((r) => r['type'] === 'setTrack').map((r) => [r['track'], r['tap']])

test('engine taps: only differences go out; un-solo sends tap 0; nothing below protocol 22', async () => {
  const f = fakeService()
  const e = new AudioEngineSession(f.service)
  await e.setGraph(graphOf(section([track('a'), track('b')])))
  assert.deepEqual(await e.setSoloTaps(new Map()), { ok: true })
  assert.deepEqual(taps(f.sent), []) // in place / nothing soloed: no request at all
  await e.setSoloTaps(new Map([['a', 1]]))
  await e.setSoloTaps(new Map([['a', 1]]))
  assert.deepEqual(taps(f.sent), [['a', 1]])
  await e.setSoloTaps(new Map([['a', 2]]))
  await e.setSoloTaps(new Map())
  assert.deepEqual(taps(f.sent), [['a', 1], ['a', 2], ['a', 0]])

  const old = fakeService(21)
  const e2 = new AudioEngineSession(old.service)
  await e2.setGraph(graphOf(section([track('a')])))
  assert.equal((await e2.setSoloTaps(new Map([['a', 1]]))).ok, false)
  assert.deepEqual(taps(old.sent), [])
})

test('engine taps: a removed tapped track makes new tracks get an explicit 0; a restarted service gets the taps again', async () => {
  const f = fakeService()
  const e = new AudioEngineSession(f.service)
  await e.setGraph(graphOf(section([track('a'), track('b')])))
  await e.setSoloTaps(new Map([['a', 1]]))
  await e.setGraph(graphOf(section([track('b'), track('n')])))
  await e.setSoloTaps(new Map())
  assert.deepEqual(taps(f.sent), [['a', 1], ['b', 0], ['n', 0]])
  await e.setSoloTaps(new Map([['n', 2]]))
  f.sent.length = 0
  f.fireReady()
  await new Promise((r) => setTimeout(r, 0))
  assert.deepEqual(f.sent.map((r) => r['type']), ['setGraph', 'setTrack'])
  assert.deepEqual(taps(f.sent), [['n', 2]])
})
