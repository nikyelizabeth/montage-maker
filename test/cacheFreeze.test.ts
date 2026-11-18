import { test } from 'node:test'
import assert from 'node:assert/strict'
import { canUseCache, freezeStatus, makeFreezeRecord, musicLinkStatus, parseFreezeRecord, type FreezeRecord, type FreezeScope } from '../src/shared/music/freezeStatus'
import type { MusicSection } from '../src/shared/music/model'

const AT = new Date('2026-11-18T12:00:00Z')

/** Fixture: two audio tracks and a vocal track that sends into an aux, a group bus with a child, MIDI, automation, sources. */
function fixture(): MusicSection {
  return {
    version: 1,
    sampleRate: 48000,
    tempoMap: [{ tick: 0, bpm: 120 }],
    timeSigMap: [{ bar: 1, num: 4, den: 4 }],
    tracks: [
      { id: 'drums', type: 'audio', name: 'Drums', gainDb: 0, pan: 0, mute: false, solo: false, clips: [{ id: 'c1', media: { kind: 'music', id: 'src1' }, sourceStart: 0, length: 48000, start: 0, anchor: 'musical', gainDb: 0, fadeIn: 0, fadeOut: 0 }] },
      { id: 'bass', type: 'audio', name: 'Bass', gainDb: -3, pan: 0, mute: false, solo: false, parent: 'bus', clips: [{ id: 'c2', media: { kind: 'music', id: 'src2' }, sourceStart: 0, length: 48000, start: 0, anchor: 'musical', gainDb: 0, fadeIn: 0, fadeOut: 0 }] },
      { id: 'bus', type: 'bus', name: 'Low end', gainDb: 0, pan: 0, mute: false, solo: false },
      { id: 'vox', type: 'audio', name: 'Vox', gainDb: 0, pan: 0, mute: false, solo: false, sends: [{ id: 's1', to: 'verb', level: 0.5, post: true }], clips: [{ id: 'c3', media: { kind: 'project', id: 'm9' }, sourceStart: 0, length: 4800, start: 96000, anchor: 'absolute', gainDb: 0, fadeIn: 0, fadeOut: 0 }] },
      { id: 'verb', type: 'aux', name: 'Verb', gainDb: 0, pan: 0, mute: false, solo: false, inserts: [{ id: 'i1', kind: 'reverb', bypass: false, params: { mix: 1 } } as never] },
      { id: 'keys', type: 'instrument', name: 'Keys', gainDb: 0, pan: 0, mute: false, solo: false, instrument: { preset: 'piano' } }
    ],
    master: { gainDb: 0 },
    markers: [{ id: 'm1', sample: 0, name: 'Intro' }],
    sources: [
      { id: 'src1', ref: 'C:\\a\\drums.wav', name: 'drums.wav', duration: 1, channels: 2, sampleRate: 48000, contentHash: 'aa' },
      { id: 'src2', ref: 'C:\\a\\bass.wav', name: 'bass.wav', duration: 1, channels: 2, sampleRate: 48000 }
    ],
    midi: { clips: [{ id: 'n1', trackId: 'keys', startTick: 0, notes: [{ tick: 0, duration: 480, pitch: 60, velocity: 100 }] }] } as never,
    automation: [{ id: 'a1', prop: 'gain', target: 'drums', anchor: 'musical', points: [{ pos: 0, value: 0 }] } as never]
  }
}

const rec = (s: MusicSection, scope: FreezeScope = { kind: 'mix' }): FreezeRecord => {
  const r = makeFreezeRecord(s, scope, AT)
  assert.ok(r.ok)
  return r.record
}
const edit = (f: (s: MusicSection) => void): MusicSection => {
  const s = fixture()
  f(s)
  return s
}
const track = (s: MusicSection, id: string) => s.tracks.find((t) => t.id === id)!

test('cp1: a fresh record round-trips through JSON and parses', () => {
  const r = rec(fixture())
  const back = JSON.parse(JSON.stringify(r))
  const p = parseFreezeRecord(back)
  assert.ok(p.ok)
  assert.deepEqual(p.record, r)
  assert.deepEqual(freezeStatus(back, fixture()), { state: 'fresh' })
  assert.equal(r.renderedAt, '2026-11-18T12:00:00.000Z')
})

