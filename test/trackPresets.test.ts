// R12b track / strip presets: capture, validation, no silent overwrite, apply as ONE batch (new + existing track), name-based
// routing with reported skips, plugin state rules for protected projects.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyMusicCommand, emptyMusicSection, type MusicCommand, type MusicSection } from '../src/shared/music/model'
import { newSlot, makeBlob, withState } from '../src/shared/plugins/pluginState'
import { addTrackPreset, capturePreset, emptyTrackPresetStore, parseTrackPresetStore, removeTrackPreset, trackPresetCommand, trackPresetProblem, type TrackPreset } from '../src/shared/music/trackPresets'

let n = 0
const id = (): string => `i${++n}`
const run = (s: MusicSection, c: MusicCommand): MusicSection => {
  const r = applyMusicCommand(s, c)
  assert.equal(r.ok, true, JSON.stringify(r))
  return (r as { section: MusicSection }).section
}
/** The preset of a capture that must have worked. */
const take = (s: MusicSection, track: string, over: Partial<typeof o> = {}): TrackPreset => {
  const c = capturePreset(s, track, { ...o, ...over })
  assert.equal(c.ok, true)
  return (c as { ok: true; preset: TrackPreset }).preset
}
const o = { id: 'tp1', name: 'Vox', kind: 'strip' as const, savedAt: '2026-11-14T00:00:00Z', protectedProject: false, profileEncrypted: false }
const fx = { uid: 'fx-uid', name: 'Verb', vendor: 'V', version: '1', format: 'VST3' as const, category: 'effect' as const, layouts: [] }

function project(): MusicSection {
  let s = emptyMusicSection()
  s = run(s, { op: 'addTrack', id: 'ret', name: 'Hall', type: 'aux' })
  s = run(s, { op: 'addTrack', id: 'bus', name: 'Vocals', type: 'bus' })
  s = run(s, { op: 'addTrack', id: 'a1', name: 'Lead', type: 'audio' })
  s = run(s, { op: 'setTrack', id: 'a1', gainDb: -6, pan: 0.25, color: '#ff8800', inputTrimDb: 3, invert: true })
  s = run(s, { op: 'setSend', trackId: 'a1', send: { id: 's1', to: 'ret', level: 0.5, post: true } })
  s = run(s, { op: 'setOutput', id: 'a1', to: 'bus' })
  s = run(s, { op: 'setInserts', target: 'a1', inserts: [{ id: 'e1', type: 'compressor', bypass: false, mix: 1, params: [-24, 4, 12, 150, 6, 2] }] })
  const slot = withState(newSlot('p1', fx), makeBlob(new Uint8Array([1, 2, 3, 4]), '1'))
  s = run(s, { op: 'setPluginSlots', target: 'a1', slots: [slot] })
  return s
}

test('capture keeps strip settings, names routing, never clips or notes', () => {
  const c = capturePreset(project(), 'a1', o)
  assert.equal(c.ok, true)
  if (!c.ok) return
  const b = c.preset.body
  assert.deepEqual([b.gainDb, b.pan, b.color, b.inputTrimDb, b.invert, b.output], [-6, 0.25, '#ff8800', 3, true, 'Vocals'])
  assert.deepEqual(b.sends, [{ to: 'Hall', level: 0.5, post: true }])
  assert.equal(b.inserts?.length, 1)
  assert.equal(b.pluginSlots?.length, 1)
  assert.equal('clips' in b, false)
  assert.equal(trackPresetProblem(c.preset), null)
})

test('protected project: plugin state needs the profile encryption; no plugin state is fine', () => {
  const s = project()
  const blocked = capturePreset(s, 'a1', { ...o, protectedProject: true })
  assert.equal(blocked.ok, false)
  assert.equal(capturePreset(s, 'a1', { ...o, protectedProject: true, profileEncrypted: true }).ok, true)
  assert.equal(capturePreset(s, 'ret', { ...o, protectedProject: true }).ok, true)
  assert.equal(capturePreset(emptyMusicSection(), 'nope', o).ok, false)
})

