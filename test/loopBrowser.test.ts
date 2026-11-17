import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  applyLoopDropPlan,
  decodeLoopBrowserDrag,
  encodeLoopBrowserDrag,
  groupLoopsByTag,
  LOOP_BROWSER_ASSET_MIME,
  loopBrowserTags,
  loopRefsFromIds,
  planLoopDropCommands,
  queryLoopBrowser,
  type LoopEntry,
  type LoopImportProbe
} from '../src/shared/music/loopBrowser'
import { emptyMusicSection } from '../src/shared/music/model'
import { loopBrowserIdsFromDrag, loopBrowserRefsFromDrag } from '../src/renderer/src/components/music/loopBrowserDrop'
import { loopsFromLibraryAudio } from '../src/renderer/src/components/music/LoopBrowserHost'
import type { AssetView } from '../src/shared/library'
import {
  isPackLoopAudioPath,
  loopsFromPackInstall,
  mergeLoopCatalogues,
  packLoopEntryId
} from '../src/shared/music/packLoopFeed'
import { audioRefsFromLoopOrLibraryIds, setLoopCatalogue } from '../src/renderer/src/store/loopCatalogue'

const L = (partial: Partial<LoopEntry> & Pick<LoopEntry, 'id' | 'title' | 'src'>): LoopEntry => ({
  tags: [],
  ...partial
})

const catalogue: LoopEntry[] = [
  L({ id: 'kick1', title: 'Punch Kick', src: 'C:\\packs\\a\\kick.wav', tags: ['kick', 'drums'], bpm: 120, durationSec: 1 }),
  L({ id: 'snare1', title: 'Snap Snare', src: 'C:\\packs\\a\\snare.wav', tags: ['snare'], packId: 'PACK-A' }),
  L({ id: 'pad1', title: 'Warm Pad', src: 'mmlib:pad1.wav', tags: ['pad'] }),
  L({ id: 'fx1', title: 'Riser', src: 'C:\\packs\\a\\riser.wav', tags: [] })
]

test('loop browser: tags are unique and sorted; query filters by tag and words', () => {
  assert.deepEqual(loopBrowserTags(catalogue), ['drums', 'kick', 'pad', 'snare'])
  assert.deepEqual(
    queryLoopBrowser(catalogue, { words: '', tag: 'drums', tags: [] }).map((x) => x.id),
    ['kick1']
  )
  assert.deepEqual(
    queryLoopBrowser(catalogue, { words: 'warm', tag: null, tags: [] }).map((x) => x.id),
    ['pad1']
  )
  assert.deepEqual(
    queryLoopBrowser(catalogue, { words: '', tag: null, tags: ['drums', 'kick'] }).map((x) => x.id),
    ['kick1']
  )
  assert.equal(queryLoopBrowser(catalogue, { words: 'zzz', tag: null, tags: [] }).length, 0)
})

test('loop browser: groups by first tag alphabetically; untagged last', () => {
  const groups = groupLoopsByTag(queryLoopBrowser(catalogue)).map((g) => ({
    label: g.label,
    ids: g.items.map((i) => i.id)
  }))
  // kick1 tags kick+drums → first alpha is drums
  assert.deepEqual(groups, [
    { label: 'drums', ids: ['kick1'] },
    { label: 'pad', ids: ['pad1'] },
    { label: 'snare', ids: ['snare1'] },
    { label: 'Untagged', ids: ['fx1'] }
  ])
})

test('loop browser: drag MIME matches Library assets; decode refuses junk', () => {
  assert.equal(LOOP_BROWSER_ASSET_MIME, 'application/x-mm-assets')
  assert.deepEqual(decodeLoopBrowserDrag(encodeLoopBrowserDrag(['kick1', 'kick1', ''])), ['kick1'])
  assert.deepEqual(decodeLoopBrowserDrag('not-json'), [])
  assert.deepEqual(decodeLoopBrowserDrag([1, 'snare1']), ['snare1'])
  assert.deepEqual(loopRefsFromIds(['kick1', 'pad1', 'missing'], catalogue), [
    'C:\\packs\\a\\kick.wav',
    'mmlib:pad1.wav'
  ])
  assert.deepEqual(loopBrowserRefsFromDrag(encodeLoopBrowserDrag(['snare1']), catalogue), [
    'C:\\packs\\a\\snare.wav'
  ])
  assert.deepEqual(loopBrowserIdsFromDrag(['fx1']), ['fx1'])
})

test('loop browser drop into project: plan adds track + clip; apply lands clip on arrangement', () => {
  const probes: LoopImportProbe[] = [
    {
      ref: 'C:\\packs\\a\\kick.wav',
      name: 'kick.wav',
      duration: 1,
      lengthSamples: 48000,
      channels: 2,
      sourceRate: 48000,
      start: 0
    }
  ]
  let n = 0
  const ids = (): { trackId: string; sourceId: string; clipId: string } => {
    n += 1
    return { trackId: `t${n}`, sourceId: `s${n}`, clipId: `c${n}` }
  }
  const empty = emptyMusicSection(48000)
  const cmds = planLoopDropCommands(empty, probes, ids)
  assert.equal(cmds[0]?.op, 'addTrack')
  assert.equal(cmds[1]?.op, 'addClip')
  const next = applyLoopDropPlan(empty, cmds)
  assert.equal(next.tracks.length, 1)
  assert.equal(next.tracks[0]!.clips?.length, 1)
  assert.equal(next.sources?.length, 1)
  assert.equal(next.sources![0]!.ref, 'C:\\packs\\a\\kick.wav')
  assert.equal(next.tracks[0]!.clips![0]!.media.kind, 'music')
})

