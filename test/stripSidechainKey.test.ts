// R12b-strip-sidechain-routing cp1: sidechain key data, graph field, protocol 31 and mix order with key edges.
import assert from 'node:assert/strict'
import test from 'node:test'
import { insertOnlyChanges, serializeGraph, validateGraphDescription, type GraphDescription } from '../src/shared/audioGraph'
import { newInsert, type MusicInsert } from '../src/shared/audioInserts'
import { sectionToGraph } from '../src/shared/audioPlayback'
import { requiredVersion, STRIP_KEY_PROTOCOL, STRIP_STEREO_MODE_PROTOCOL } from '../src/shared/audioProtocol'
import { applyMusicCommand, readMusic, type MusicSection } from '../src/shared/music/model'
import { mixOrder } from '../src/shared/music/mixer'
import { droppedKeyEdges, keyEdges, keyFromProblem, keySourceCandidates, withoutKey } from '../src/shared/music/keyRouting'
import { starterMusicSection } from '../src/shared/music/starter'
import { stemKeyPlan } from '../src/shared/music/stemsKey'
import { stemSection } from '../src/shared/audioRender'

const handleOf = (): number => 1

function apply(s: MusicSection, cmd: Parameters<typeof applyMusicCommand>[1]): MusicSection {
  const r = applyMusicCommand(s, cmd)
  assert.ok(r.ok, r.ok ? '' : r.reason)
  return r.ok ? r.section : s
}

/** music (compressor) then voice in stored order, plus a bus: the voice keys the music compressor. */
function song(): { s: MusicSection; music: string; voice: string } {
  let s = starterMusicSection()
  const music = s.tracks[0]!.id
  const voice = s.tracks[1]!.id
  s = apply(s, { op: 'addTrack', id: 'bus1', name: 'Bus 1', type: 'bus' })
  s = apply(s, { op: 'setInserts', target: music, inserts: [newInsert('eq1', 'eq'), newInsert('c1', 'compressor')] })
  return { s, music, voice }
}
const keyed = (s: MusicSection, music: string, from: string): MusicSection => {
  const chain = s.tracks.find((t) => t.id === music)!.inserts!
  return apply(s, { op: 'setInserts', target: music, inserts: chain.map((x) => (x.type === 'compressor' ? { ...x, keyFrom: from } : x)) })
}

test('a key edge orders the source before the keyed track; the graph carries key = source index on the compressor only', () => {
  const { s, music, voice } = song()
  assert.deepEqual(mixOrder(s).slice(0, 2), [music, voice])
  const k = keyed(s, music, voice)
  const order = mixOrder(k)
  assert.ok(order.indexOf(voice) < order.indexOf(music), 'voice renders before the music it keys')
  const g = sectionToGraph(k, handleOf)
  assert.ok(g.ok, g.ok ? '' : g.error)
  if (!g.ok) return
  const mi = g.value.tracks.findIndex((t) => t.id === music)
  const vi = g.value.tracks.findIndex((t) => t.id === voice)
  assert.deepEqual(g.value.tracks[mi]!.inserts!.map((x) => x.key), [undefined, vi])
  assert.match(serializeGraph(g.value), /"kind":4,[^}]*"key":\d/)
  assert.equal(requiredVersion('setGraph', { graph: g.value as unknown as Record<string, unknown> }), STRIP_KEY_PROTOCOL)
  // without a key nothing changes: no key field, no protocol 31
  const plain = sectionToGraph(s, handleOf)
  assert.ok(plain.ok && !/"key"/.test(serializeGraph(plain.value)))
  if (plain.ok) assert.ok(requiredVersion('setGraph', { graph: plain.value as unknown as Record<string, unknown> }) < STRIP_KEY_PROTOCOL)
  assert.equal(STRIP_KEY_PROTOCOL, STRIP_STEREO_MODE_PROTOCOL + 1)
})

test('setInserts refuses a key from itself, the master, a missing track, a folder, a non-keyable insert or a loop', () => {
  const { s, music, voice } = song()
  const chain = s.tracks.find((t) => t.id === music)!.inserts!
  const withKey = (from: string, type?: string): Parameters<typeof applyMusicCommand>[1] => ({ op: 'setInserts', target: music, inserts: chain.map((x, i) => (i === (type ? 0 : 1) ? { ...x, keyFrom: from } : x)) })
  assert.match((applyMusicCommand(s, withKey(music)) as { reason: string }).reason, /itself/)
  assert.match((applyMusicCommand(s, withKey('master')) as { reason: string }).reason, /master/)
  assert.match((applyMusicCommand(s, withKey('nope')) as { reason: string }).reason, /does not exist/)
  assert.match((applyMusicCommand(s, withKey(voice, 'eq')) as { reason: string }).reason, /compressor and the gate/)
  assert.match((applyMusicCommand(s, { op: 'setInserts', target: '@master', inserts: [{ ...newInsert('m1', 'compressor'), keyFrom: voice }] }) as { reason: string }).reason, /master chain/)
  let f = apply(s, { op: 'addTrack', id: 'fold1', name: 'Folder 1', type: 'folder' })
  assert.match((applyMusicCommand(f, withKey('fold1')) as { reason: string }).reason, /folder/)
  // loop: music outputs into bus1; bus1 cannot key music (bus1 is fed by music)
  f = apply(s, { op: 'setOutput', id: music, to: 'bus1' })
  assert.match((applyMusicCommand(f, withKey('bus1')) as { reason: string }).reason, /loop/)
  assert.equal(keyFromProblem(f, music, 'compressor', voice), null)
  const cands = keySourceCandidates(f, music, 'compressor').map((c) => c.id)
  assert.ok(cands.includes(voice) && !cands.includes(music) && !cands.includes('bus1'), cands.join())
  // and the other way: once bus1 keys music, routing music into bus1 is a loop
  const k = keyed(s, music, 'bus1')
  assert.match((applyMusicCommand(k, { op: 'setOutput', id: music, to: 'bus1' }) as { reason: string }).reason, /loop/)
})

