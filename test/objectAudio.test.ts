import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  addBed, addObject, isEmptyObjectAudio, objectMatrix, objectWithLanes, parseObjectAudio, planObjectRender, polarToXyz, removeObject, updateObject, xyzToPolar,
  ObjectAudioError, type MusicObject,
} from '../src/shared/music/objectAudio'
import { applyMusicCommand, commandLabel, emptyMusicSection, readMusic, type MusicSection } from '../src/shared/music/model'
import { surroundPanMatrix, surroundPannerLayout } from '../src/shared/music/surroundPan'

const obj = (over: Record<string, unknown> = {}): Record<string, unknown> => ({ id: 'o1', name: 'Bird', trackId: 't1', ...over })

test('parse fills defaults, keeps unknown fields, rejects bad ranges', () => {
  const s = parseObjectAudio({ objects: [obj({ future: 7 })] })
  assert.equal(s.objects[0].distance, 1)
  assert.equal(s.objects[0].future, 7)
  assert.throws(() => parseObjectAudio({ objects: [obj({ azimuth: 181 })] }), ObjectAudioError)
  assert.throws(() => parseObjectAudio({ objects: [obj({ elevation: Number.NaN })] }), ObjectAudioError)
  assert.throws(() => parseObjectAudio({ objects: [obj({ distance: 0 })] }), ObjectAudioError)
  assert.throws(() => parseObjectAudio({ objects: [obj(), obj()] }), /used twice/)
  assert.throws(() => parseObjectAudio({ beds: [{ id: 'b', name: 'Bed', trackId: 't', layout: '9.1' }] }), /layout/)
})

test('add / update / remove return new sections and never change the input', () => {
  const a = addObject(undefined, obj())
  const frozen = JSON.stringify(a)
  const b = updateObject(a, 'o1', { azimuth: 45 })
  assert.equal(b.objects[0].azimuth, 45)
  assert.equal(JSON.stringify(a), frozen)
  assert.throws(() => updateObject(a, 'nope', {}), /no such object/)
  assert.throws(() => updateObject(a, 'o1', { azimuth: 999 }), ObjectAudioError)
  const c = removeObject(b, 'o1')
  assert.equal(isEmptyObjectAudio(c), true)
  assert.equal(addBed(c, { id: 'b1', name: 'Bed', trackId: 't2', layout: '5.1' }).beds.length, 1)
})

test('xyz view round-trips and clamps', () => {
  const o = { azimuth: 30, elevation: 20, distance: 3 }
  const back = xyzToPolar(polarToXyz(o))
  assert.ok(Math.abs(back.azimuth - 30) < 1e-9 && Math.abs(back.elevation - 20) < 1e-9 && Math.abs(back.distance - 3) < 1e-9)
  assert.equal(polarToXyz({ azimuth: 0, elevation: 0, distance: 1 }).y, 1)
  assert.ok(polarToXyz({ azimuth: 90, elevation: 0, distance: 1 }).x < 0, 'left is negative x')
  assert.equal(xyzToPolar({ x: 0, y: 0, z: -2 }).elevation, 0, 'below the ear plane clamps')
  assert.equal(xyzToPolar({ x: 0, y: 0, z: 0 }).distance, 0.1)
})

test('object at a speaker position feeds that speaker; reference distance equals the shared panner law', () => {
  const L = surroundPannerLayout('5.1')
  const left = L.ear.find((s) => s.role === 'L')!
  const o = parseObjectAudio({ objects: [obj({ azimuth: left.azimuth })] }).objects[0]
  const m = objectMatrix('5.1', o, 1)
  assert.ok(Math.abs(m.gains[left.index] - 1) < 1e-9)
  for (let ch = 0; ch < m.destCount; ch++) if (ch !== left.index) assert.ok(Math.abs(m.gains[ch]) < 1e-9)
  const ref = surroundPanMatrix('5.1', { azimuth: 17, elevation: 0, spread: 0, width: 60, lfe: 0 }, 1)
  const o2 = objectMatrix('5.1', { ...o, azimuth: 17 } as MusicObject, 1)
  assert.deepEqual(Array.from(o2.gains), Array.from(ref.gains))
})

