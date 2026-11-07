import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyMusicCommand, emptyMusicSection, readMusic, type MusicCommand, type MusicSection } from '../src/shared/music/model'
import { buildGraphDescription, serializeGraph, validateGraphDescription } from '../src/shared/audioGraph'
import { sectionToGraph } from '../src/shared/audioPlayback'

// MX-4: project pan law, model/ops/graph side. The native mixer side is in native/audio-service/test/rt_test.cpp (testPanLaws).
const section = (): MusicSection =>
  ({ ...emptyMusicSection(), tracks: [{ id: 't1', type: 'audio', name: 'A', gainDb: 0, pan: 0.5, mute: false, solo: false, clips: [] }] }) as unknown as MusicSection
const apply = (s: MusicSection, cmd: MusicCommand): MusicSection => {
  const r = applyMusicCommand(s, cmd)
  assert.equal(r.ok, true, r.ok ? '' : r.reason)
  return (r as { section: MusicSection }).section
}
const graphOf = (s: MusicSection) => {
  const g = sectionToGraph(s, () => undefined)
  assert.equal(g.ok, true)
  return (g as { value: Parameters<typeof serializeGraph>[0] }).value
}

test('default law: an untouched project writes no panLaw, so its graph text is exactly as before', () => {
  const g = graphOf(section())
  assert.equal(g.panLaw, undefined)
  assert.equal(serializeGraph(g).includes('panLaw'), false)
  // setting the default removes the field again (round trip)
  const s1 = apply(section(), { op: 'setPanLaw', panLawDb: -6 })
  const s2 = apply(s1, { op: 'setPanLaw', panLawDb: -3 })
  assert.equal('panLawDb' in s2.master, false)
  assert.equal(serializeGraph(graphOf(s2)), serializeGraph(g))
})

test('setPanLaw: each law reaches the graph; unknown laws are refused; the old section is not mutated', () => {
  const s0 = section()
  for (const law of [0, -4.5, -6]) {
    const s1 = apply(s0, { op: 'setPanLaw', panLawDb: law })
    assert.equal(s1.master.panLawDb, law)
    assert.equal(graphOf(s1).panLaw, law)
    assert.ok(serializeGraph(graphOf(s1)).includes(`"panLaw":${law}`))
  }
  assert.equal('panLawDb' in s0.master, false)
  for (const bad of [-2, 3, -7, NaN, -4.4, '0' as never]) assert.equal(applyMusicCommand(s0, { op: 'setPanLaw', panLawDb: bad as number }).ok, false)
})

test('graph validation: only 0 / -3 / -4.5 / -6 are accepted', () => {
  for (const ok of [0, -3, -4.5, -6]) assert.equal(validateGraphDescription({ panLaw: ok, tracks: [] }).ok, true)
  for (const bad of [-1, 1, -5, '-3', null, NaN]) assert.equal(validateGraphDescription({ panLaw: bad, tracks: [] }).ok, false)
  assert.equal(buildGraphDescription({ sampleRate: 48000, panLawDb: -6, tracks: [] }).ok, true)
})

test('saved project: a pan law survives write/read, an unknown value is refused, an old project without one reads as default', () => {
  const s = apply(section(), { op: 'setPanLaw', panLawDb: -4.5 })
  const back = readMusic(JSON.parse(JSON.stringify(s)))
  assert.equal(back.status, 'ok')
  assert.equal((back as { section: MusicSection }).section.master.panLawDb, -4.5)
  const bad = JSON.parse(JSON.stringify(s))
  bad.master.panLawDb = -2
  assert.notEqual(readMusic(bad).status, 'ok')
  const old = readMusic(JSON.parse(JSON.stringify(section())))
  assert.equal(old.status, 'ok')
  assert.equal('panLawDb' in (old as { section: MusicSection }).section.master, false)
})
