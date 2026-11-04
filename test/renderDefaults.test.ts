import test from 'node:test'
import assert from 'node:assert/strict'
import { renderDefaults } from '../src/shared/montage/renderDefaults'
import { DEFAULT_RENDER_SETTINGS, type RenderSettings } from '../src/shared/types'

const withBg = (options: unknown[], extra: Record<string, unknown> = {}): RenderSettings =>
  ({ ...DEFAULT_RENDER_SETTINGS, effects: { ...extra, background: { mode: 'override', value: { pick: 'single', options } } } }) as unknown as RenderSettings

test('a media background does not become a default for the next project', () => {
  const r = renderDefaults(withBg([{ kind: 'media', sourceId: 'abc' }]))
  assert.equal(r.effects?.background, undefined)
  assert.equal(r.resolution, DEFAULT_RENDER_SETTINGS.resolution)
})

test('other effects stay when the media background is dropped', () => {
  const r = renderDefaults(withBg([{ kind: 'media', sourceId: 'abc' }], { filter: { mode: 'off' } }))
  assert.equal(r.effects?.background, undefined)
  assert.deepEqual(r.effects?.filter, { mode: 'off' })
})

test('a colour background and plain settings are kept as they are', () => {
  const colour = withBg([{ kind: 'color', color: '#112233' }])
  assert.equal(renderDefaults(colour), colour)
  assert.equal(renderDefaults(DEFAULT_RENDER_SETTINGS), DEFAULT_RENDER_SETTINGS)
})
