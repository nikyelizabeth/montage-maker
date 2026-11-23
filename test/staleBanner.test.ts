import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as store from '../src/renderer/src/store/project'
import { recipeHash } from '../src/shared/montage/generate'
import { DEFAULT_RENDER_SETTINGS, type MediaItem } from '../src/shared/types'

const items = (n: number): MediaItem[] =>
  Array.from({ length: n }, (_, i) => ({
    id: `m${i}`,
    path: `C:/x/${i}.jpg`,
    name: `${i}.jpg`,
    kind: 'image' as const,
    naturalDuration: null,
    width: 10,
    height: 10,
    durationOverride: null,
    filter: 'inherit' as const,
    panels: []
  }))

/** Same predicate as the "recipe changed" banner in TimelineView. */
const banner = (): boolean => {
  const p = store.getState().project
  return p.arrangement.edited && p.arrangement.generatedFrom !== recipeHash(p)
}

test('stale banner: absent after load of a hand-edited project, shows only after a real recipe change, clears on undo', () => {
  const p = store.emptyProject({ ...DEFAULT_RENDER_SETTINGS, layout: 2 })
  store.load({ ...p, media: items(6) }, 'C:/b.montage.json')
  store.edit('Seed', (d) => void (d.seed = d.seed + 1)) // settle: arrangement generated for these media
  // Hand edit: marks the arrangement edited; the edit itself does not stale the recipe.
  store.edit('Hand edit', (d) => void (d.arrangement.edited = true))
  assert.equal(store.getState().project.arrangement.edited, true)
  assert.equal(banner(), false, 'no banner right after the hand edit')

  // Reload the saved project (what opening it does): still no banner.
  store.load(store.getState().project, 'C:/b.montage.json')
  assert.equal(banner(), false, 'no banner after load')

  // Output-only change: never stale.
  store.edit('Change frame rate', (d) => void (d.render.fps = 60))
  assert.equal(banner(), false, 'output-only change is not a recipe change')

  // A real recipe change on an edited arrangement keeps the edits and shows the banner.
  store.edit('Change photo length', (d) => void (d.render.photoDuration = 9))
  assert.equal(banner(), true, 'banner after a real recipe change')

  // Undo clears it.
  store.undo()
  assert.equal(banner(), false, 'banner cleared by undo')
})

test('stale banner: a probe that fills naturalDuration of a video after load is a recipe change (hash includes it)', () => {
  const p = store.emptyProject({ ...DEFAULT_RENDER_SETTINGS, layout: 2 })
  const media = items(3).map((m, i) => (i === 0 ? { ...m, kind: 'video' as const } : m))
  store.load({ ...p, media }, 'C:/c.montage.json')
  store.edit('Seed', (d) => void (d.seed = d.seed + 1))
  store.edit('Hand edit', (d) => void (d.arrangement.edited = true))
  assert.equal(banner(), false)
  const before = recipeHash(store.getState().project)
  store.edit('Probe', (d) => void (d.media[0].naturalDuration = 12.5))
  // Documents current behaviour: no renderer code path probes after load, so this is not reachable in the app.
  assert.notEqual(recipeHash(store.getState().project), before)
  assert.equal(banner(), true)
})
