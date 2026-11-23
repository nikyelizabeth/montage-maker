// MIX-v3-suite-gaps: Suite 528 (reset every strip's clip indicator + peak hold, view only) and Suite 537 (group/return strips
// count the tracks routed straight into them), plus the held command.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'
import { createElement as h, act } from 'react'

const dom = new JSDOM('<!doctype html><html lang="en"><head><title>t</title></head><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true })
const g = globalThis as Record<string, unknown>
for (const k of ['window', 'document', 'HTMLElement', 'Node', 'Event', 'MouseEvent', 'KeyboardEvent', 'getComputedStyle', 'localStorage', 'requestAnimationFrame']) {
  Object.defineProperty(g, k, { value: (dom.window as unknown as Record<string, unknown>)[k], configurable: true, writable: true })
}
Object.defineProperty(g, 'navigator', { value: dom.window.navigator, configurable: true })
g.IS_REACT_ACT_ENVIRONMENT = true

const meters = await import('../src/renderer/src/store/trackMeters')
const { directFeederCount } = await import('../src/renderer/src/components/music/routingGraphModel')
const { feederText } = await import('../src/renderer/src/components/music/Mixer')
const customize = await import('../src/renderer/src/components/music/mixerCustomize')
const { starterMusicSection } = await import('../src/shared/music/starter')
const { COMMANDS } = await import('../src/shared/commands')
const { hiddenReasonFor } = await import('../src/shared/automation/commandMeta')
const { createRoot } = await import('react-dom/client')

const host = document.createElement('div')
document.body.appendChild(host)
const root = createRoot(host)
after(async () => { await act(async () => root.unmount()) })

test('Suite 537: direct feeder count for groups and returns only; output + send to the same bus counts once', () => {
  const tracks = [
    { id: 'a', type: 'audio', name: 'Gtr', output: { to: 'g' }, sends: [{ to: 'r' }] },
    { id: 'b', type: 'audio', name: 'Bass', output: { to: 'g' }, sends: [{ to: 'g' }] },
    { id: 'c', type: 'midi', name: 'Keys', output: { to: 'master' } },
    { id: 'g', type: 'bus', name: 'Band', output: { to: 'r' } },
    { id: 'r', type: 'aux', name: 'Verb', output: { to: 'master' } },
    { id: 'e', type: 'bus', name: 'Empty' },
  ]
  assert.equal(directFeederCount(tracks, 'g'), 2)
  assert.equal(directFeederCount(tracks, 'r'), 2, 'a send + the Band group output; nested feeders are not counted')
  assert.equal(directFeederCount(tracks, 'e'), 0)
  assert.equal(directFeederCount(tracks, 'a'), null)
  assert.equal(directFeederCount(tracks, 'missing'), null)
  assert.equal(feederText(0), 'no tracks feed it')
  assert.equal(feederText(1), '1 track feeds it')
  assert.equal(feederText(3), '3 tracks feed it')
})

test('Suite 528: reset all clears every clip latch, count, max peak and peak hold; levels keep coming', () => {
  meters.ingestTrackMetersForTest({ tracks: [{ id: 't1', peakL: 1.2, peakR: 0.5, rmsL: 0.3, rmsR: 0.3 }, { id: 't2', peakL: 0.5, peakR: 0.5, rmsL: 0.1, rmsR: 0.1 }] })
  assert.equal(meters.resetAllStripClips(), 1)
  meters.ingestTrackMetersForTest({ tracks: [{ id: 't1', peakL: 0.5, peakR: 0.5, rmsL: 0.1, rmsR: 0.1 }] })
  assert.equal(meters.resetAllStripClips(), 0, 'nothing clipped since the reset')
})

test('More ▾ Reset clip indicators runs the reset and says what it cleared', async () => {
  meters.ingestTrackMetersForTest({ tracks: [{ id: 'x', peakL: 1.5, peakR: 1.5, rmsL: 0.3, rmsR: 0.3 }, { id: 'y', peakL: 1.1, peakR: 0.2, rmsL: 0.1, rmsR: 0.1 }] })
  await act(async () => root.render(h(customize.MixerMoreMenu, { section: starterMusicSection() })))
  const btn = host.querySelector('[data-testid="mixer-reset-clips"]') as HTMLButtonElement
  assert.ok(btn)
  assert.equal(btn.disabled, false)
  await act(async () => btn.click())
  assert.match(host.querySelector('[data-testid="mixer-clip-note"]')?.textContent ?? '', /^Cleared clipping on 2 strips; peak holds reset$/)
  await act(async () => btn.click())
  assert.equal(host.querySelector('[data-testid="mixer-clip-note"]')?.textContent, 'Clip indicators and peak holds reset')
  await act(async () => root.render(h('div')))
  customize.resetMixerClipboard()
})

test('held command: Tools, no shortcut, not exposed to automation', () => {
  const def = COMMANDS.find((c) => c.id === 'music.mixerResetClips')
  assert.ok(def)
  assert.equal(def!.category, 'Tools')
  assert.equal(def!.shortcut ?? null, null)
  assert.match(hiddenReasonFor(def!) ?? '', /until reviewed/)
  assert.equal(readFileSync('docs/automation/exposed-commands.json', 'utf8').includes('"music.mixerResetClips"'), false)
})
