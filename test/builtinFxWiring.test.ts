// 3589a NATIVE-builtin-fx-live-and-export-wiring: saved built-in inserts reach the engine graph (live playback and the offline
// mix render both mix that graph), insert-only edits go out as setInsert (no graph swap), and the graph stays the only copy of
// the chains across a service restart. The native null/PDC/multicore/allocation fixtures are in native/.../rt_test.cpp.
import assert from 'node:assert/strict'
import test from 'node:test'
import { AudioEngineSession } from '../src/main/audioEngine'
import type { AudioService } from '../src/main/audioService'
import { insertOnlyChanges, serializeGraph, validateGraphDescription, type GraphDescription } from '../src/shared/audioGraph'
import { chainProblem, defaultParams, INSERT_TYPE_ID, newInsert, type MusicInsert } from '../src/shared/audioInserts'
import { sectionToGraph } from '../src/shared/audioPlayback'
import type { AudioReply } from '../src/shared/audioProtocol'
import { applyMusicCommand } from '../src/shared/music/model'
import { starterMusicSection } from '../src/shared/music/starter'

const handleOf = (): number => 1

function songWithChains() {
  const s = starterMusicSection()
  const [t0, t1] = s.tracks
  const comp = { ...newInsert('c1', 'compressor'), params: [-24, 4, 5, 100, 6, 2] }
  const delay = { ...newInsert('d1', 'delay'), bypass: true }
  t0!.inserts = [newInsert('e1', 'eq'), comp]
  t1!.inserts = [delay, newInsert('r1', 'reverb')]
  s.master.inserts = [newInsert('m1', 'compressor'), newInsert('m2', 'limiter')]
  return s
}

