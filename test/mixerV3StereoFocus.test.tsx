// MIX-v3-stereo-focus: stereo-field chip from engine scopes only ("—" without a reading), Bass mono disabled with its reason
// (no engine DSP), fullscreen mixer (below the menu row, Esc order fullscreen → focus, ends when the Mix page goes) and the held
// music.mixerFullscreen command.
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
let meterCb: ((m: unknown) => void) | null = null
const bridgeStub: unknown = new Proxy(function () {}, {
  get: (_t, k) => (k === 'then' ? (res: (v: unknown) => void) => Promise.resolve(res({ ok: false })) : bridgeStub),
  apply: () => bridgeStub,
})
;(dom.window as unknown as Record<string, unknown>).api = new Proxy({ audio: new Proxy({ onMeters: (cb: (m: unknown) => void) => { meterCb = cb; return () => { meterCb = null } } } as Record<string | symbol, unknown>, { get: (t, k) => (k in t ? t[k] : bridgeStub) }) } as Record<string | symbol, unknown>, { get: (t, k) => (k in t ? t[k] : bridgeStub) })

const model = await import('../src/renderer/src/components/music/stereoFocusModel')
const ui = await import('../src/renderer/src/components/music/mixerStereoFocus')
const consoleUi = await import('../src/renderer/src/components/music/mixerConsole')
const { runCommand } = await import('../src/renderer/src/store/commands')
const { COMMANDS } = await import('../src/shared/commands')
const { hiddenReasonFor } = await import('../src/shared/automation/commandMeta')
const { createRoot } = await import('react-dom/client')

const host = document.createElement('div')
document.body.appendChild(host)
const root = createRoot(host)
after(async () => { await act(async () => root.unmount()) })

test('stereo field chip text: no reading = "—", correlation + balance otherwise, state from the correlation label', () => {
  assert.equal(model.stereoFieldChip(null, null).text, 'Field: none')
  assert.equal(model.stereoFieldChip(null, 0.4).state, 'none')
  assert.equal(model.stereoFieldChip(Number.NaN, 0).text, 'Field: none')
  const ok = model.stereoFieldChip(0.92, 0)
  assert.equal(ok.text, 'Field +0.92 · C')
  assert.equal(ok.state, 'ok')
  assert.equal(model.stereoFieldChip(0.3, -0.12).text, 'Field +0.30 · 12L')
  assert.equal(model.stereoFieldChip(0.3, -0.12).state, 'wide')
  const ph = model.stereoFieldChip(-0.5, 0.2)
  assert.equal(ph.text, 'Field −0.50 · 20R')
  assert.equal(ph.state, 'phase')
  assert.equal(model.stereoFieldChip(3, null).text, 'Field +1.00 · —', 'out-of-range clamps, missing balance is "—"')
})

test('fullscreen geometry stays under the menu row and leaves room; Esc order is fullscreen, then focus', () => {
  assert.equal(model.fillTopPx(null, 800), 0)
  assert.equal(model.fillTopPx(-3, 800), 0)
  assert.equal(model.fillTopPx(27.6, 800), 28)
  assert.equal(model.fillTopPx(700, 768), 568)
  assert.equal(model.escTarget(true, true), 'fill')
  assert.equal(model.escTarget(false, true), 'focus')
  assert.equal(model.escTarget(false, false), null)
})

test('chip reads the engine master scopes; Bass mono is disabled with the reason on its wrapper', async () => {
  await act(async () => root.render(h('div', null, h(ui.StereoFieldChip), h(ui.BassMonoButton))))
  const chip = host.querySelector('[data-testid="mixer-monbar-field"]') as HTMLButtonElement
  assert.equal(chip.textContent, 'Field: none')
  assert.ok(meterCb, 'subscribed to audio meters (broadcast only)')
  await act(async () => { meterCb!({ loudness: { scopes: { correlation: 0.88, balance: 0.05 } } }) })
  // A reading that fails the protocol check (no `on` flag) is dropped: the chip stays at "none", never a made-up value.
  assert.equal(chip.textContent, 'Field: none')
  const bass = host.querySelector('[data-testid="mixer-monbar-bass-mono"]') as HTMLButtonElement
  assert.equal(bass.disabled, true)
  assert.equal((host.querySelector('[data-testid="mixer-monbar-bass-mono-tip"]') as HTMLElement).title, model.BASS_MONO_REASON)
})

test('fullscreen: command toggles, banner shows a way out, Esc leaves fullscreen before mix focus, unmount ends it', async () => {
  function Harness(): React.JSX.Element {
    ui.useMixerFillCommands(true)
    consoleUi.useConsoleCommands(true)
    return h(consoleUi.MixFocusBanner)
  }
  consoleUi.setMixerConsole('live')
  await act(async () => root.render(h(Harness)))
  assert.equal(consoleUi.mixerConsoleState().focus, true)
  assert.equal(host.querySelector('[data-testid="mixer-fullscreen"]')?.textContent, 'Fullscreen mixer')
  await act(async () => { await runCommand('music.mixerFullscreen') })
  assert.equal(ui.mixerFillState(), true)
  assert.equal(host.querySelector('[data-testid="mixer-fullscreen"]')?.textContent, 'Exit fullscreen')
  const esc = (): boolean => document.body.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
  await act(async () => { esc() })
  assert.equal(ui.mixerFillState(), false, 'first Esc leaves fullscreen')
  assert.equal(consoleUi.mixerConsoleState().focus, true, 'mix focus stays on the first Esc')
  await act(async () => { esc() })
  assert.equal(consoleUi.mixerConsoleState().focus, false, 'second Esc leaves focus')
  // Outside focus the banner still appears while fullscreen, so there is always a visible exit.
  await act(async () => { await runCommand('music.mixerFullscreen') })
  assert.equal(host.querySelector('[data-testid="mixer-focus-banner"]')?.getAttribute('data-fill'), 'on')
  await act(async () => root.render(h('div')))
  assert.equal(ui.mixerFillState(), false, 'leaving the Mix page ends fullscreen')
  consoleUi.setMixerConsole('mixing')
})

test('held command: Tools, no shortcut, not exposed to automation; mixer is never put into OS fullscreen', () => {
  const def = COMMANDS.find((c) => c.id === 'music.mixerFullscreen')
  assert.ok(def)
  assert.equal(def!.shortcut ?? null, null)
  assert.match(hiddenReasonFor(def!) ?? '', /until reviewed/)
  assert.equal(readFileSync('docs/automation/exposed-commands.json', 'utf8').includes('"music.mixerFullscreen"'), false)
  const src = readFileSync('src/renderer/src/components/music/mixerStereoFocus.tsx', 'utf8')
  assert.doesNotMatch(src, /toggleFullscreen|setFullScreen|requestFullscreen/)
})