test('cp1: the fingerprint ignores key order and holds no project text', () => {
  const s = fixture()
  const reordered = JSON.parse(JSON.stringify(s, Object.keys(s).reverse())) as MusicSection
  Object.assign(reordered, s) // same values, different insertion order
  assert.deepEqual(freezeStatus(rec(s), reordered), { state: 'fresh' })
  assert.ok(!JSON.stringify(rec(s)).includes('Drums'))
  assert.ok(!JSON.stringify(rec(s)).includes('drums.wav'))
})

test('cp2: non-audible edits keep a cached mix fresh', () => {
  const r = rec(fixture())
  const edits: Array<[string, (s: MusicSection) => void]> = [
    ['rename', (s) => { track(s, 'drums').name = 'Kit' }],
    ['colour/icon/note/lock', (s) => Object.assign(track(s, 'drums'), { color: '#ff0000', icon: 'drum', note: 'x', locked: true, recordSafe: true })],
    ['markers', (s) => { s.markers.push({ id: 'm2', sample: 10, name: 'Verse' }) }],
    ['loop/punch', (s) => { s.loop = { start: 0, end: 10, enabled: true }; s.punch = { start: 0, end: 5, enabled: false } }],
    ['sync offset', (s) => { s.sync = { videoOffsetSamples: 480, latencySamples: 0, driftCorrection: null } }],
    ['key signature', (s) => { s.keySig = 'C' }],
    ['clip game metadata', (s) => { track(s, 'drums').clips![0].game = { loop: true } as never }],
    ['source display name', (s) => { s.sources![0].name = 'renamed.wav' }],
    ['relink with the same content hash', (s) => { s.sources![0].ref = 'D:\\moved\\drums.wav' }]
  ]
  for (const [what, f] of edits) assert.deepEqual(freezeStatus(r, edit(f)), { state: 'fresh' }, what)
})

test('cp2: each audible edit makes a cached mix stale and names the part', () => {
  const r = rec(fixture())
  const cases: Array<[string, (s: MusicSection) => void, string]> = [
    ['fader', (s) => { track(s, 'drums').gainDb = -6 }, 'mixer'],
    ['mute', (s) => { track(s, 'vox').mute = true }, 'mixer'],
    ['send level', (s) => { track(s, 'vox').sends![0].level = 0.1 }, 'mixer'],
    ['clip moved', (s) => { track(s, 'drums').clips![0].start = 480 }, 'clips'],
    ['clip fade', (s) => { track(s, 'drums').clips![0].fadeIn = 100 }, 'clips'],
    ['tempo', (s) => { s.tempoMap[0].bpm = 121 }, 'timebase'],
    ['time signature', (s) => { s.timeSigMap[0].num = 3 }, 'timebase'],
    ['insert param', (s) => { (track(s, 'verb').inserts![0] as unknown as { params: { mix: number } }).params.mix = 0.5 }, 'effects'],
    ['master gain', (s) => { s.master.gainDb = -1 }, 'master'],
    ['automation', (s) => { (s.automation![0].points[0] as unknown as { value: number }).value = -3 }, 'automation'],
    ['note', (s) => { (s.midi as unknown as { clips: Array<{ notes: Array<{ pitch: number }> }> }).clips[0].notes[0].pitch = 62 }, 'midi'],
    ['instrument preset', (s) => { track(s, 'keys').instrument = { preset: 'organ' } }, 'midi'],
    ['source content', (s) => { s.sources![0].contentHash = 'bb' }, 'sources'],
    ['relink without a hash', (s) => { s.sources![1].ref = 'D:\\other\\bass.wav' }, 'sources'],
    ['unknown section key', (s) => { (s as Record<string, unknown>).futureThing = 1 }, 'other'],
    ['unknown track key', (s) => { (track(s, 'drums') as Record<string, unknown>).futureGain = 2 }, 'mixer']
  ]
  for (const [what, f, part] of cases) {
    const st = freezeStatus(r, edit(f))
    assert.equal(st.state, 'stale', what)
    if (st.state === 'stale') {
      assert.deepEqual(st.changed, [part], what)
      assert.equal(st.reasons.length, 1)
    }
    assert.equal(canUseCache(st), false, what)
  }
})