test('loop browser host: Library audio maps to LoopEntry catalogue (non-audio skipped)', () => {
  const assets = [
    {
      id: 'a1',
      kind: 'audio',
      title: 'Kick',
      originalName: 'kick.wav',
      tags: ['kick'],
      src: 'C:\\lib\\kick.wav',
      duration: 1.5
    },
    {
      id: 'v1',
      kind: 'video',
      originalName: 'clip.mp4',
      tags: [],
      src: 'C:\\lib\\clip.mp4',
      duration: 10
    }
  ] as unknown as AssetView[]
  const loops = loopsFromLibraryAudio(assets)
  assert.equal(loops.length, 1)
  assert.deepEqual(loops[0], {
    id: 'a1',
    title: 'Kick',
    src: 'C:\\lib\\kick.wav',
    tags: ['kick'],
    durationSec: 1.5
  })
})

test('pack loop feed: audio files map to LoopEntry; non-audio skipped; ids stable', () => {
  assert.equal(isPackLoopAudioPath('files/kick.wav'), true)
  assert.equal(isPackLoopAudioPath('files/readme.txt'), false)
  const rows = loopsFromPackInstall(
    'PACK-FIXTURE',
    'C:/SoundLibrary/packs/PACK-FIXTURE',
    [
      { path: 'files/kick.wav', licenceId: 'CC0-1.0' },
      { path: 'NOTICE.txt', licenceId: 'CC0-1.0' },
      { path: 'files/snare.flac', licenceId: 'self-made', title: 'Snap' }
    ],
    { join: (dir, ...parts) => `${dir}/${parts.join('/')}` }
  )
  assert.equal(rows.length, 2)
  assert.equal(rows[0]!.id, packLoopEntryId('PACK-FIXTURE', 'files/kick.wav'))
  assert.equal(rows[0]!.packId, 'PACK-FIXTURE')
  assert.equal(rows[0]!.src, 'C:/SoundLibrary/packs/PACK-FIXTURE/files/kick.wav')
  assert.ok(rows[0]!.tags.includes('pack'))
  assert.equal(rows[1]!.title, 'Snap')
})

test('pack loop feed: merge prefers Library src and dedupes by path', () => {
  const lib = [L({ id: 'a1', title: 'Lib Kick', src: 'C:\\packs\\a\\kick.wav', tags: ['lib'] })]
  const pack = [
    L({ id: 'pack:PACK-A:files/kick.wav', title: 'Pack Kick', src: 'C:/packs/a/kick.wav', tags: ['pack'], packId: 'PACK-A' }),
    L({ id: 'pack:PACK-A:files/snare.wav', title: 'Pack Snare', src: 'C:/packs/a/snare.wav', tags: ['pack'], packId: 'PACK-A' })
  ]
  const merged = mergeLoopCatalogues(lib, pack)
  assert.equal(merged.length, 2)
  assert.equal(merged[0]!.id, 'a1')
  assert.equal(merged[1]!.title, 'Pack Snare')
})

test('loop catalogue store: pack ids resolve when Library misses them', () => {
  setLoopCatalogue([
    L({ id: 'pack:PACK-A:files/snare.wav', title: 'Snare', src: 'C:\\SoundLibrary\\packs\\PACK-A\\files\\snare.wav', packId: 'PACK-A' })
  ])
  assert.deepEqual(audioRefsFromLoopOrLibraryIds(['pack:PACK-A:files/snare.wav']), [
    'C:\\SoundLibrary\\packs\\PACK-A\\files\\snare.wav'
  ])
  setLoopCatalogue([])
})

test('loop browser drop: second loop at same playhead gets a new track (no overlap stack)', () => {
  const probe = (ref: string, name: string): LoopImportProbe => ({
    ref,
    name,
    duration: 1,
    lengthSamples: 48000,
    channels: 1,
    sourceRate: 48000,
    start: 0
  })
  let n = 0
  const ids = (): { trackId: string; sourceId: string; clipId: string } => {
    n += 1
    return { trackId: `t${n}`, sourceId: `s${n}`, clipId: `c${n}` }
  }
  const cmds = planLoopDropCommands(emptyMusicSection(), [probe('a.wav', 'a'), probe('b.wav', 'b')], ids)
  const section = applyLoopDropPlan(emptyMusicSection(), cmds)
  assert.equal(section.tracks.length, 2, 'overlapping imports open a second audio track')
  assert.equal(section.tracks.flatMap((t) => t.clips ?? []).length, 2)
})