test('sectionToGraph carries master + track chains in order with type id, bypass, dry/wet and parameters', () => {
  const s = songWithChains()
  const g = sectionToGraph(s, handleOf)
  assert.ok(g.ok, g.ok ? '' : g.error)
  if (!g.ok) return
  const byId = new Map(g.value.tracks.map((t) => [t.id, t]))
  assert.deepEqual(byId.get(s.tracks[0]!.id)!.inserts, [
    { kind: INSERT_TYPE_ID.eq, bypass: false, mix: 1, params: defaultParams('eq') },
    { kind: INSERT_TYPE_ID.compressor, bypass: false, mix: 1, params: [-24, 4, 5, 100, 6, 2] }
  ])
  assert.deepEqual(byId.get(s.tracks[1]!.id)!.inserts, [
    // the stored (canonical, 1.6.10-length) form; native fills the appended defaults
    { kind: INSERT_TYPE_ID.delay, bypass: true, mix: 0.3, params: defaultParams('delay').slice(0, 4) },
    { kind: INSERT_TYPE_ID.reverb, bypass: false, mix: 0.25, params: defaultParams('reverb').slice(0, 3) }
  ])
  assert.deepEqual(g.value.masterInserts?.map((x) => x.kind), [INSERT_TYPE_ID.compressor, INSERT_TYPE_ID.limiter])
  // reordered chain (undoable setInserts command) -> reordered graph positions
  const re = applyMusicCommand(s, { op: 'setInserts', target: s.tracks[1]!.id, inserts: [s.tracks[1]!.inserts![1]!, s.tracks[1]!.inserts![0]!] })
  assert.ok(re.ok)
  if (!re.ok) return
  const g2 = sectionToGraph(re.section, handleOf)
  assert.ok(g2.ok)
  if (!g2.ok) return
  assert.deepEqual(g2.value.tracks.find((t) => t.id === s.tracks[1]!.id)!.inserts!.map((x) => [x.kind, x.bypass]), [[INSERT_TYPE_ID.reverb, false], [INSERT_TYPE_ID.delay, true]])
  // serialised text carries the chains; a project without inserts serialises exactly as before (no inserts keys)
  assert.match(serializeGraph(g.value), /"masterInserts":\[\{"kind":4/)
  const plain = sectionToGraph(starterMusicSection(), handleOf)
  assert.ok(plain.ok && !/inserts/i.test(serializeGraph(plain.value)) && plain.value.tracks.every((t) => !('inserts' in t)))
})

test('chainProblem and the graph validator still guard the chains', () => {
  const s = songWithChains()
  const corrupt = { ...s.tracks[0]!.inserts![0]!, params: [1] } as MusicInsert
  assert.match(chainProblem([corrupt])!, /parameters/)
  assert.equal(applyMusicCommand(s, { op: 'setInserts', target: s.tracks[0]!.id, inserts: [corrupt] }).ok, false)
  const base: GraphDescription = { tracks: [{ id: 't', inserts: [{ kind: 1, bypass: false, mix: 1, params: [] }] }] }
  assert.ok(validateGraphDescription(base).ok)
  const bad = (inserts: unknown, why: RegExp) => assert.match((validateGraphDescription({ tracks: [{ id: 't', inserts }] }) as { error: string }).error, why)
  bad([{ kind: 17, bypass: false, mix: 1, params: [] }], /unknown processor/) // 16 = multiband compressor is the last known kind
  bad([{ kind: 9, bypass: false, mix: 1, params: new Array(33).fill(0) }], /parameter/)
  bad([{ kind: 1, bypass: false, mix: 2, params: [] }], /dry\/wet/)
  bad([{ kind: 1, bypass: 'no', mix: 1, params: [] }], /bypass/)
  bad([{ kind: 1, bypass: false, mix: 1, params: [Number.NaN] }], /parameter/)
  bad([{ kind: 1, bypass: false, mix: 1, params: [], extra: 1 }], /bad insert/)
  bad(Array.from({ length: 7 }, () => ({ kind: 1, bypass: false, mix: 1, params: [] })), /too many inserts/)
  const nine = { tracks: Array.from({ length: 9 }, (_, i) => ({ id: `r${i}`, inserts: [{ kind: 8, bypass: false, mix: 0.2, params: [] }] })) }
  assert.match((validateGraphDescription(nine) as { error: string }).error, /more than 8 delay or reverb/)
  assert.match((validateGraphDescription({ tracks: [], masterInserts: [{ kind: 0, bypass: false, mix: 1, params: [], x: 1 }] }) as { error: string }).error, /bad insert/)
  // ARCH-builtin-fx-format-v2-g4: an unknown processor type in a (newer) section plays as an empty, bypassed position
  // (the mix render refuses it: musicAvailability.test.ts)
  const newer = songWithChains()
  ;(newer.tracks[0]!.inserts![0] as { type: string }).type = 'chorus'
  const r = sectionToGraph(newer, handleOf)
  assert.ok(r.ok)
  if (r.ok) assert.deepEqual(r.value.tracks.find((t) => t.id === newer.tracks[0]!.id)?.inserts?.[0], { kind: 0, bypass: true, mix: 1, params: [] })
})

test('insertOnlyChanges: a knob move, a reorder and a removal are position updates; anything else needs the whole graph', () => {
  const g = sectionToGraph(songWithChains(), handleOf)
  assert.ok(g.ok)
  if (!g.ok) return
  const prev = g.value
  const a = prev.tracks.findIndex((t) => t.inserts?.[0]?.kind === INSERT_TYPE_ID.eq)
  const b = prev.tracks.findIndex((t) => t.inserts?.[0]?.kind === INSERT_TYPE_ID.delay)
  assert.ok(a >= 0 && b >= 0)
  const clone = (): GraphDescription => structuredClone(prev)
  assert.deepEqual(insertOnlyChanges(prev, clone()), [])
  const knob = clone()
  knob.tracks[a]!.inserts![1]!.params[0] = -30
  assert.deepEqual(insertOnlyChanges(prev, knob), [{ track: prev.tracks[a]!.id, pos: 1, insert: knob.tracks[a]!.inserts![1] }])
  const swap = clone()
  swap.tracks[b]!.inserts!.reverse()
  assert.deepEqual(insertOnlyChanges(prev, swap)!.map((c) => [c.track, c.pos]), [[prev.tracks[b]!.id, 0], [prev.tracks[b]!.id, 1]])
  const removed = clone()
  removed.masterInserts = removed.masterInserts!.slice(0, 1)
  assert.deepEqual(insertOnlyChanges(prev, removed), [{ track: '@master', pos: 1, insert: null }])
  const gain = clone()
  gain.tracks[a]!.gain = 0.5
  assert.equal(insertOnlyChanges(prev, gain), null)
  const fewer = clone()
  fewer.tracks.pop()
  assert.equal(insertOnlyChanges(prev, fewer), null)
})

function fakeService() {
  const sent: Record<string, unknown>[] = []
  let refuseInsert = false
  const ok: AudioReply = { type: 'reply', id: 1, ok: true, result: {} }
  let ready: () => void = () => {}
  const service = {
    status: 'ready',
    addReadyListener: (f: () => void) => { ready = f },
    addEventListener: () => {},
    request: (r: Record<string, unknown>) => {
      sent.push(r)
      if (r['type'] === 'setInsert' && refuseInsert) return Promise.resolve({ type: 'reply', id: 1, ok: false, error: 'refused' } as AudioReply)
      return Promise.resolve(ok)
    }
  } as unknown as AudioService
  return { service, sent, refuse: (v: boolean) => { refuseInsert = v }, restart: () => ready() }
}

test('engine session: insert-only changes are sent as setInsert (no graph swap); a refusal falls back to the whole graph; a restart rebuilds the chains from the graph', async () => {
  const g = sectionToGraph(songWithChains(), handleOf)
  assert.ok(g.ok)
  if (!g.ok) return
  const f = fakeService()
  const engine = new AudioEngineSession(f.service)
  assert.ok((await engine.setGraph(g.value)).ok)
  assert.deepEqual(f.sent.map((r) => r['type']), ['setGraph'])
  const a = g.value.tracks.findIndex((t) => t.inserts?.[0]?.kind === INSERT_TYPE_ID.eq)
  const knob = structuredClone(g.value)
  knob.tracks[a]!.inserts![0]!.params[1] = 3
  f.sent.length = 0
  // two calls in a row: serialised, the second diffs against the first
  const knob2 = structuredClone(knob)
  knob2.masterInserts![0]!.bypass = true
  await Promise.all([engine.setGraph(knob), engine.setGraph(knob2)])
  assert.deepEqual(f.sent.map((r) => [r['type'], r['track'], r['pos']]), [['setInsert', g.value.tracks[a]!.id, 0], ['setInsert', '@master', 0]])
  assert.equal(f.sent[0]!['kind'], INSERT_TYPE_ID.eq)
  assert.equal(engine.insertOnlyUpdates, 2)
  assert.deepEqual(engine.state.graph, knob2)
  // a refused position: the whole graph goes out instead
  f.sent.length = 0
  f.refuse(true)
  const knob3 = structuredClone(knob2)
  knob3.tracks[a]!.inserts![0]!.mix = 0.5
  assert.ok((await engine.setGraph(knob3)).ok)
  assert.deepEqual(f.sent.map((r) => r['type']), ['setInsert', 'setGraph'])
  f.refuse(false)
  // a direct setInsert lands in the remembered graph; a restart sends only the graph (it carries every chain)
  assert.ok((await engine.setInsert('@master', 3, newInsert('x', 'gate'))).ok)
  f.sent.length = 0
  f.restart()
  await new Promise((r) => setTimeout(r, 0))
  assert.deepEqual(f.sent.map((r) => r['type']), ['setGraph'])
  const rebuilt = f.sent[0]!['graph'] as GraphDescription
  assert.deepEqual(rebuilt.masterInserts!.map((x) => x.kind), [INSERT_TYPE_ID.compressor, INSERT_TYPE_ID.limiter, 0, INSERT_TYPE_ID.gate])
  assert.equal(rebuilt.tracks[a]!.inserts![0]!.mix, 0.5)
})