test('keyFrom round-trips save/load byte-identical; a dangling or looping stored key is kept but does not play', () => {
  const { s, music, voice } = song()
  const k = keyed(s, music, voice)
  const text = JSON.stringify(k)
  const back = readMusic(JSON.parse(text))
  assert.equal(back.status, 'ok')
  if (back.status !== 'ok') return
  assert.equal(JSON.stringify(back.section), text)
  // hand-edited dangling key: the project still opens, the key stays in the file, the graph plays without it
  const raw = JSON.parse(text) as { tracks: Array<{ id: string; inserts?: MusicInsert[] }> }
  raw.tracks.find((t) => t.id === music)!.inserts![1]!.keyFrom = 'gone'
  const dangling = readMusic(raw)
  assert.equal(dangling.status, 'ok')
  if (dangling.status !== 'ok') return
  assert.equal(dangling.section.tracks.find((t) => t.id === music)!.inserts![1]!.keyFrom, 'gone')
  assert.deepEqual(keyEdges(dangling.section), [])
  assert.equal(droppedKeyEdges(dangling.section).length, 1)
  const g = sectionToGraph(dangling.section, handleOf)
  assert.ok(g.ok && !/"key"/.test(serializeGraph(g.value)))
  // an unrelated edit (bypass) carries the dangling key unchanged instead of refusing
  const chain = dangling.section.tracks.find((t) => t.id === music)!.inserts!
  const e = applyMusicCommand(dangling.section, { op: 'setInserts', target: music, inserts: chain.map((x) => ({ ...x, bypass: true })) })
  assert.ok(e.ok)
})

test('mutual keys stored by hand: one plays, the other is dropped, the graph stays valid', () => {
  const { s, music, voice } = song()
  const k = keyed(s, music, voice)
  assert.match((applyMusicCommand(apply(k, { op: 'setInserts', target: voice, inserts: [newInsert('g1', 'gate')] }), { op: 'setInserts', target: voice, inserts: [{ ...newInsert('g1', 'gate'), keyFrom: music }] }) as { reason: string }).reason, /loop/)
  const hand: MusicSection = { ...k, tracks: k.tracks.map((t) => (t.id === voice ? { ...t, inserts: [{ ...newInsert('g1', 'gate'), keyFrom: music }] } : t)) }
  assert.equal(keyEdges(hand).length, 1)
  assert.equal(droppedKeyEdges(hand).length, 1)
  const g = sectionToGraph(hand, handleOf)
  assert.ok(g.ok, g.ok ? '' : g.error)
})

test('removing the key source clears keyFrom in the same command; presets and transfers never carry a key', () => {
  const { s, music, voice } = song()
  const k = keyed(s, music, voice)
  const r = apply(k, { op: 'removeTrack', id: voice })
  assert.equal(r.tracks.find((t) => t.id === music)!.inserts![1]!.keyFrom, undefined)
  assert.equal('keyFrom' in r.tracks.find((t) => t.id === music)!.inserts![1]!, false)
  const ins = { ...newInsert('c9', 'compressor'), keyFrom: voice }
  assert.equal('keyFrom' in withoutKey(ins), false)
})

test('graph validator: key only on compressor/gate of a track, only from an earlier track', () => {
  const t = (id: string, inserts?: GraphDescription['tracks'][number]['inserts']): GraphDescription['tracks'][number] => ({ id, ...(inserts ? { inserts } : {}) })
  const comp = (key?: number) => ({ kind: 4, bypass: false, mix: 1, params: [], ...(key !== undefined ? { key } : {}) })
  assert.ok(validateGraphDescription({ tracks: [t('a'), t('b', [comp(0)])] }).ok)
  assert.ok(validateGraphDescription({ tracks: [t('a'), t('b', [{ kind: 6, bypass: false, mix: 1, params: [], key: 0 }])] }).ok)
  for (const bad of [
    { tracks: [t('a', [comp(0)])] }, // self
    { tracks: [t('a', [comp(1)]), t('b')] }, // later track
    { tracks: [t('a'), t('b', [{ kind: 1, bypass: false, mix: 1, params: [], key: 0 }])] }, // eq
    { tracks: [t('a'), t('b', [comp(-1)])] },
    { tracks: [t('a'), t('b', [comp(0.5)])] },
    { tracks: [t('a')], masterInserts: [comp(0)] } // master
  ]) assert.equal(validateGraphDescription(bad).ok, false, JSON.stringify(bad))
})

