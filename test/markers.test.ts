import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyPatches, enablePatches, produce, produceWithPatches } from 'immer'
import { generateArrangement } from '../src/shared/montage/generate'
import { chapterMetadata, cleanMarkers, markersCsv, markersText, nextMarker, previousMarker, snapTime, youtubeChapterClock, youtubeChapterText, type Marker } from '../src/shared/montage/markers'
import { normalizeProject } from '../src/shared/montage/migrate'
import { applyProjectBatch, planBatch } from '../src/shared/oplayer/plan'
import type { Batch, OpsContext } from '../src/shared/oplayer/types'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_AUTO_LAYOUT, DEFAULT_RENDER_SETTINGS, type MediaItem, type Project } from '../src/shared/types'

enablePatches()

const item = (i: number): MediaItem => ({ id: `m${i}`, path: `C:/lib/${i}`, name: `${i}`, kind: 'image', naturalDuration: null, width: 1000, height: 800, durationOverride: 2, filter: 'inherit', panels: [], assetId: `a${i}` })
function project(): Project {
  const render = { ...DEFAULT_RENDER_SETTINGS, fps: 30, autoLayout: { ...DEFAULT_AUTO_LAYOUT, enabled: true, minPanels: 2, maxPanels: 2, sceneLength: 4 } }
  const r = { media: [item(0), item(1), item(2), item(3)], audio: [], render, panels: normalizePanels([], render.layout), seed: 3 }
  return { version: 4, ...r, arrangement: generateArrangement(r) } as Project
}
const ctx: OpsContext = { allowProtected: true, mediaItem: () => null, lib: () => null, folderExists: () => false, folderProtected: () => false, collection: () => null }
const batch = (op: string, args: Record<string, unknown>): Batch => ({ v: 1, label: 'mk', ops: [{ id: 'o0', op, args }] })
const run = (p: Project, op: string, args: Record<string, unknown>): Project => {
  const b = batch(op, args)
  const plan = planBatch(p, b, 'user', ctx)
  assert.equal(plan.ok, true, plan.errors.join())
  return produce(p, (d) => applyProjectBatch(d, b, ctx))
}

test('marker.add / set / remove, each one undo step', () => {
  const p0 = project()
  assert.equal(p0.arrangement.markers, undefined)
  const b = batch('marker.add', { t: 2.5, name: '  Intro\n', color: '#FF0000', note: 'check' })
  const [p1, , inverse] = produceWithPatches(p0, (d) => applyProjectBatch(d, b, ctx))
  assert.deepEqual(p1.arrangement.markers, [{ id: 'mk1', t: 2.5, name: 'Intro', color: '#ff0000', note: 'check' }])
  assert.equal(applyPatches(p1, inverse).arrangement.markers, undefined)
  const p2 = run(p1, 'marker.add', { t: 1 })
  assert.equal(p2.arrangement.markers![1].id, 'mk2')
  assert.equal(p2.arrangement.markers![1].color, '#f5a524')
  const p3 = run(p2, 'marker.set', { id: 'mk1', t: 4, end: 6, name: 'Part', note: '' })
  assert.deepEqual(p3.arrangement.markers![0], { id: 'mk1', t: 4, end: 6, name: 'Part', color: '#ff0000' })
  // Moving a range keeps its length.
  const p4 = run(p3, 'marker.set', { id: 'mk1', t: 5 })
  assert.deepEqual([p4.arrangement.markers![0].t, p4.arrangement.markers![0].end], [5, 7])
  const p5 = run(p4, 'marker.set', { id: 'mk1', clearEnd: true })
  assert.equal(p5.arrangement.markers![0].end, undefined)
  const p6 = run(run(p5, 'marker.remove', { id: 'mk1' }), 'marker.remove', { id: 'mk2' })
  assert.equal(p6.arrangement.markers, undefined)
})

test('marker ops refuse bad input', () => {
  const p = run(project(), 'marker.add', { t: 3 })
  for (const [op, args] of [
    ['marker.add', { t: 3, end: 2 }],
    ['marker.add', { t: 3, color: 'red' }],
    ['marker.set', { id: 'nope', t: 1 }],
    ['marker.set', { id: 'mk1', end: 1 }],
    ['marker.set', { id: 'mk1', end: 9, clearEnd: true }],
    ['marker.remove', { id: 'nope' }]
  ] as [string, Record<string, unknown>][])
    assert.equal(planBatch(p, batch(op, args), 'user', ctx).ok, false, `${op} ${JSON.stringify(args)}`)
})

