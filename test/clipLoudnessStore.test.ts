/**
 * FIX-REVIEW-1.6.17-ml-b L5b/L5d: Normalize replaces a manual gain (Undo restores it) and skips a
 * clip that changed while its loudness was being measured.
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { allRefs, locate, type ClipRef } from '../src/shared/montage/edit'
import { generateArrangement } from '../src/shared/montage/generate'
import { DEFAULT_RENDER_SETTINGS, type MediaItem } from '../src/shared/types'

let onMeasure: (() => void) | null = null
;(globalThis as unknown as { window: unknown }).window = {
  api: {
    ops: { audit: async () => ({}), policy: async () => ({}) },
    library: { op: async () => ({}) },
    preview: {
      measureClipLoudness: async () => {
        const f = onMeasure
        onMeasure = null
        f?.()
        return { lufs: -20 }
      }
    }
  }
}
const store = await import('../src/renderer/src/store/project')
const { applyToRefs, applySpeedPerRef, normalizeSelectedLoudness } = await import('../src/renderer/src/store/clipEdits')

const items: MediaItem[] = Array.from({ length: 2 }, (_, i) => ({
  id: `m${i}`,
  path: `C:/x/${i}.mp4`,
  name: `${i}.mp4`,
  kind: 'video' as const,
  naturalDuration: 30,
  hasAudio: true,
  width: 10,
  height: 10,
  durationOverride: null,
  filter: 'inherit' as const,
  panels: []
}))

function fresh(): ClipRef[] {
  const p = store.emptyProject({ ...DEFAULT_RENDER_SETTINGS, layout: 1 })
  const filled = { ...p, media: items }
  store.load({ ...filled, arrangement: generateArrangement(filled) }, 'C:/p.montage.json')
  store.markSaved('C:/p.montage.json')
  return allRefs(store.getState().project.arrangement)
}

const clip = (r: ClipRef) => locate(store.getState().project.arrangement, r)!.clip

test('L5b: Normalize replaces a manual gain, says so, and Undo restores it', async () => {
  const refs = fresh()
  assert.ok(refs.length >= 1)
  applyToRefs([refs[0]!], { gain: 3 }, 'Clip gain')
  assert.equal(clip(refs[0]!).gain, 3)
  const note = await normalizeSelectedLoudness(-14, 'all')
  assert.match(note ?? '', /Replaced the manual gain on 1 clip/)
  assert.equal(clip(refs[0]!).gain, 6)
  store.undo()
  assert.equal(clip(refs[0]!).gain, 3)
  assert.equal(clip(refs[0]!).loudness, undefined)
})

test('L5d: a clip changed while it was measured is skipped; the others are normalized', async () => {
  const refs = fresh()
  assert.ok(refs.length >= 2)
  onMeasure = () => applySpeedPerRef([{ ref: refs[0]!, change: { speed: 2 } }], true, 'Speed')
  const note = await normalizeSelectedLoudness(-14, 'all')
  assert.match(note ?? '', /Skipped 1 clip that changed while measuring/)
  assert.equal(clip(refs[0]!).loudness, undefined)
  assert.equal(clip(refs[0]!).speed, 2)
  assert.deepEqual(clip(refs[1]!).loudness, { measured: -20, target: -14 })
})
