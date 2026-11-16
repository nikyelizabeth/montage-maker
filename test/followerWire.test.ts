import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildGraphDescription, MAX_FOLLOW_PER_TRACK, MAX_GRAPH_INSERT_PARAMS, MAX_GRAPH_INSERTS, serializeGraph, validateGraphDescription, type GraphFollow } from '../src/shared/audioGraph'
import { FOLLOWER_PROTOCOL, FOLLOWER_TARGETS_PROTOCOL, PROTOCOL_VERSION, requiredVersion } from '../src/shared/audioProtocol'

const duck: GraphFollow = { from: 0, prop: 0, attack: 0.001, release: 0.02, bipolar: false, depth: -1, curve: 0, lo: 0, hi: 1 }
const graph = (follow?: unknown, at = 1): Record<string, unknown> => ({
  tracks: [{ id: 'kick', clips: [] }, { id: 'pad', clips: [], ...(at === 1 && follow !== undefined ? { follow } : {}) }].map((t, i) => (i === 0 && at === 0 && follow !== undefined ? { ...t, follow } : t))
})

test('follower wire: a follow list from an earlier track is accepted; later / same source, bad values and too many are refused', () => {
  assert.equal(validateGraphDescription(graph([duck])).ok, true)
  const err = (g: unknown): string => { const r = validateGraphDescription(g); return r.ok ? 'ok' : r.error }
  assert.equal(err(graph([duck], 0)), 'routing cycle or tracks not in mix order') // source is the track itself
  assert.equal(err(graph([{ ...duck, from: 1 }])), 'routing cycle or tracks not in mix order')
  assert.equal(err(graph([{ ...duck, prop: 2 }])), 'bad follower') // an insert target needs its position
  assert.equal(err(graph([{ ...duck, prop: 4 }])), 'bad follower')
  assert.equal(err(graph([{ ...duck, curve: 3 }])), 'bad follower')
  assert.equal(err(graph([{ ...duck, extra: 1 }])), 'bad follower')
  assert.equal(err(graph([{ ...duck, attack: 31 }])), 'follower value out of range')
  assert.equal(err(graph([{ ...duck, depth: -1.5 }])), 'follower value out of range')
  assert.equal(err(graph([{ ...duck, lo: 0.8, hi: 0.2 }])), 'follower value out of range')
  assert.equal(err(graph(Array(MAX_FOLLOW_PER_TRACK + 1).fill(duck))), 'bad or too many followers')
})

const cutoff: GraphFollow = { ...duck, depth: 1, prop: 3, pos: 0, param: 0, min: 20, max: 20000, log: true }
const wet: GraphFollow = { ...duck, depth: 1, prop: 2, pos: 1 }

test('follower wire (34): insert dry/wet and parameter targets, master followers; shapes and ranges checked', () => {
  const err = (g: unknown): string => { const r = validateGraphDescription(g); return r.ok ? 'ok' : r.error }
  assert.equal(err(graph([cutoff, wet])), 'ok')
  assert.equal(err(graph([{ ...wet, param: 0 }])), 'bad follower') // dry/wet has no parameter
  assert.equal(err(graph([{ ...cutoff, log: undefined }])), 'bad follower')
  assert.equal(err(graph([{ ...cutoff, pos: MAX_GRAPH_INSERTS }])), 'bad follower')
  assert.equal(err(graph([{ ...cutoff, param: MAX_GRAPH_INSERT_PARAMS }])), 'bad follower')
  assert.equal(err(graph([{ ...cutoff, min: 0 }])), 'follower value out of range') // log from 0
  assert.equal(err(graph([{ ...cutoff, log: false, min: 5, max: 5 }])), 'follower value out of range')
  assert.equal(err(graph([{ ...duck, pos: 0 }])), 'bad follower') // volume carries no position
  const master = (mf: unknown): Record<string, unknown> => ({ ...graph(), masterFollow: mf })
  assert.equal(err(master([duck, { ...wet, from: 1 }])), 'ok') // any track may drive the master
  assert.equal(err(master([{ ...duck, prop: 1 }])), 'bad follower') // the master has no pan
  assert.equal(err(master([{ ...duck, from: 2 }])), 'bad follower') // no such track
  assert.equal(err({ ...graph(Array(MAX_FOLLOW_PER_TRACK).fill(duck)), masterFollow: Array(MAX_FOLLOW_PER_TRACK).fill(duck) }), 'ok')

  assert.ok(PROTOCOL_VERSION >= FOLLOWER_TARGETS_PROTOCOL) // 35: multiband compressor kind 16
  assert.equal(requiredVersion('setGraph', { graph: graph([cutoff]) }), FOLLOWER_TARGETS_PROTOCOL)
  assert.equal(requiredVersion('setGraph', { graph: master([duck]) }), FOLLOWER_TARGETS_PROTOCOL)
  assert.equal(requiredVersion('setGraph', { graph: graph([duck]) }), FOLLOWER_PROTOCOL) // plain volume / pan stays 33

  const built = buildGraphDescription({ sampleRate: 48000, tracks: [{ id: 'kick', clips: [] }, { id: 'pad', clips: [], follow: [cutoff] }], masterFollow: [duck] })
  assert.ok(built.ok)
  if (!built.ok) return
  assert.deepEqual(built.value.tracks[1].follow, [cutoff])
  assert.deepEqual(built.value.masterFollow, [duck])
  const text = serializeGraph(built.value)
  assert.ok(text.includes('"follow":[{"from":0,"prop":3,"attack":0.001,"release":0.02,"bipolar":false,"depth":1,"curve":0,"lo":0,"hi":1,"pos":0,"param":0,"min":20,"max":20000,"log":true}]'))
  assert.ok(text.includes('"masterFollow":[{"from":0,"prop":0,'))
  assert.equal(validateGraphDescription(JSON.parse(text)).ok, true)
})

test('follower wire: only a graph with a follower needs protocol 33; build and serialize carry the list', () => {
  assert.ok(PROTOCOL_VERSION >= FOLLOWER_PROTOCOL)
  assert.equal(requiredVersion('setGraph', { graph: graph([duck]) }), FOLLOWER_PROTOCOL)
  assert.ok(requiredVersion('setGraph', { graph: graph() }) < FOLLOWER_PROTOCOL)
  assert.ok(requiredVersion('setGraph', { graph: graph([]) }) < FOLLOWER_PROTOCOL)
  const built = buildGraphDescription({ sampleRate: 48000, tracks: [{ id: 'kick', clips: [] }, { id: 'pad', clips: [], follow: [{ ...duck, attack: 0.0010000001 }] }] })
  assert.ok(built.ok)
  if (!built.ok) return
  assert.deepEqual(built.value.tracks[1].follow, [duck]) // numbers normalised to 6 decimals
  assert.equal(built.value.tracks[0].follow, undefined)
  const text = serializeGraph(built.value)
  assert.ok(text.includes('"follow":[{"from":0,"prop":0,"attack":0.001,"release":0.02,"bipolar":false,"depth":-1,"curve":0,"lo":0,"hi":1}]'))
  // a graph without followers serialises without the key (byte-equal to before protocol 33)
  const plain = buildGraphDescription({ sampleRate: 48000, tracks: [{ id: 'pad', clips: [] }] })
  assert.ok(plain.ok && !serializeGraph(plain.value).includes('follow'))
})
