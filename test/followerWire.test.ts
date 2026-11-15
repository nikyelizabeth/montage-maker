import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildGraphDescription, MAX_FOLLOW_PER_TRACK, serializeGraph, validateGraphDescription, type GraphFollow } from '../src/shared/audioGraph'
import { FOLLOWER_PROTOCOL, PROTOCOL_VERSION, requiredVersion } from '../src/shared/audioProtocol'

const duck: GraphFollow = { from: 0, prop: 0, attack: 0.001, release: 0.02, bipolar: false, depth: -1, curve: 0, lo: 0, hi: 1 }
const graph = (follow?: unknown, at = 1): Record<string, unknown> => ({
  tracks: [{ id: 'kick', clips: [] }, { id: 'pad', clips: [], ...(at === 1 && follow !== undefined ? { follow } : {}) }].map((t, i) => (i === 0 && at === 0 && follow !== undefined ? { ...t, follow } : t))
})

test('follower wire: a follow list from an earlier track is accepted; later / same source, bad values and too many are refused', () => {
  assert.equal(validateGraphDescription(graph([duck])).ok, true)
  const err = (g: unknown): string => { const r = validateGraphDescription(g); return r.ok ? 'ok' : r.error }
  assert.equal(err(graph([duck], 0)), 'routing cycle or tracks not in mix order') // source is the track itself
  assert.equal(err(graph([{ ...duck, from: 1 }])), 'routing cycle or tracks not in mix order')
  assert.equal(err(graph([{ ...duck, prop: 2 }])), 'bad follower')
  assert.equal(err(graph([{ ...duck, curve: 3 }])), 'bad follower')
  assert.equal(err(graph([{ ...duck, extra: 1 }])), 'bad follower')
  assert.equal(err(graph([{ ...duck, attack: 31 }])), 'follower value out of range')
  assert.equal(err(graph([{ ...duck, depth: -1.5 }])), 'follower value out of range')
  assert.equal(err(graph([{ ...duck, lo: 0.8, hi: 0.2 }])), 'follower value out of range')
  assert.equal(err(graph(Array(MAX_FOLLOW_PER_TRACK + 1).fill(duck))), 'bad or too many followers')
})

test('follower wire: only a graph with a follower needs protocol 33; build and serialize carry the list', () => {
  assert.equal(PROTOCOL_VERSION, FOLLOWER_PROTOCOL)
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
