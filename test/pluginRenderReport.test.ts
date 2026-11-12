// DAW-E3a2 cp4: render failure text and export report lines for hosted plugins (design section 14). The native side (lockstep
// host failure -> "plugin failed: ...", bypassedPlugins in the renderOffline reply) is proven by
// test/native/pluginEngineNative.test.ts and test/native/pluginSlotService.test.ts.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bypassedPluginWarnings, pluginRenderError } from '../src/main/audioRender'

const names = (track: string, slot: number): { plugin: string; track: string } | null =>
  track === 't1' && slot === 0 ? { plugin: 'Stub Gain', track: 'Vocals' } : null

test('render error: a plugin host failure names plugin and track; other errors pass unchanged', () => {
  assert.equal(
    pluginRenderError('plugin failed: t1 slot 0 (no answer)', names),
    'Stub Gain on Vocals stopped responding, so the render failed. Nothing was saved. Bypass or remove the plugin and try again.'
  )
  assert.match(pluginRenderError('plugin failed: t1 slot 0 (load-failed)', names), /^Stub Gain on Vocals could not start/)
  assert.match(pluginRenderError('plugin failed: @master slot 2 (timeout)', names), /^The plugin in slot 3 of Master could not start/)
  assert.match(pluginRenderError('plugin failed: t9 slot 1 (no answer)', undefined), /^The plugin in slot 2 of track t9 stopped responding/)
  assert.equal(pluginRenderError('an instrument sample was not ready; the render failed', names), 'an instrument sample was not ready; the render failed')
  assert.equal(pluginRenderError('plugin failed: t1 slot 12 (x)', names), 'plugin failed: t1 slot 12 (x)', 'malformed: unchanged')
})

test('export report: one line per bypassed plugin; bad entries skipped', () => {
  assert.deepEqual(bypassedPluginWarnings([{ track: 't1', slot: 0 }, { track: '@master', slot: 1 }], names), [
    'Stub Gain on Vocals was bypassed, so this render does not include it.',
    'The plugin in slot 2 of Master was bypassed, so this render does not include it.'
  ])
  assert.deepEqual(bypassedPluginWarnings([null, 'x', { track: 1, slot: 0 }, { track: 't1', slot: -1 }, { track: 't1', slot: 1.5 }, { track: 'x'.repeat(200), slot: 0 }], names), [])
  assert.deepEqual(bypassedPluginWarnings(undefined, names), [])
})
