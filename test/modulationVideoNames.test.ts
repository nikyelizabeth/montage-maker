import assert from 'node:assert/strict'
import { test } from 'node:test'
import { pictureLayerName, pictureRowName } from '../src/renderer/src/components/music/modulatePicture'

// FIX-R14-modulation-video-b-review #3: a picture row names its layer as the timeline does, never by its raw id.
test('picture rows: whole picture, panel lanes by their timeline label, other layers numbered from 1', () => {
  assert.equal(pictureLayerName('output', []), 'Picture')
  assert.equal(pictureLayerName('p1', []), 'Main')
  assert.equal(pictureLayerName('p2', [{}, {}]), 'B-roll')
  assert.equal(pictureLayerName('p3', []), 'B-roll 2')
  assert.equal(pictureLayerName('p1', [{ name: 'Singer' }]), 'Panel 1 - Singer')
  assert.equal(pictureLayerName('logo', [], ['title', 'logo']), 'Layer 2')
  assert.equal(pictureLayerName('logo', []), 'Layer 1')
  for (const id of ['p1', 'p2', 'logo', 'title']) assert.ok(!pictureLayerName(id, [], ['title', 'logo']).includes(id), id)
  assert.equal(pictureRowName({ modulator: 'm', layer: 'p1', prop: 'scale', depth: 0.2 }, []), 'Main · Size')
  assert.equal(pictureRowName({ modulator: 'm', layer: 'output', prop: 'opacity', depth: 0.2 }, []), 'Picture · Opacity')
})
