// FIX-AU-mix-tools-review: Mix assistant empty state is honest (no "analyse the clips first", no Apply/Undo without
// analysis); with held analysis it lists steps "Level · Audio 1: 0.0 → −4.0 dB"; Apply shows its confirmation (Ctrl+Z) and
// Undo above the step list; the __mmMixTools harness global installs only with test hooks on.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { createElement as h, act, useSyncExternalStore } from 'react'

const dom = new JSDOM('<!doctype html><html lang="en"><head><title>t</title></head><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true })
const g = globalThis as Record<string, unknown>
for (const k of ['window', 'document', 'HTMLElement', 'Node', 'KeyboardEvent', 'MouseEvent', 'PointerEvent', 'FocusEvent', 'Event', 'CustomEvent', 'getComputedStyle', 'MutationObserver']) {
  Object.defineProperty(g, k, { value: (dom.window as unknown as Record<string, unknown>)[k], configurable: true, writable: true })
}
Object.defineProperty(g, 'navigator', { value: dom.window.navigator, configurable: true })
g.IS_REACT_ACT_ENVIRONMENT = true
g.requestAnimationFrame = (f: () => void) => setTimeout(f, 0)
g.cancelAnimationFrame = (id: ReturnType<typeof setTimeout>) => clearTimeout(id)
const RO = class { observe(): void {} disconnect(): void {} }
Object.defineProperty(g, 'ResizeObserver', { value: RO, configurable: true, writable: true })

const { createRoot } = await import('react-dom/client')
const store = await import('../src/renderer/src/store/project')
const { MixAssistant, mixStepLabel } = await import('../src/renderer/src/components/music/MixAssistant')
const { putDecodedMixAnalysis, clearDecodedMixAnalysis, installMixToolsTestGlobal } = await import('../src/renderer/src/components/music/MixAssistantData')
const { emptyMusicSection } = await import('../src/shared/music/model')
const { DEFAULT_RENDER_SETTINGS } = await import('../src/shared/types')
type Section = import('../src/shared/music/model').MusicSection

const clip = { id: 'c1', media: { kind: 'music', id: 'm1' }, sourceStart: 0, length: 4096, start: 0, anchor: 'absolute', gainDb: 0, fadeIn: 0, fadeOut: 0 }
const section: Section = { ...emptyMusicSection(), tracks: [{ id: 't1', type: 'audio', name: 'Audio 1', gainDb: 0, pan: 0, mute: false, solo: false, clips: [clip] } as never] }
const music = (): Section => (store.getState().project as unknown as { music: Section }).music

const doc = dom.window.document
const host = doc.createElement('div')
doc.body.appendChild(host)
const root = createRoot(host)
after(() => { act(() => root.unmount()); dom.window.close() })
const q = (sel: string): HTMLElement | null => doc.querySelector(sel)
const testIds = (): string[] => [...doc.querySelectorAll('[data-testid^="mix-assistant"]')].map((e) => e.getAttribute('data-testid')!)

function Host(): React.JSX.Element {
  useSyncExternalStore(store.subscribe, store.getState)
  return h(MixAssistant, { section: music() })
}

test('no analysis: one honest line, no instruction to analyse, no Apply / Undo buttons', () => {
  act(() => store.load({ ...store.emptyProject({ ...DEFAULT_RENDER_SETTINGS, layout: 1 }), music: section } as never, null))
  act(() => clearDecodedMixAnalysis())
  act(() => root.render(h(Host)))
  const text = q('[data-testid="mix-assistant"]')!.textContent ?? ''
  assert.doesNotMatch(text, /analyse the clips first/i)
  assert.match(q('[data-testid="mix-assistant-none"]')!.textContent!, /Suggestions need track level analysis, which this build cannot run yet\./)
  assert.equal(q('[data-testid="mix-assistant-apply"]'), null)
  assert.equal(q('[data-testid="mix-assistant-undo"]'), null)
})

test('held analysis: steps with "kind · track: from → to dB", enabled Apply; Apply shows Ctrl+Z status and Undo above the list', () => {
  act(() => putDecodedMixAnalysis('m1', { sampleRate: 48000, hopSize: 1024, rms: [-12, -2, -8, -14] }))
  const steps = [...doc.querySelectorAll('[data-testid^="mix-assistant-step-"] label')].map((e) => e.textContent!.trim())
  assert.ok(steps.includes('Level · Audio 1: 0.0 → −4.0 dB'), `steps: ${JSON.stringify(steps)}`)
  const apply = q('[data-testid="mix-assistant-apply"]') as HTMLButtonElement
  assert.ok(apply && !apply.disabled, 'Apply enabled')

  act(() => apply.click())
  const status = q('[data-testid="mix-assistant-status"]')!.textContent!
  assert.match(status, /as one step/)
  assert.match(status, /Ctrl\+Z/)
  assert.doesNotMatch(status, /Ctrl Z/)
  assert.ok(q('[data-testid="mix-assistant-undo"]'), 'Undo shown after Apply')
  const order = testIds()
  const listAt = Math.max(order.indexOf('mix-assistant-steps'), order.indexOf('mix-assistant-ok'))
  assert.ok(listAt > 0, `list or within-target line present: ${order.join(',')}`)
  assert.ok(order.indexOf('mix-assistant-status') < listAt, 'status above the list')
  assert.ok(order.indexOf('mix-assistant-undo') < listAt, 'Undo above the list')

  act(() => (q('[data-testid="mix-assistant-undo"]') as HTMLButtonElement).click())
  assert.equal(q('[data-testid="mix-assistant-status"]')!.textContent, 'Mix suggestions undone.')
  assert.equal(q('[data-testid="mix-assistant-undo"]'), null, 'nothing left to undo')
  act(() => clearDecodedMixAnalysis())
})

test('music.mixAssistant scrolls the box heading to the top (block: start)', async () => {
  const { runCommand } = await import('../src/renderer/src/store/commands')
  const calls: { cls: string; opts: unknown }[] = []
  const proto = dom.window.HTMLElement.prototype as unknown as { scrollIntoView: (o?: unknown) => void }
  const was = proto.scrollIntoView
  proto.scrollIntoView = function (this: HTMLElement, o?: unknown) { calls.push({ cls: this.className, opts: o }) }
  try {
    await act(async () => { await runCommand('music.mixAssistant') })
  } finally {
    proto.scrollIntoView = was
  }
  assert.ok(calls.some((c) => c.cls.includes('monitor-box-head') && (c.opts as { block?: string })?.block === 'start'), JSON.stringify(calls))
})

test('step label formats master and positive levels with sign', () => {
  assert.equal(mixStepLabel('master', 'Master', -1.5, 2), 'Master · Master: −1.5 → +2.0 dB')
})

test('__mmMixTools installs only when main reports test hooks on', () => {
  for (const off of [false, undefined]) {
    const t: Record<string, unknown> = {}
    assert.equal(installMixToolsTestGlobal(off, t), false)
    assert.equal('__mmMixTools' in t, false)
  }
  const on: Record<string, unknown> = {}
  assert.equal(installMixToolsTestGlobal(true, on), true)
  const hook = on['__mmMixTools'] as { put: unknown; clear: unknown; mediaIds: () => string[] }
  assert.equal(typeof hook.put, 'function')
  assert.deepEqual(hook.mediaIds(), ['m1'], 'mounted assistant reports its media ids')
})