test('cp2: a sample-rate change is stale (timebase)', () => {
  const st = freezeStatus(rec(fixture()), edit((s) => { s.sampleRate = 44100 }))
  assert.equal(st.state, 'stale')
  if (st.state === 'stale') assert.ok(st.changed.includes('timebase'))
})

test('cp2: a pre-fader stem ignores its own fader, pan, mute, solo, sends, output and the freeze link', () => {
  const r = rec(fixture(), { kind: 'stem', trackId: 'vox' })
  const s = edit((x) => {
    Object.assign(track(x, 'vox'), { gainDb: -10, pan: 0.5, mute: true, solo: true, output: { to: 'bus', matrix: [] }, frozen: { audioTrackId: 't9', clipId: 'c9' } })
    track(x, 'vox').sends![0].level = 0
  })
  assert.deepEqual(freezeStatus(r, s), { state: 'fresh' })
})

test('cp2: a stem goes stale on its own content, never on unrelated tracks', () => {
  const r = rec(fixture(), { kind: 'stem', trackId: 'vox' })
  assert.deepEqual(freezeStatus(r, edit((s) => { track(s, 'drums').gainDb = -20; track(s, 'drums').clips![0].start = 9 })), { state: 'fresh' })
  assert.deepEqual(freezeStatus(r, edit((s) => { s.master.gainDb = -6 })), { state: 'fresh' })
  const st = freezeStatus(r, edit((s) => { track(s, 'vox').clips![0].gainDb = 3 }))
  assert.equal(st.state, 'stale')
  if (st.state === 'stale') assert.deepEqual(st.changed, ['clips'])
  const trim = freezeStatus(r, edit((s) => { track(s, 'vox').inputTrimDb = 6 }))
  assert.equal(trim.state, 'stale')
})

test('L10: a convolution insert own IR file counts as a used source (relink or replace under the same id is stale)', () => {
  const withIr = (s: MusicSection): void => {
    track(s, 'vox').inserts = [{ id: 'cv', type: 'convReverb', bypass: false, params: [100, 100, 20, 20000, 0, 0, 0, 1], ir: { source: 'ir1' } } as never]
    s.sources!.push({ id: 'ir1', ref: 'C:\\ir\\hall.wav', name: 'hall.wav', duration: 2, channels: 2, sampleRate: 48000 })
  }
  for (const scope of [{ kind: 'mix' }, { kind: 'stem', trackId: 'vox' }] as FreezeScope[]) {
    const r = rec(edit(withIr), scope)
    assert.deepEqual(freezeStatus(r, edit(withIr)), { state: 'fresh' }, scope.kind)
    const relinked = freezeStatus(r, edit((s) => { withIr(s); s.sources!.find((x) => x.id === 'ir1')!.ref = 'C:\\ir\\other.wav' }))
    assert.equal(relinked.state, 'stale', scope.kind)
    if (relinked.state === 'stale') assert.deepEqual(relinked.changed, ['sources'], scope.kind)
  }
})

test('L11: an audible section-level key (spaces) makes a stem stale too', () => {
  const r = rec(fixture(), { kind: 'stem', trackId: 'vox' })
  const st = freezeStatus(r, edit((s) => { (s as Record<string, unknown>).spaces = [{ id: 'sp1', name: 'Hall', source: 'ir1' }] }))
  assert.equal(st.state, 'stale')
  if (st.state === 'stale') assert.deepEqual(st.changed, ['other'])
})