test('a same-name preset is never replaced without overwrite; delete needs a real id', () => {
  const p = take(project(), 'a1')
  const a =addTrackPreset(emptyTrackPresetStore(), p)
  assert.equal(a.ok, true)
  if (!a.ok) return
  const dup = addTrackPreset(a.store, { ...p, id: 'tp2', name: 'VOX' })
  assert.deepEqual([dup.ok, (dup as { exists?: boolean }).exists], [false, true])
  const over = addTrackPreset(a.store, { ...p, id: 'tp2', name: 'VOX' }, true)
  assert.equal(over.ok && over.store.presets.length, 1)
  assert.equal(removeTrackPreset(a.store, 'zz').ok, false)
  const r = removeTrackPreset(a.store, 'tp1')
  assert.equal(r.ok && r.store.presets.length, 0)
})

test('invalid presets and stores are refused, never clamped', () => {
  const p = take(project(), 'a1') as unknown as Record<string, unknown> & { body: object }
  for (const bad of [{ ...p, name: '' }, { ...p, kind: 'x' }, { ...p, body: { ...(p.body as object), gainDb: 99 } }, { ...p, body: { ...(p.body as object), color: 'red' } }, { ...p, id: '../x' }]) assert.notEqual(trackPresetProblem(bad), null)
  assert.equal(parseTrackPresetStore({ version: 2, presets: [] }), null)
  assert.equal(parseTrackPresetStore({ version: 1, presets: [p, p] }), null)
  assert.notEqual(parseTrackPresetStore({ version: 1, presets: [p] }), null)
})

test('apply to a new track is ONE batch and rebuilds the strip with fresh ids', () => {
  const s = project()
  const p = take(s, 'a1')
  const r = trackPresetCommand(s, p, { kind: 'new', trackId: 'n1', name: 'Lead 2' }, id)
  assert.equal(r.ok, true)
  if (!r.ok) return
  assert.equal(r.command.op, 'batch')
  assert.deepEqual(r.skipped, [])
  const next = run(s, r.command)
  const t = next.tracks.find((x) => x.id === 'n1')!
  assert.deepEqual([t.type, t.gainDb, t.pan, t.invert, t.inputTrimDb, t.output?.to], ['audio', -6, 0.25, true, 3, 'bus'])
  assert.equal(t.sends?.[0]?.to, 'ret')
  assert.notEqual(t.inserts?.[0]?.id, 'e1')
  assert.notEqual((t.pluginSlots as { id: string }[])[0]!.id, 'p1')
  assert.equal(next.tracks.length, s.tracks.length + 1)
})

test('apply to an existing track replaces its strip; routing with no match is skipped and reported', () => {
  let s = project()
  const p = take(s, 'a1')
  s = run(s, { op: 'addTrack', id: 'a2', name: 'Other', type: 'audio' })
  s = run(s, { op: 'setSend', trackId: 'a2', send: { id: 'old', to: 'ret', level: 1, post: false } })
  const full = trackPresetCommand(s, p, { kind: 'existing', trackId: 'a2' }, id)
  assert.equal(full.ok, true)
  if (!full.ok) return
  const t = run(s, full.command).tracks.find((x) => x.id === 'a2')!
  assert.deepEqual(t.sends?.map((x) => x.level), [0.5])
  // a project without the "Hall" return and "Vocals" bus
  let bare = emptyMusicSection()
  bare = run(bare, { op: 'addTrack', id: 'b1', name: 'B', type: 'audio' })
  const part = trackPresetCommand(bare, p, { kind: 'existing', trackId: 'b1' }, id)
  assert.equal(part.ok, true)
  if (!part.ok) return
  assert.equal(part.skipped.length, 2)
  assert.equal(run(bare, part.command).tracks[0]!.output, undefined)
})

test('locked and unknown tracks refuse; an instrument-track preset skips strip-only settings', () => {
  let s = project()
  const p = take(s, 'a1')
  s = run(s, { op: 'setTrack', id: 'a1', locked: true })
  assert.equal(trackPresetCommand(s, p, { kind: 'existing', trackId: 'a1' }, id).ok, false)
  assert.equal(trackPresetCommand(s, p, { kind: 'existing', trackId: 'zz' }, id).ok, false)
  s = run(s, { op: 'addMidiTrack', id: 'm1', name: 'Keys' })
  const r = trackPresetCommand(s, p, { kind: 'existing', trackId: 'm1' }, id)
  assert.equal(r.ok, true)
  if (!r.ok) return
  assert.ok(r.skipped.length >= 3, r.skipped.join('|'))
  run(s, r.command)
})
