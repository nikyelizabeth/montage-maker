import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  buildChordLink,
  buildSectionLink,
  chordLinkStatus,
  extractChordLinks,
  extractSectionLinks,
  planMarkerSyncCommand,
  resolveChordLabel,
  sectionLinkStatus,
  sectionSample,
  syncChordArrangementLinks
} from '../src/shared/documents/chords'
import { applyDocumentOp } from '../src/shared/documents/ops'
import { emptyProjectDocuments, type ProjectDocumentsBlock } from '../src/shared/documents/projectDocuments'
import { extractWikiLinks } from '../src/shared/documents/graph'
import { applyMusicCommand, emptyMusicSection } from '../src/shared/music/model'

function seedNoteWithArrangement(): ProjectDocumentsBlock {
  let block = emptyProjectDocuments({ id: 'p', name: 'P', profileId: 'p1' })
  const a = applyDocumentOp(block, {
    type: 'documents.create',
    id: 'lyrics',
    name: 'Lyrics',
    format: 'markdown',
    profileId: 'p1',
    protected: true
  })
  assert.ok(!('refused' in a))
  block = a.block
  // music-arrangement kind record (SA4 target); no second documents store.
  block = {
    ...block,
    set: {
      ...block.set,
      documents: [
        ...block.set.documents,
        {
          id: 'arr-1',
          kind: 'music-arrangement',
          name: 'Song',
          version: 1,
          contentHash: 'arr',
          profileId: 'p1',
          links: []
        }
      ]
    }
  }
  return block
}

test('section and chord tokens extract/build; wiki skips them', () => {
  const text = `${buildSectionLink(90_000, 'Verse')} then ${buildChordLink(90_000, 'IV')} and [[tc:00:01.000|hit]] [[Beta]]`
  const sections = extractSectionLinks(text)
  const chords = extractChordLinks(text)
  assert.equal(sections.length, 1)
  assert.deepEqual([sections[0].ms, sections[0].name, sections[0].mode], [90_000, 'Verse', 'live'])
  assert.equal(chords.length, 1)
  assert.deepEqual([chords[0].ms, chords[0].label], [90_000, 'IV'])
  assert.equal(extractWikiLinks(text).map((w) => w.target).join(','), 'Beta')
  assert.equal(sectionLinkStatus(sections[0], { durationMs: 60_000 }), 'out-of-range')
  assert.equal(chordLinkStatus(chords[0], {}), 'ok')
  const pinned = extractSectionLinks(buildSectionLink(1000, 'A', 'pinned', 2))[0]
  assert.equal(sectionLinkStatus(pinned, { versions: [1] }), 'missing-version')
  assert.equal(sectionLinkStatus(pinned, { versions: [2] }), 'ok')
})

test('resolveChordLabel uses diatonic pads / parseDegrees only (no brand library)', () => {
  const key = { root: 0, scale: 'major' as const }
  const iv = resolveChordLabel('IV', key)
  assert.ok(!('refused' in iv))
  assert.equal(iv.pad.name, 'F')
  assert.equal(iv.degree, 4)
  const byName = resolveChordLabel('Am', { root: 0, scale: 'major' })
  assert.ok(!('refused' in byName))
  assert.equal(byName.pad.degree, 6)
  assert.equal('refused' in resolveChordLabel('JazzBrandX9', key), true)
})

test('syncChordArrangementLinks adds SA4 edge; cycles refused; protected body stays in block', () => {
  let block = seedNoteWithArrangement()
  const set = applyDocumentOp(block, {
    type: 'documents.insertSectionLink',
    id: 'lyrics',
    ms: 30_000,
    name: 'Chorus'
  })
  assert.ok(!('refused' in set))
  block = set.block
  assert.ok(block.set.documents.find((d) => d.id === 'lyrics')?.protected)
  assert.match(block.bodies.lyrics.text, /\[\[sec:/)

  const sync = syncChordArrangementLinks(block, 'lyrics')
  assert.equal(sync.refused.length, 0)
  assert.equal(sync.arrangementId, 'arr-1')
  block = sync.block
  const lyrics = block.set.documents.find((d) => d.id === 'lyrics')!
  assert.ok(lyrics.links.some((l) => l.to === 'arr-1' && l.id.startsWith('chordlink:')))

  const viaOp = applyDocumentOp(block, { type: 'documents.syncChordLinks', id: 'lyrics' })
  assert.ok(!('refused' in viaOp))

  // Cycle: arrangement cannot also live-depend back through a forged chordlink owner swap —
  // wouldCreateCycle when lyrics already depends on arr; reverse edge from a second doc is enough.
  let block2 = emptyProjectDocuments({ id: 'p2', name: 'P2', profileId: 'p1' })
  const n = applyDocumentOp(block2, {
    type: 'documents.create',
    id: 'note',
    name: 'Note',
    format: 'markdown',
    profileId: 'p1'
  })
  assert.ok(!('refused' in n))
  block2 = {
    ...n.block,
    set: {
      ...n.block.set,
      documents: [
        ...n.block.set.documents,
        {
          id: 'arr-1',
          kind: 'music-arrangement',
          name: 'Song',
          version: 1,
          contentHash: 'arr',
          profileId: 'p1',
          links: [{ id: 'chordlink:arr-1>note', from: 'arr-1', to: 'note', mode: 'live' }]
        }
      ]
    },
    bodies: {
      ...n.block.bodies,
      note: { format: 'markdown', text: buildSectionLink(1000, 'A') }
    }
  }
  const cyc = syncChordArrangementLinks(block2, 'note')
  assert.ok(cyc.refused.some((r) => r.startsWith('cycle:')))
})

test('planMarkerSyncCommand updates arrangement markers; undo restores via music batch', () => {
  const section = { ...emptyMusicSection(48_000), keySig: 'C major' }
  const text = `${buildSectionLink(1000, 'Intro')}\n${buildChordLink(2000, 'V')}`
  assert.equal(sectionSample(1000, 48_000), 48_000)
  const plan = planMarkerSyncCommand(section, text, 'lyrics')
  assert.ok(!('refused' in plan))
  const applied = applyMusicCommand(section, plan)
  assert.equal(applied.ok, true)
  if (!applied.ok) return
  assert.equal(applied.section.markers.length, 2)
  assert.ok(applied.section.markers.some((m) => m.name === 'Intro'))
  assert.ok(applied.section.markers.some((m) => m.name === 'chord:G'))

  const cleared = planMarkerSyncCommand(applied.section, '', 'lyrics')
  assert.ok(!('refused' in cleared))
  const gone = applyMusicCommand(applied.section, cleared)
  assert.equal(gone.ok, true)
  if (!gone.ok) return
  assert.equal(gone.section.markers.length, 0)
})

test('insert section/chord ops undo via setText', () => {
  let block = seedNoteWithArrangement()
  const ins = applyDocumentOp(block, {
    type: 'documents.insertChordLink',
    id: 'lyrics',
    ms: 5000,
    label: 'ii',
    atOffset: 0
  })
  assert.ok(!('refused' in ins))
  assert.equal(ins.undoLabel, 'Insert chord link')
  assert.ok(ins.undo && ins.undo.type === 'documents.setText')
  const undone = applyDocumentOp(ins.block, ins.undo!)
  assert.ok(!('refused' in undone))
  assert.equal(undone.block.bodies.lyrics.text, block.bodies.lyrics.text)
})
