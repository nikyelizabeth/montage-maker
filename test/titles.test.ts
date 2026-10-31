import assert from 'node:assert/strict'
import { test } from 'node:test'
import { EMPTY_FILTER, makeMatcher } from '../src/shared/filter'
import { allRefs, duplicateClips, locate, setClipFields, splitClip } from '../src/shared/montage/edit'
import { effectiveArrangement } from '../src/shared/montage/effects'
import { generateArrangement, recipeHash } from '../src/shared/montage/generate'
import { normalizePanels } from '../src/shared/project'
import { cleanTitle, displayTitle, titleTip, untitled } from '../src/shared/titles'
import { DEFAULT_RENDER_SETTINGS, type MediaItem, type Project } from '../src/shared/types'

function project(): Project {
  const media: MediaItem[] = Array.from({ length: 6 }, (_, i) => ({
    id: `m${i}`,
    path: `C:/lib/holiday_${i}.jpg`,
    name: `holiday_${i}.jpg`,
    kind: 'image' as const,
    naturalDuration: null,
    width: 1920,
    height: 1080,
    durationOverride: 2,
    filter: 'inherit' as const,
    panels: []
  }))
  const render = { ...DEFAULT_RENDER_SETTINGS, layout: 2 }
  const r = { media, audio: [{ id: 'a0', path: 'C:/music/01 - song.mp3', name: '01 - song.mp3', duration: 30 }], render, panels: normalizePanels([], 2), seed: 9 }
  return { version: 4, ...r, arrangement: generateArrangement(r) }
}

test('a use’s title, then the file’s title, then the file name', () => {
  const file = { name: 'IMG_0042.jpg' }
  assert.equal(displayTitle(file), 'IMG_0042.jpg')
  assert.equal(displayTitle({ ...file, title: 'Beach' }), 'Beach')
  assert.equal(displayTitle({ ...file, title: 'Beach' }, { title: 'Beach, take 2' }), 'Beach, take 2')
  assert.equal(displayTitle(file, {}, 'Shared title'), 'Shared title')
  assert.equal(displayTitle({ ...file, title: 'Beach' }, {}, 'Shared title'), 'Beach')
  assert.equal(titleTip({ ...file, title: 'Beach', path: 'C:/x/IMG_0042.jpg' }), 'Beach\nFile: C:/x/IMG_0042.jpg')
  assert.equal(titleTip({ ...file, path: 'C:/x/IMG_0042.jpg' }), 'C:/x/IMG_0042.jpg')
  // Spaces tidied; empty or the file name again means no title.
  assert.equal(cleanTitle('  Beach   day '), 'Beach day')
  assert.equal(cleanTitle('   '), undefined)
  assert.equal(cleanTitle('IMG_0042.jpg', 'IMG_0042.jpg'), undefined)
})

test('search finds titles as well as file names and folders', () => {
  const p = project()
  p.media[2].title = 'Sunset at the pier'
  const find = (text: string): string[] => p.media.filter(makeMatcher({ ...EMPTY_FILTER, text })).map((m) => m.id)
  assert.deepEqual(find('pier'), ['m2'])
  assert.deepEqual(find('sunset holiday_2'), ['m2'])
  assert.equal(find('holiday').length, 6)
  assert.deepEqual(find('lib pier'), ['m2'])
})

test('clip titles belong to one use, follow it through split and duplicate, and never change what is made', () => {
  const p = project()
  const before = recipeHash(p)
  const a = p.arrangement
  const [first, second] = allRefs(a)
  const clip = locate(a, first)!.clip
  setClipFields(clip, { title: '  Opening shot ' })
  assert.equal(clip.title, 'Opening shot')
  assert.equal(locate(a, second)!.clip.title, undefined)
  const [copy] = duplicateClips(a, [first])
  assert.equal(locate(a, copy)!.clip.title, 'Opening shot')
  const right = splitClip(a, first, clip.start + clip.duration / 2, 30, p.media.find((m) => m.id === clip.sourceId))
  assert.ok(right)
  assert.equal(locate(a, right!)!.clip.title, 'Opening shot')
  // The resolved arrangement (preview, timeline) keeps it.
  assert.equal(locate(effectiveArrangement(p), first)!.clip.title, 'Opening shot')
  setClipFields(clip, { title: '' })
  assert.equal('title' in clip, false)

  // Titles are left out of everything that decides the output.
  p.media[0].title = 'Beach'
  p.audio[0].title = 'Our song'
  assert.equal(recipeHash(p), before)
  setClipFields(locate(a, second)!.clip, { title: 'Second' })
  a.music = [{ id: 'm0', sourceId: 'a0', in: 0, duration: 30, title: 'Intro' }]
  const plain = untitled(p)
  assert.equal(JSON.stringify(plain).includes('"title"'), false)
  assert.equal(p.media[0].title, 'Beach')
  assert.equal(locate(a, second)!.clip.title, 'Second')
  const bare = structuredClone(p)
  delete bare.media[0].title
  delete bare.audio[0].title
  delete locate(bare.arrangement, second)!.clip.title
  delete bare.arrangement.music![0].title
  assert.equal(JSON.stringify(untitled(bare)), JSON.stringify(plain))
})
