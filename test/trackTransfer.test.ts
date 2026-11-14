import test from 'node:test'
import assert from 'node:assert/strict'
import { newInsert } from '../src/shared/audioInserts'
import { defaultLayout, defaultRouting } from '../src/shared/music/channelLayout'
import { applyMusicCommand, emptyMusicSection, type MusicSection } from '../src/shared/music/model'
import {
  DEST_SOURCE_ID_RE,
  IMPORT_TRACKS_LABEL,
  MAX_MEDIA_COPY_PLAN,
  TRACK_TRANSFER_BUNDLE_VERSION,
  TRACK_TRANSFER_LABS_ID,
  collectTrackDependencies,
  emptyDest,
  extractTrackBundle,
  isValidDestSourceId,
  musicSectionFromProject,
  parseTrackTransferBundle,
  patchImportCommandMediaRefs,
  planTrackExport,
  planTrackImport,
  remapTrackBundle,
  sanitizeTransferBaseName
} from '../src/shared/music/trackTransfer'

function seqIds(prefix: string): () => string {
  let n = 0
  return () => `${prefix}${++n}`
}

function stereoMatrix() {
  const L = defaultLayout()
  return defaultRouting(L, L)
}

/** Source section: audio + aux with send, insert, music clip, automation. */
function richSource(): MusicSection {
  let s = emptyMusicSection(48000)
  const steps = [
    { op: 'addTrack' as const, id: 'aux1', name: 'Reverb', type: 'aux' },
    { op: 'addTrack' as const, id: 'aud1', name: 'Guitar', type: 'audio' },
    {
      op: 'setTrack' as const,
      id: 'aud1',
      gainDb: -3,
      pan: 0.25,
      mute: false,
      solo: false,
      color: '#112233'
    },
    {
      op: 'setInserts' as const,
      target: 'aud1',
      inserts: [newInsert('eq1', 'eq')],
      label: 'Add EQ'
    },
    {
      op: 'setSend' as const,
      trackId: 'aud1',
      send: { id: 'snd1', to: 'aux1', level: 0.4, post: true }
    },
    {
      op: 'setOutput' as const,
      id: 'aud1',
      to: 'master',
      matrix: stereoMatrix()
    },
    {
      op: 'addClip' as const,
      trackId: 'aud1',
      clip: {
        id: 'clip1',
        media: { kind: 'music' as const, id: 'src1' },
        sourceStart: 0,
        length: 48000,
        start: 0,
        gainDb: 0,
        fadeIn: 100,
        fadeOut: 200
      },
      source: {
        id: 'src1',
        ref: 'C:\\media\\guitar.wav',
        name: 'guitar.wav',
        duration: 1,
        channels: 2,
        sampleRate: 48000
      }
    },
    {
      op: 'setClipFades' as const,
      id: 'clip1',
      fadeIn: 100,
      fadeOut: 200,
      fadeInShape: 'equalPower' as const,
      fadeOutShape: 'linear' as const
    },
    {
      op: 'automationAddPoint' as const,
      curveId: 'cv1',
      pos: 0,
      v: 0,
      create: { target: 'aud1', prop: 'volume' as const, anchor: 'absolute' as const }
    },
    {
      op: 'automationAddPoint' as const,
      curveId: 'cv1',
      pos: 24000,
      v: -6
    }
  ]
  for (const cmd of steps) {
    const r = applyMusicCommand(s, cmd)
    assert.equal(r.ok, true, r.ok ? '' : r.reason)
    s = r.ok ? r.section : s
  }
  return s
}

test('TRACK_TRANSFER_LABS_ID is stable', () => {
  assert.equal(TRACK_TRANSFER_LABS_ID, 'labs.trackTransfer')
})

test('extract refuses empty selection', () => {
  const s = emptyMusicSection()
  const r = extractTrackBundle(s, [])
  assert.equal(r.ok, false)
})

test('extract refuses unknown track id', () => {
  const s = emptyMusicSection()
  const r = extractTrackBundle(s, ['nope'])
  assert.equal(r.ok, false)
})

test('collectTrackDependencies pulls aux send targets', () => {
  const s = richSource()
  const deps = collectTrackDependencies(s, new Set(['aud1']))
  assert.ok(deps.includes('aud1'))
  assert.ok(deps.includes('aux1'))
})

test('extract includes routing dependency with warning', () => {
  const s = richSource()
  const r = extractTrackBundle(s, ['aud1'])
  assert.equal(r.ok, true)
  if (!r.ok) return
  assert.equal(r.bundle.version, TRACK_TRANSFER_BUNDLE_VERSION)
  assert.equal(r.bundle.tracks.length, 2)
  assert.ok(r.autoIncluded.includes('aux1'))
  assert.ok(r.warnings.some((w) => /routing/i.test(w)))
  assert.equal(r.bundle.sources.length, 1)
  assert.equal(r.bundle.automation.length, 1)
  assert.equal(r.bundle.mediaCopy[0]?.copyMode, 'plain')
})