test('old projects open without markers; bad saved markers are cleaned; regenerating keeps them', () => {
  const p = project()
  const old = normalizeProject(JSON.parse(JSON.stringify(p)))
  assert.equal(old.arrangement.markers, undefined)
  const withBad = JSON.parse(JSON.stringify(p))
  withBad.arrangement.markers = [{ id: 'a', t: 1, name: 'ok', color: 'nope' }, { id: 'a', t: 2 }, { t: 3 }, { id: 'b', t: -1 }, { id: 'c', t: 4, end: 3, name: 'x\u0000y', color: '#00ff00' }, 7]
  const m = normalizeProject(withBad).arrangement.markers!
  assert.deepEqual(m, [{ id: 'a', t: 1, name: 'ok', color: '#f5a524' }, { id: 'c', t: 4, name: 'x y', color: '#00ff00' }])
  const kept = run(p, 'marker.add', { t: 1, name: 'Keep' })
  const again = generateArrangement({ media: kept.media, audio: [], render: kept.render, panels: kept.panels, seed: 9, arrangement: kept.arrangement })
  assert.equal(again.markers![0].name, 'Keep')
  assert.equal(cleanMarkers([]), undefined)
})

test('chapters: point markers run to the next one, ranges to their end, a cut export shifts and clamps', () => {
  const list: Marker[] = [
    { id: 'a', t: 0, name: 'Start', color: '#fff000' },
    { id: 'b', t: 10, name: 'A=B; #1', color: '#fff000' },
    { id: 'c', t: 15, end: 18, name: '', color: '#fff000' }
  ]
  assert.equal(chapterMetadata(undefined, 0, 30), null)
  const all = chapterMetadata(list, 0, 30)!
  assert.ok(all.startsWith(';FFMETADATA1\n'))
  assert.ok(all.includes('START=0\nEND=10000\ntitle=Start'))
  assert.ok(all.includes('START=10000\nEND=15000\ntitle=A\\=B\\; \\#1'))
  assert.ok(all.includes('START=15000\nEND=18000\ntitle=Marker'))
  // Export of 12 s .. 20 s: the chapter at 10 s still covers the start, the one at 15 s moves to 3 s.
  const cut = chapterMetadata(list, 12, 8)!
  assert.ok(cut.includes('START=0\nEND=3000\ntitle=A'))
  assert.ok(cut.includes('START=3000\nEND=6000'))
  assert.equal(chapterMetadata(list, 40, 5), null)
})

test('list exports and navigation helpers', () => {
  const list: Marker[] = [
    { id: 'b', t: 75.5, name: '=cmd, "x"', color: '#ff0000', note: 'a\nb' },
    { id: 'a', t: 1.25, end: 2, name: 'One', color: '#00ff00' }
  ]
  const csv = markersCsv(list)
  assert.equal(csv.split('\r\n')[0], 'Name,Start (s),End (s),Start,Colour,Note')
  assert.equal(csv.split('\r\n')[1], 'One,1.250,2.000,0:01.250,#00ff00,')
  assert.ok(csv.includes('"\'=cmd, ""x"""'), csv)
  assert.equal(markersText(list).split('\r\n')[0], '0:01.250 -> 0:02.000  One')
  assert.equal(nextMarker(list, 1.25)!.id, 'b')
  assert.equal(previousMarker(list, 75.5)!.id, 'a')
  assert.equal(nextMarker(list, 80), null)
  assert.equal(snapTime(1.3, [1.25, 9], 0.1), 1.25)
  assert.equal(snapTime(2, [1.25, 9], 0.1), 2)
})

test('YouTube chapter text: clocks, first at 0:00, count and 10 s gap rules', () => {
  assert.equal(youtubeChapterClock(0), '0:00')
  assert.equal(youtubeChapterClock(75), '1:15')
  assert.equal(youtubeChapterClock(3661), '1:01:01')
  const good: Marker[] = [
    { id: 'a', t: 0, name: 'Intro', color: '#f5a524' },
    { id: 'b', t: 12, name: 'Verse', color: '#f5a524' },
    { id: 'c', t: 30, end: 40, name: 'Chorus', color: '#f5a524' }
  ]
  const yt = youtubeChapterText(good)
  assert.equal(yt.ok, true)
  assert.equal(yt.text, '0:00 Intro\r\n0:12 Verse\r\n0:30 Chorus\r\n')
  const bad = youtubeChapterText([
    { id: 'a', t: 5, name: 'Late', color: '#f5a524' },
    { id: 'b', t: 8, name: 'Close', color: '#f5a524' }
  ])
  assert.equal(bad.ok, false)
  assert.ok(bad.warnings.some((w) => w.includes('0:00')))
  assert.ok(bad.warnings.some((w) => w.includes('3')))
  assert.ok(bad.warnings.some((w) => w.includes('10')))
  assert.equal(bad.text, '0:05 Late\r\n0:08 Close\r\n')
})
