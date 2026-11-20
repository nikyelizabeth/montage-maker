import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { openExchange, saveExchange, type ExchangeServiceDeps } from '../src/main/exchangeService'
import { readMusic, type MusicSection } from '../src/shared/music/model'
import { sourcesOf } from '../src/shared/music/sources'
import { exchangeOpenedMessage, tempoFromSeconds, type ProbedStem } from '../src/renderer/src/store/exchangeImport'
import { exchangeTipText } from '../src/renderer/src/components/music/ExchangeSaveDialog'
import { fixtureSong, wav } from './exchangeFixture'

function deps(dest: string, domain: string | null = null, key: Buffer | null = null): ExchangeServiceDeps {
  return {
    chooseSaveTarget: async () => dest,
    chooseOpenFolder: async () => dest,
    protectionDomain: () => domain,
    areaKey: (d) => (d === domain ? key : null),
    planStems: async () => ({ ok: true, lengthSamples: 48000 * 4, stems: [{ name: 'Bass', render: async () => wav(48000) }] }),
    storeProtectedAudio: async (d) => `mmaudio:${d}:${'b'.repeat(64)}`
  }
}

test('tempo in seconds becomes ticks again (step tempo)', () => {
  assert.deepEqual(tempoFromSeconds([{ sec: 0, bpm: 100 }, { sec: 2.4, bpm: 140 }]), [{ tick: 0, bpm: 100 }, { tick: 1920, bpm: 140 }])
  assert.equal(tempoFromSeconds([]), null)
  // unsorted input, a duplicate time and an out-of-range bpm
  assert.deepEqual(tempoFromSeconds([{ sec: 1.2, bpm: 5000 }, { sec: 0, bpm: 120 }, { sec: 1.2, bpm: 90 }]), [{ tick: 0, bpm: 120 }, { tick: 1152, bpm: 1000 }])
})

test('a saved fixture package round-trips into a song as ONE undo step; undo restores the song', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'mm-eximp-'))
  try {
    const dest = path.join(dir, 'pkg')
    const d = deps(dest)
    const saved = await saveExchange(d, fixtureSong(), {}, { title: 'Fixture', format: 'wav', bitDepth: 24, midi: true }, new AbortController().signal)
    assert.ok(saved.ok, JSON.stringify(saved))
    const pkg = await openExchange(d)
    assert.ok(pkg.ok, JSON.stringify(pkg))

    const store = await import('../src/renderer/src/store/project')
    const { importExchangeIntoSong, OPEN_EXCHANGE_LABEL } = await import('../src/renderer/src/store/exchangeImport')
    const { emptyMusicSection } = await import('../src/shared/music/model')
    const { DEFAULT_RENDER_SETTINGS } = await import('../src/shared/types')
    // Target song: an empty one at 120 bpm with one marker of its own.
    const start: MusicSection = { ...emptyMusicSection(48000), markers: [{ id: 'own', sample: 10, name: 'Mine' }] }
    store.load({ ...store.emptyProject(DEFAULT_RENDER_SETTINGS), music: start }, null)
    const before = store.getState().project.music

    let n = 0
    const probed: ProbedStem[] = pkg.stems.map((s) => ({ ref: s.ref, duration: 1, lengthSamples: 48000, channels: 2, sourceRate: 48000 }))
    const { refused, plan } = importExchangeIntoSong(pkg, probed, () => `id${++n}`)
    assert.equal(refused, null)
    assert.equal(plan!.stems, 1)
    assert.equal(plan!.midiTracks, 1)
    assert.equal(store.getState().undoLabel, OPEN_EXCHANGE_LABEL)

    const r = readMusic(store.getState().project.music)
    assert.equal(r.status, 'ok')
    const s = (r as { section: MusicSection }).section
    assert.deepEqual(s.tracks.map((t) => [t.name, t.type]), [['Bass', 'audio'], ['Keys', 'midi']])
    const bass = s.tracks[0]!
    assert.equal(bass.clips?.length, 1)
    assert.equal(bass.clips?.[0]!.start, 0)
    assert.deepEqual(sourcesOf(s).map((x) => x.ref), [path.join(dest, 'stems', 'Bass.wav')])
    assert.equal(s.midi!.clips.length, 1)
    assert.equal(s.midi!.clips[0]!.notes[0]!.pitch, 60)
    assert.deepEqual(s.tempoMap, [{ tick: 0, bpm: 100 }, { tick: 1920, bpm: 140 }], 'the package tempo map replaces the song one')
    assert.deepEqual(s.markers.map((m) => [m.name, m.sample]), [['Mine', 10], ['Chorus', 96000]])

    assert.equal(store.undoScope('music'), true)
    assert.deepEqual(store.getState().project.music, before, 'one undo removes everything the package added')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('a protected package imports its stems as protected media refs only', async () => {
  const { planExchangeImport } = await import('../src/renderer/src/store/exchangeImport')
  const { emptyMusicSection } = await import('../src/shared/music/model')
  const ref = `mmaudio:${'c'.repeat(32)}:${'d'.repeat(64)}`
  let n = 0
  const plan = planExchangeImport(emptyMusicSection(48000), 48000, { title: 'P', protected: true, tempoMap: [], timeSignature: null, markers: [], stems: [{ name: 'Vox', ref }], midi: [], warnings: [] }, [{ ref, duration: 1, lengthSamples: 48000, channels: 1, sourceRate: 48000 }], () => `x${++n}`)
  assert.equal(plan.tempo, null, 'no tempo map = the song keeps its own')
  const cmds = plan.command.op === 'batch' ? plan.command.commands : []
  const add = cmds.find((c) => c.op === 'addClip') as { source: { ref: string } }
  assert.equal(add.source.ref, ref)
  // A stem the probe refused is reported, never added.
  const skip = planExchangeImport(null, 48000, { title: 'P', protected: false, tempoMap: [], timeSignature: null, markers: [], stems: [{ name: 'Gone', ref: 'C:\\x.wav' }], midi: [], warnings: [] }, [], () => `y${++n}`)
  assert.equal(skip.stems, 0)
  assert.match(skip.warnings[0]!, /Gone/)
})

test('the opened message quotes the package title and falls back without one', () => {
  assert.equal(exchangeOpenedMessage('My Song', 2, 2, false), 'Opened "My Song": 2 stems and 2 MIDI tracks added. Undo removes them.')
  assert.equal(exchangeOpenedMessage('', 1, 0, true), 'Opened the exchange package: 1 stem and 0 MIDI tracks added (kept encrypted). Undo removes them.')
  assert.equal(exchangeOpenedMessage(undefined, 0, 1, false), 'Opened the exchange package: 0 stems and 1 MIDI track added. Undo removes them.')
})

test('the save dialog InfoTip explains a protected package (encrypted, opens only unlocked in Mirage, WAV)', () => {
  const p = exchangeTipText(true)
  assert.match(p, /encrypted/)
  assert.match(p, /opens only in Montage Mirage with this project unlocked/)
  assert.match(p, /WAV/)
  assert.match(exchangeTipText(false), /Stem exchange/)
  assert.doesNotMatch(exchangeTipText(false), /encrypted/)
})