test('constant power sweep, distance falls off, gain applies', () => {
  for (let az = -180; az <= 180; az += 7) {
    const m = objectMatrix('7.1.4', parseObjectAudio({ objects: [obj({ azimuth: az, elevation: 30 })] }).objects[0], 1)
    let p = 0
    for (const g of m.gains) p += g * g
    assert.ok(Math.abs(p - 1) < 1e-9, `power at ${az}`)
  }
  const near = objectMatrix('5.1', parseObjectAudio({ objects: [obj({ distance: 1 })] }).objects[0], 1)
  const far = objectMatrix('5.1', parseObjectAudio({ objects: [obj({ distance: 4 })] }).objects[0], 1)
  assert.ok(Math.abs(far.gains[2] * 4 - near.gains[2]) < 1e-9 || far.gains.some((g, i) => Math.abs(g * 4 - near.gains[i]) < 1e-9))
  const quiet = objectMatrix('5.1', parseObjectAudio({ objects: [obj({ gainDb: -6.0206 })] }).objects[0], 1)
  assert.ok(Math.abs(quiet.gains[2] * 2 - near.gains[2]) < 1e-3)
})

test('lanes replace position at one moment (sample-boundary evaluation is the caller\'s lane value)', () => {
  const o = parseObjectAudio({ objects: [obj()] }).objects[0]
  const at = objectWithLanes(o, { azimuth: 0.75, elevation: 1 })
  assert.equal(at.azimuth, 90)
  assert.equal(at.elevation, 90)
  assert.equal(objectWithLanes(o, { azimuth: Number.NaN }).azimuth, -180)
})

const section = (): MusicSection =>
  ({ ...emptyMusicSection(), tracks: [{ id: 't1', type: 'audio', name: 'A', gainDb: 0, pan: 0, mute: false, solo: false, clips: [] }] }) as unknown as MusicSection

test('setObjectAudio: one undoable edit, validated, key omitted when empty, old projects byte-stable', () => {
  const base = section()
  const before = JSON.stringify(base)
  const r = applyMusicCommand(base, { op: 'setObjectAudio', objectAudio: { objects: [obj()], beds: [] } })
  assert.equal(r.ok, true, JSON.stringify(r))
  const withObj = (r as { section: MusicSection }).section
  assert.equal(withObj.objectAudio?.objects.length, 1)
  assert.equal(JSON.stringify(base), before, 'input untouched (undo = previous section)')
  assert.equal(commandLabel({ op: 'setObjectAudio', objectAudio: null }), 'Change objects')
  // empty or null removes the key, so the resave equals the original bytes
  const empty = applyMusicCommand(withObj, { op: 'setObjectAudio', objectAudio: { objects: [], beds: [] } })
  assert.equal(JSON.stringify((empty as { section: MusicSection }).section), before)
  const cleared = applyMusicCommand(withObj, { op: 'setObjectAudio', objectAudio: null })
  assert.equal(JSON.stringify((cleared as { section: MusicSection }).section), before)
  // refusals: bad range, unknown track
  assert.equal(applyMusicCommand(base, { op: 'setObjectAudio', objectAudio: { objects: [obj({ size: 2 })] } }).ok, false)
  assert.equal(applyMusicCommand(base, { op: 'setObjectAudio', objectAudio: { objects: [obj({ trackId: 'zz' })] } }).ok, false)
  // a saved section with objects validates on load; an invalid one is refused
  assert.equal(readMusic(JSON.parse(JSON.stringify(withObj))).status, 'ok')
  assert.equal(readMusic({ ...JSON.parse(JSON.stringify(withObj)), objectAudio: { objects: [obj({ azimuth: 500 })], beds: [] } }).status, 'corrupt')
})

test('stereo, mono, unset master and zero objects load no object stage', () => {
  const s = parseObjectAudio({ objects: [obj()] })
  const ch = (): 1 | 2 => 1
  assert.deepEqual(planObjectRender(undefined, s, ch), { active: false })
  assert.deepEqual(planObjectRender('2.0' as never, s, ch), { active: false })
  assert.deepEqual(planObjectRender('5.1', undefined, ch), { active: false })
  assert.deepEqual(planObjectRender('5.1', { objects: [], beds: [] }, ch), { active: false })
  assert.deepEqual(planObjectRender('5.1', s, () => undefined), { active: false })
  const on = planObjectRender('5.1', s, ch)
  assert.equal(on.active, true)
})
