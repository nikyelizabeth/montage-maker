import assert from 'node:assert/strict'
import { test } from 'node:test'
import { emptyMusicSection, type MusicSection } from '../src/shared/music/model'
import { GRAPH_OBJECT_RANGES, serializeGraph, validateGraphDescription, type GraphDescription } from '../src/shared/audioGraph'
import { sectionToGraph } from '../src/shared/audioPlayback'
import { OBJECT_PROTOCOL, PROTOCOL_VERSION, requiredVersion, validateRequest } from '../src/shared/audioProtocol'
import { deriveRequires, KNOWN_FEATURES } from '../src/shared/montage/migrate'
import { OBJECT_RANGES } from '../src/shared/music/objectAudio'

// IMM-objects-native-ui-b cp2: objects in the graph only when planObjectRender is active; validation; field-level version; requires stamp.
const obj = { id: 'o1', name: 'Lead', trackId: 't1', azimuth: 40, elevation: 10, distance: 2, size: 0.25, gainDb: -3 }
const section = (format: string | undefined, objectAudio?: unknown): MusicSection =>
  ({
    ...emptyMusicSection(),
    master: { gainDb: 0, ...(format ? { format } : {}) },
    ...(objectAudio ? { objectAudio } : {}),
    tracks: [
      { id: 't1', type: 'audio', name: 'A', gainDb: 0, pan: 0, mute: false, solo: false, clips: [] },
      { id: 't2', type: 'audio', name: 'B', gainDb: 0, pan: 0, mute: false, solo: false, clips: [] }
    ]
  }) as unknown as MusicSection
const graph = (s: MusicSection): GraphDescription => {
  const g = sectionToGraph(s, () => undefined)
  assert.equal(g.ok, true, JSON.stringify(g))
  return (g as { value: GraphDescription }).value
}
const text = (s: MusicSection): string => serializeGraph(graph(s))

test('golden: stereo, unset and object-free graphs are byte-identical with or without object data', () => {
  const data = { objects: [obj], beds: [] }
  assert.equal(text(section(undefined, data)), text(section(undefined)))
  assert.equal(text(section('2.0', data)), text(section('2.0')))
  assert.equal(text(section('5.1', { objects: [], beds: [] })), text(section('5.1')))
  assert.equal(text(section('5.1', { objects: [{ ...obj, trackId: 'gone' }], beds: [] })), text(section('5.1'))) // dangling track: nothing active
  assert.equal(text(section('5.1')).includes('objects'), false)
})

test('wide master with objects: the graph carries them, rounded, and validates', () => {
  const g = graph(section('7.1', { objects: [obj], beds: [] }))
  assert.deepEqual(g.objects, [{ id: 'o1', track: 't1', azimuth: 40, elevation: 10, distance: 2, size: 0.25, gainDb: -3 }])
  assert.equal(validateGraphDescription(JSON.parse(serializeGraph(g))).ok, true)
})

test('graph validation refuses bad object fields', () => {
  const base = { master: 1, masterFormat: '5.1', tracks: [{ id: 't1', clips: [] }] }
  const o = { id: 'o1', track: 't1', azimuth: 0, elevation: 0, distance: 1, size: 0, gainDb: 0 }
  assert.equal(validateGraphDescription({ ...base, objects: [o] }).ok, true)
  assert.equal(validateGraphDescription({ master: 1, tracks: base.tracks, objects: [o] }).ok, false, 'needs a wide master')
  for (const bad of [[], 3, [{ ...o, track: 'zz' }], [{ ...o, azimuth: 181 }], [{ ...o, distance: 0 }], [{ ...o, gainDb: Infinity }], [{ ...o, extra: 1 }], [{ ...o, size: undefined }], [o, o]]) {
    assert.equal(validateGraphDescription({ ...base, objects: bad }).ok, false, JSON.stringify(bad))
  }
  assert.equal(validateGraphDescription({ ...base, objects: Array.from({ length: 129 }, (_, i) => ({ ...o, id: `o${i}` })) }).ok, false)
})

test('graph ranges equal the model ranges', () => {
  for (const k of Object.keys(GRAPH_OBJECT_RANGES) as (keyof typeof GRAPH_OBJECT_RANGES)[]) assert.deepEqual([...GRAPH_OBJECT_RANGES[k]], [OBJECT_RANGES[k].min, OBJECT_RANGES[k].max], k)
})

test('field-level version: only a graph with objects (or an object lane) needs the object protocol', () => {
  const g = graph(section('5.1', { objects: [obj], beds: [] }))
  assert.equal(requiredVersion('setGraph', { graph: g }), OBJECT_PROTOCOL)
  assert.equal(requiredVersion('setGraph', { graph: graph(section('5.1')) }), 36)
  assert.equal(requiredVersion('setGraph', { graph: graph(section(undefined)) }) < 36, true)
  assert.equal(requiredVersion('setAutomation', { lanes: [{ kind: 'objectAzimuth' }] }), OBJECT_PROTOCOL)
  assert.equal(OBJECT_PROTOCOL, 45, 'the native ObjectRenderer ships with protocol 45')
  assert.ok(PROTOCOL_VERSION >= OBJECT_PROTOCOL, 'later protocols (46 = monitorCalibration) build on it')
  assert.equal(validateRequest({ type: 'setGraph', graph: { ...g, objects: [{ ...g.objects![0], azimuth: 999 }] } } as never).ok, false)
})

test('requires: immersive-objects is known and stamped only with objects or beds', () => {
  assert.ok(KNOWN_FEATURES.includes('immersive-objects'))
  const arrangement = { scenes: [] } as unknown as Parameters<typeof deriveRequires>[0]['arrangement']
  assert.deepEqual(deriveRequires({ arrangement, music: section(undefined) }), [])
  assert.deepEqual(deriveRequires({ arrangement, music: section(undefined, { objects: [], beds: [] }) }), [])
  assert.deepEqual(deriveRequires({ arrangement, music: section(undefined, { objects: [obj], beds: [] }) }), ['immersive-objects'])
})