test('insertOnlyChanges: a key change needs the whole graph; a parameter change on a keyed compressor stays a setInsert without key', () => {
  const g = (key: number | undefined, thr: number): GraphDescription => ({ tracks: [{ id: 'a' }, { id: 'b', inserts: [{ kind: 4, bypass: false, mix: 1, params: [thr], ...(key !== undefined ? { key } : {}) }] }] })
  assert.equal(insertOnlyChanges(g(undefined, -20), g(0, -20)), null)
  assert.equal(insertOnlyChanges(g(0, -20), g(undefined, -20)), null)
  const ch = insertOnlyChanges(g(0, -20), g(0, -30))
  assert.ok(ch && ch.length === 1)
  assert.equal(ch![0]!.insert!.key, undefined)
  assert.deepEqual(ch![0]!.insert!.params, [-30])
  assert.equal(requiredVersion('setInsert', { type: 'setInsert', track: 'b', pos: 0, ...ch![0]!.insert! } as Record<string, unknown>) < STRIP_KEY_PROTOCOL, true)
})

// R12b-strip-sidechain-finish cp1: a stem keeps its key sources as in the full mix (key-only), never adds them to the file.
test('stem of the keyed music: the voice is key-only (soloed, no output, sends to the mix dropped), the pad silent', () => {
  const { s, music, voice } = song()
  let k = keyed(s, music, voice)
  k = apply(k, { op: 'addTrack', id: 'pad', name: 'Pad', type: 'audio' })
  k = apply(k, { op: 'addTrack', id: 'aux1', name: 'Reverb', type: 'aux' })
  k = apply(k, { op: 'setSend', trackId: voice, send: { id: 'sv', to: 'aux1', level: -6, post: true } })
  const plan = stemKeyPlan(k, [music])
  assert.ok(plan.keyOnly)
  assert.deepEqual([...plan.keyOnly!.play], [voice])
  assert.deepEqual([...plan.keyOnly!.silent], [])
  assert.deepEqual(plan.section.tracks.filter((t) => t.solo).map((t) => t.id).sort(), [music, voice].sort())
  const g = sectionToGraph(plan.section, handleOf, undefined, plan.keyOnly)
  assert.ok(g.ok, g.ok ? '' : g.error)
  if (!g.ok) return
  const v = g.value.tracks.find((t) => t.id === voice)!
  assert.equal(v.mute, false, 'the key source plays')
  assert.equal(v.noOutput, true, 'and outputs nothing')
  assert.equal(v.sends, undefined, 'its send to the reverb return is dropped')
  assert.equal(g.value.tracks.find((t) => t.id === 'pad')!.mute, true)
  const mi = g.value.tracks.findIndex((t) => t.id === music)
  assert.equal(g.value.tracks[mi]!.inserts![1]!.key, g.value.tracks.findIndex((t) => t.id === voice))
  // The same stem without the plan (plain solo) would silence the key: that is what the plan prevents.
  const plainG = sectionToGraph(stemSection(k, [music]), handleOf)
  assert.ok(plainG.ok && plainG.value.tracks.find((t) => t.id === voice)!.mute === true)
  // Playback and the full mix are untouched.
  assert.deepEqual(stemKeyPlan(k, []), { section: k, keyOnly: null })
  const full = sectionToGraph(k, handleOf)
  assert.ok(full.ok && full.value.tracks.find((t) => t.id === voice)!.noOutput === undefined)
})

test('stem key plan: a voice stem needs no key-only track; a muted source stays a silent key; a source bus brings its members key-only', () => {
  const { s, music, voice } = song()
  const k = keyed(s, music, voice)
  assert.equal(stemKeyPlan(k, [voice]).keyOnly, null, 'the voice stem: the music is not a key source')
  assert.equal(stemKeyPlan(k, [music, voice]).keyOnly, null, 'both in the stem: nothing extra')
  const muted = apply(k, { op: 'setTrack', id: voice, mute: true })
  assert.equal(stemKeyPlan(muted, [music]).keyOnly, null, 'muted in the full mix: silent key, as in the full mix')
  // voice -> bus1, bus1 keys music: the stem of music plays bus1 and the voice key-only, bus1 outputs nothing.
  let b = apply(s, { op: 'setOutput', id: voice, to: 'bus1' })
  b = keyed(b, music, 'bus1')
  const plan = stemKeyPlan(b, [music])
  assert.deepEqual([...plan.keyOnly!.play].sort(), ['bus1', voice].sort())
  const g = sectionToGraph(plan.section, handleOf, undefined, plan.keyOnly)
  assert.ok(g.ok, g.ok ? '' : g.error)
  if (!g.ok) return
  const vt = g.value.tracks.find((t) => t.id === voice)!
  assert.equal(vt.outputTo, 'bus1', 'the member still feeds the key-only bus')
  assert.equal(vt.noOutput, undefined)
  assert.equal(g.value.tracks.find((t) => t.id === 'bus1')!.noOutput, true)
})