test('cp2: a bus or aux stem follows the tracks that feed it', () => {
  const bus = rec(fixture(), { kind: 'stem', trackId: 'bus' })
  const st = freezeStatus(bus, edit((s) => { track(s, 'bass').gainDb = -9 }))
  assert.equal(st.state, 'stale', 'child fader changes the bus stem')
  assert.deepEqual(freezeStatus(bus, edit((s) => { track(s, 'drums').gainDb = -9 })), { state: 'fresh' })
  const verb = rec(fixture(), { kind: 'stem', trackId: 'verb' })
  assert.equal(freezeStatus(verb, edit((s) => { track(s, 'vox').clips![0].start = 1 })).state, 'stale', 'send source content changes the aux stem')
  // A new track routed into the bus makes the bus stem stale.
  const added = edit((s) => { s.tracks.push({ id: 'sub', type: 'audio', name: 'Sub', gainDb: 0, pan: 0, mute: false, solo: false, parent: 'bus' }) })
  assert.equal(freezeStatus(bus, added).state, 'stale')
})

test('cp2: external media identity is part of the fingerprint when supplied', () => {
  let id = 'h1'
  const opts = { mediaIdentity: () => id }
  const r = makeFreezeRecord(fixture(), { kind: 'mix' }, AT, opts)
  assert.ok(r.ok)
  assert.deepEqual(freezeStatus(r.record, fixture(), opts), { state: 'fresh' })
  id = 'h2'
  const st = freezeStatus(r.record, fixture(), opts)
  assert.equal(st.state, 'stale')
  if (st.state === 'stale') assert.deepEqual(st.changed, ['sources'])
})

test('cp1: orphaned and invalid records are never usable', () => {
  const stem = rec(fixture(), { kind: 'stem', trackId: 'vox' })
  const gone = edit((s) => { s.tracks = s.tracks.filter((t) => t.id !== 'vox') })
  assert.equal(freezeStatus(stem, gone).state, 'orphaned')
  assert.deepEqual(makeFreezeRecord(gone, { kind: 'stem', trackId: 'vox' }, AT), { ok: false, reason: 'The track to freeze no longer exists.' })
  const tampered = { ...rec(fixture()), fingerprint: 'abc.def' }
  assert.deepEqual(freezeStatus(tampered, fixture()), { state: 'invalid', reason: 'parts do not match the fingerprint' })
  const badVals: unknown[] = [null, 1, 'x', [], {}, { ...rec(fixture()), v: 2 }, { ...rec(fixture()), kind: 'other' }, { ...rec(fixture()), trackId: 'x' }, { ...rec(fixture()), sampleRate: 1 }, { ...rec(fixture()), renderedAt: 'never' }, { ...rec(fixture()), parts: { ...rec(fixture()).parts, mixer: '<script>' } }]
  for (const b of badVals) {
    const st = freezeStatus(b, fixture())
    assert.equal(st.state, 'invalid', JSON.stringify(b))
    assert.equal(canUseCache(st), false)
  }
})

test('cp1: link status: fresh mix wins, then fresh stems, else live with the reason', () => {
  const s = fixture()
  assert.deepEqual(musicLinkStatus(s, []).label, 'Live link')
  const mix = rec(s)
  const vox = rec(s, { kind: 'stem', trackId: 'vox' })
  const keys = rec(s, { kind: 'stem', trackId: 'keys' })
  const fresh = musicLinkStatus(s, [vox, mix])
  assert.equal(fresh.mode, 'cachedMix')
  assert.equal(fresh.label, 'Cached mix')
  // Fader on drums: the mix is stale, both stems stay fresh.
  const faded = edit((x) => { track(x, 'drums').gainDb = -2 })
  const st = musicLinkStatus(faded, [mix, vox, keys])
  assert.equal(st.mode, 'frozenStem')
  assert.equal(st.label, 'Frozen stems: 2')
  // A note edit: keys stem stale too.
  const noted = edit((x) => { track(x, 'drums').gainDb = -2; (x.midi as unknown as { clips: Array<{ notes: Array<{ pitch: number }> }> }).clips[0].notes[0].pitch = 61 })
  assert.equal(musicLinkStatus(noted, [mix, vox, keys]).label, 'Frozen stems: 1 (1 out of date, playing live)')
  const live = musicLinkStatus(faded, [mix])
  assert.equal(live.mode, 'live')
  assert.equal(live.label, 'Live link (cached mix out of date: levels or routing changed)')
  const onlyStale = musicLinkStatus(noted, [keys])
  assert.equal(onlyStale.label, 'Live link (1 frozen stem out of date)')
})