test('planTrackExport matches extract', () => {
  const s = richSource()
  const a = extractTrackBundle(s, ['aud1', 'aux1'])
  const b = planTrackExport(s, ['aud1', 'aux1'])
  assert.equal(a.ok, true)
  assert.equal(b.ok, true)
  if (!a.ok || !b.ok) return
  assert.equal(a.bundle.tracks.length, b.bundle.tracks.length)
})

test('parseTrackTransferBundle refuses bad version', () => {
  const r = parseTrackTransferBundle({ version: 99, tracks: [] })
  assert.equal(r.ok, false)
})

test('remap assigns unique ids and rewrites send.to', () => {
  const s = richSource()
  const ex = extractTrackBundle(s, ['aud1'])
  assert.equal(ex.ok, true)
  if (!ex.ok) return
  const rem = remapTrackBundle(ex.bundle, seqIds('n'))
  assert.equal(rem.ok, true)
  if (!rem.ok) return
  const ids = rem.bundle.tracks.map((t) => t.id)
  assert.equal(new Set(ids).size, ids.length)
  const aud = rem.bundle.tracks.find((t) => t.name === 'Guitar')!
  const aux = rem.bundle.tracks.find((t) => t.name === 'Reverb')!
  assert.ok(aud.sends?.[0]?.to === aux.id)
  assert.notEqual(aud.id, 'aud1')
  assert.equal(rem.bundle.sources[0]?.id, rem.bundle.mediaCopy[0]?.destSourceId)
})

test('planTrackImport applies as one undo batch into empty dest', () => {
  const src = richSource()
  const ex = extractTrackBundle(src, ['aud1'])
  assert.equal(ex.ok, true)
  if (!ex.ok) return
  const dest = emptyDest(48000)
  const plan = planTrackImport(dest, ex.bundle, seqIds('i'))
  assert.equal(plan.ok, true, plan.ok ? '' : plan.reason)
  if (!plan.ok) return
  assert.equal(plan.label, IMPORT_TRACKS_LABEL)
  assert.equal(plan.command.op, 'batch')
  assert.equal(plan.tracksAdded, 2)

  const applied = applyMusicCommand(dest, plan.command)
  assert.equal(applied.ok, true, applied.ok ? '' : applied.reason)
  if (!applied.ok) return
  assert.equal(applied.section.tracks.length, 2)
  const guitar = applied.section.tracks.find((t) => t.name === 'Guitar')!
  assert.ok(guitar)
  assert.equal(guitar.clips?.length, 1)
  assert.equal(guitar.clips![0]!.fadeInShape, 'equalPower')
  assert.equal(guitar.inserts?.length, 1)
  assert.ok(guitar.sends?.length === 1)
  assert.equal(applied.section.sources?.length, 1)
  assert.ok((applied.section.automation ?? []).some((c) => c.target === guitar.id))
})

test('import into project with existing tracks keeps them', () => {
  let dest = emptyMusicSection(48000)
  const add = applyMusicCommand(dest, { op: 'addTrack', id: 'keep', name: 'Keep', type: 'audio' })
  assert.equal(add.ok, true)
  if (!add.ok) return
  dest = add.section

  const src = richSource()
  const ex = extractTrackBundle(src, ['aud1', 'aux1'])
  assert.equal(ex.ok, true)
  if (!ex.ok) return
  const plan = planTrackImport(dest, ex.bundle, seqIds('j'))
  assert.equal(plan.ok, true, plan.ok ? '' : plan.reason)
  if (!plan.ok) return
  const applied = applyMusicCommand(dest, plan.command)
  assert.equal(applied.ok, true, applied.ok ? '' : applied.reason)
  if (!applied.ok) return
  assert.equal(applied.section.tracks.length, 3)
  assert.ok(applied.section.tracks.some((t) => t.id === 'keep'))
})

test('sample-rate mismatch adds a warning', () => {
  const src = richSource()
  const ex = extractTrackBundle(src, ['aud1', 'aux1'])
  assert.equal(ex.ok, true)
  if (!ex.ok) return
  const dest = emptyDest(44100)
  const plan = planTrackImport(dest, ex.bundle, seqIds('k'))
  assert.equal(plan.ok, true)
  if (!plan.ok) return
  assert.ok(plan.warnings.some((w) => /sample rate/i.test(w)))
})

test('MIDI track + clip round-trips', () => {
  let src = emptyMusicSection(48000)
  const a = applyMusicCommand(src, { op: 'addMidiTrack', id: 'm1', name: 'Keys' })
  assert.equal(a.ok, true)
  if (!a.ok) return
  src = a.section
  const b = applyMusicCommand(src, {
    op: 'midi',
    command: {
      op: 'putClip',
      clip: {
        id: 'mc1',
        trackId: 'm1',
        startTick: 0,
        lengthTicks: 960,
        notes: [{ id: 'n1', tick: 0, duration: 480, channel: 0, pitch: 60, velocity: 100 }],
        events: []
      }
    }
  })
  assert.equal(b.ok, true)
  if (!b.ok) return
  src = b.section

  const ex = extractTrackBundle(src, ['m1'])
  assert.equal(ex.ok, true)
  if (!ex.ok) return
  assert.equal(ex.bundle.midiClips.length, 1)

  const plan = planTrackImport(emptyDest(), ex.bundle, seqIds('m'))
  assert.equal(plan.ok, true, plan.ok ? '' : plan.reason)
  if (!plan.ok) return
  const applied = applyMusicCommand(emptyDest(), plan.command)
  assert.equal(applied.ok, true, applied.ok ? '' : applied.reason)
  if (!applied.ok) return
  assert.equal(applied.section.tracks.length, 1)
  assert.equal(applied.section.tracks[0]!.type, 'midi')
  assert.equal(applied.section.midi?.clips.length, 1)
  assert.equal(applied.section.midi!.clips[0]!.notes.length, 1)
})

test('musicSectionFromProject reads project.music', () => {
  const section = emptyMusicSection(48000)
  const r = musicSectionFromProject({ music: section })
  assert.equal(r.ok, true)
  if (!r.ok) return
  assert.equal(r.section.sampleRate, 48000)
})

test('musicSectionFromProject refuses absent music', () => {
  const r = musicSectionFromProject({ title: 'x' })
  assert.equal(r.ok, false)
})

test('patchImportCommandMediaRefs rewrites addClip.source.ref', () => {
  const cmd = {
    op: 'batch' as const,
    label: IMPORT_TRACKS_LABEL,
    commands: [
      {
        op: 'addClip' as const,
        trackId: 't1',
        clip: {
          id: 'c1',
          media: { kind: 'music' as const, id: 'd1' },
          length: 10,
          start: 0
        },
        source: {
          id: 'd1',
          ref: 'C:\\old\\a.wav',
          name: 'a',
          duration: 1,
          channels: 2,
          sampleRate: 48000
        }
      }
    ]
  }
  const patched = patchImportCommandMediaRefs(cmd, [{ destSourceId: 'd1', ref: 'C:\\new\\a.wav', ok: true }])
  assert.equal(patched.op, 'batch')
  if (patched.op !== 'batch') return
  const add = patched.commands[0]
  assert.ok(add && add.op === 'addClip' && add.source)
  if (add.op !== 'addClip' || !add.source) return
  assert.equal(add.source.ref, 'C:\\new\\a.wav')
})

test('labs.trackTransfer is listed in LABS_FLAGS (default off) and commands resolve', async () => {
  const { LABS_FLAGS, labsFlagById } = await import('../src/shared/flags')
  const { commandById } = await import('../src/shared/commands')
  const flag = labsFlagById('labs.trackTransfer')
  assert.ok(flag, 'labs.trackTransfer must be in LABS_FLAGS')
  assert.equal(flag!.defaultEnabled, false)
  assert.equal(flag!.risk, 'low')
  assert.ok(LABS_FLAGS.some((f) => f.id === 'labs.trackTransfer'))
  assert.ok(commandById('labs.trackTransfer'), 'labs.trackTransfer command')
  assert.ok(commandById('labs.trackTransferExport'), 'labs.trackTransferExport command')
})

test('destSourceId regex rejects path traversal ids', () => {
  assert.equal(isValidDestSourceId('../../x'), false)
  assert.equal(isValidDestSourceId('a/b'), false)
  assert.equal(isValidDestSourceId('a\\b'), false)
  assert.equal(isValidDestSourceId('ok_id-1'), true)
  assert.equal(DEST_SOURCE_ID_RE.test('tt-m3x-1'), true)
  assert.equal(MAX_MEDIA_COPY_PLAN, 512)
})

test('sanitizeTransferBaseName strips path segments', () => {
  assert.equal(sanitizeTransferBaseName('..\\..\\secret.wav'), 'secret.wav')
  assert.equal(sanitizeTransferBaseName('/tmp/a b.wav'), 'a_b.wav')
})

test('ciphertext mediaCopy mode for .mmenc refs', () => {
  let s = emptyMusicSection(48000)
  const r1 = applyMusicCommand(s, { op: 'addTrack', id: 'a', name: 'A', type: 'audio' })
  assert.equal(r1.ok, true)
  if (!r1.ok) return
  s = r1.section
  const r2 = applyMusicCommand(s, {
    op: 'addClip',
    trackId: 'a',
    clip: {
      id: 'c',
      media: { kind: 'music', id: 's1' },
      length: 100,
      start: 0
    },
    source: {
      id: 's1',
      ref: 'C:\\Users\\x\\AppData\\protected-audio\\abc\\deadbeef.mmenc',
      name: 'sealed',
      duration: 1,
      channels: 2,
      sampleRate: 48000
    }
  })
  assert.equal(r2.ok, true)
  if (!r2.ok) return
  const ex = extractTrackBundle(r2.section, ['a'])
  assert.equal(ex.ok, true)
  if (!ex.ok) return
  assert.equal(ex.bundle.mediaCopy[0]?.copyMode, 'ciphertext')
})
