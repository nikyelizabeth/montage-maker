// MIX-v3-monitor-cues: the Mix page's always-on monitoring bar. Hidden without monitoring; speakers A/B, Dim/Mono/Mute, cue
// select + level, talkback drive the existing monitor section (patches/talkback calls); device readout from the audio:state
// broadcast only; talkback disabled with a reason when no mic; held command registered without a shortcut, not exposed.
import { test, after, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { createElement as h, act } from 'react'

const dom = new JSDOM('<!doctype html><html lang="en"><head><title>t</title></head><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true })
const g = globalThis as Record<string, unknown>
for (const k of ['window', 'document', 'HTMLElement', 'HTMLInputElement', 'Node', 'KeyboardEvent', 'MouseEvent', 'PointerEvent', 'Event', 'CustomEvent', 'getComputedStyle', 'MutationObserver', 'localStorage']) {
  Object.defineProperty(g, k, { value: (dom.window as unknown as Record<string, unknown>)[k], configurable: true, writable: true })
}
Object.defineProperty(g, 'navigator', { value: dom.window.navigator, configurable: true })
g.IS_REACT_ACT_ENVIRONMENT = true

type State = Record<string, unknown> & { section: Record<string, unknown>; talkback: Record<string, unknown>; talkbackOn: boolean; cues: Record<string, unknown>[] }
const cue = (outL: number): Record<string, unknown> => ({ outL, outR: outL < 0 ? -1 : outL + 1, levelDb: 0, mute: false, limiter: false, ceilingDb: -6, sends: [] })
const fresh = (): State => ({
  section: { speakers: 'main', trimDb: { main: 0, alt: 0 }, dim: false, dimDb: -20, monoCheck: false, mute: false, source: 'main', referenceDb: null },
  soloActive: false, soloMode: 'in-place', soloExclusive: false, feedbackAutoMute: true,
  cues: [cue(2), cue(-1), cue(-1), cue(-1)],
  talkback: { input: -1, levelDb: 0, latch: true, autoDim: true, dimDb: -20, cues: [0] }, talkbackOn: false
})
let state = fresh()
let available = true
const patches: Record<string, unknown>[] = []
const talks: string[] = []
let stateCb: ((s: unknown) => void) | null = null
const merge = (patch: Record<string, unknown>): void => {
  const s = patch['section'] as Record<string, unknown> | undefined
  if (s) state.section = { ...state.section, ...s }
  const c = patch['cue'] as { index: number } & Record<string, unknown> | undefined
  if (c) { const { index, ...rest } = c; state.cues[index] = { ...state.cues[index], ...rest } }
}
;(dom.window as unknown as Record<string, unknown>).api = {
  audio: {
    onState: (cb: (s: unknown) => void) => { stateCb = cb; return () => {} },
    rec: { available: async () => ({ available }), onStatus: () => () => {} },
    // Like IPC, every reply is a fresh object.
    monitor: {
      get: async () => ({ ok: true, state: structuredClone(state) }),
      set: async (p: Record<string, unknown>) => { patches.push(p); merge(p); return { ok: true, state: structuredClone(state) } },
      talkback: async (a: string) => { talks.push(a); state.talkbackOn = a === 'press' ? !state.talkbackOn : false; return { ok: true, state: structuredClone(state) } },
      status: async () => ({ ok: true, status: null }),
      clearFeedback: async () => ({ ok: true, state: structuredClone(state) })
    }
  }
}

const { createRoot } = await import('react-dom/client')
const { MonitorBar } = await import('../src/renderer/src/components/music/MonitorBar')
const { monitorDeviceText, outPairLabel, talkbackTitle, cueTitle } = await import('../src/renderer/src/components/music/monitorBarModel')
const { getBinding } = await import('../src/renderer/src/store/commands')
const { COMMANDS } = await import('../src/shared/commands')
const { hiddenReasonFor } = await import('../src/shared/automation/commandMeta')
const doc = dom.window.document
const host = doc.createElement('div')
doc.body.appendChild(host)
const root = createRoot(host)
after(() => { act(() => root.unmount()); dom.window.close() })
const flush = async (): Promise<void> => { for (let i = 0; i < 4; i++) await act(async () => { await new Promise((r) => setTimeout(r, 0)) }) }
const q = (id: string): HTMLElement | null => doc.querySelector<HTMLElement>(`[data-testid="${id}"]`)
const click = async (id: string): Promise<void> => { await act(async () => { q(id)!.click() }); await flush() }
const render = async (): Promise<void> => {
  await act(async () => { root.render(h('div', { className: 'mixer' }, h(MonitorBar))) })
  await flush()
}
beforeEach(async () => {
  await act(async () => { root.render(h('div')) })
  state = fresh(); available = true; patches.length = 0; talks.length = 0
})

test('model: device text (closed / lost / open, ASIO name, WASAPI id never shown), pair, talkback + cue titles', () => {
  assert.deepEqual(monitorDeviceText(null), { text: 'No device open', state: 'closed' })
  assert.equal(monitorDeviceText({ state: 'disconnected' } as never).state, 'lost')
  assert.equal(monitorDeviceText({ state: 'open', backend: 'asio', outputId: 'Focusrite USB ASIO', sampleRate: 48000, outputChannelStart: 2 } as never).text, 'Focusrite USB ASIO · 3–4 · 48 kHz')
  const w = monitorDeviceText({ state: 'open', backend: 'wasapi-shared', outputId: '{0.0.0.00000000}.{abc}', sampleRate: 44100 } as never).text
  assert.equal(w, 'WASAPI (shared) · 1–2 · 44.1 kHz')
  assert.equal(outPairLabel(undefined), '1–2')
  assert.match(talkbackTitle({ input: -1, latch: true, cues: [] }, false), /Choose a talkback mic/)
  assert.match(talkbackTitle({ input: 2, latch: true, cues: [1, 0] }, false), /Input 3 to cue 1, 2/)
  assert.match(cueTitle(1, -1, -1, true), /Cue 2 .*not sent anywhere yet, muted/)
})

test('hidden while monitoring is not available (musicStudio off)', async () => {
  available = false
  await render()
  assert.equal(q('mixer-monitor-bar'), null)
})

test('speakers, dim, mono, mute patch the existing monitor section', async () => {
  await render()
  assert.ok(q('mixer-monitor-bar'))
  await click('mixer-monbar-spk-b')
  assert.deepEqual(patches.at(-1), { section: { speakers: 'alt' } })
  await click('mixer-monbar-dim')
  assert.deepEqual(patches.at(-1), { section: { dim: true } })
  assert.equal(q('mixer-monbar-dim')!.getAttribute('aria-pressed'), 'true')
  await click('mixer-monbar-mono')
  assert.deepEqual(patches.at(-1), { section: { monoCheck: true } })
  await click('mixer-monbar-mute')
  assert.deepEqual(patches.at(-1), { section: { mute: true } })
})

test('Cue 1–4: four pills, select one, level slider edits the selected cue', async () => {
  await render()
  for (let i = 1; i <= 4; i++) assert.ok(q(`mixer-monbar-cue-${i}`), `cue ${i}`)
  assert.equal(q('mixer-monbar-cue-1')!.getAttribute('aria-pressed'), 'true')
  assert.match(q('mixer-monbar-cue-1')!.title, /Out 3\/4/)
  await click('mixer-monbar-cue-3')
  assert.equal(q('mixer-monbar-cue-3')!.getAttribute('aria-pressed'), 'true')
  const range = doc.querySelector<HTMLInputElement>('.mx-monbar-level input[type="range"]')!
  assert.ok(range)
  await act(async () => {
    const set = Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, 'value')!.set!
    set.call(range, '-12')
    range.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
    range.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
  })
  await flush()
  assert.deepEqual(patches.at(-1), { cue: { index: 2, levelDb: -12 } })
})

test('talkback: disabled with a reason without a mic; with a mic it toggles and reads "Talkback · ON"', async () => {
  await render()
  assert.equal((q('mixer-monbar-talkback') as HTMLButtonElement).disabled, true)
  assert.match(q('mixer-monbar-talkback-tip')!.title, /Choose a talkback mic first/)
  state.talkback = { ...state.talkback, input: 0 }
  await act(async () => { root.render(h('div')) })
  await render()
  assert.equal((q('mixer-monbar-talkback') as HTMLButtonElement).disabled, false)
  await click('mixer-monbar-talkback')
  assert.deepEqual(talks, ['press'])
  assert.equal(q('mixer-monbar-talkback')!.textContent, 'Talkback · ON')
  assert.equal(q('mixer-monbar-talkback')!.getAttribute('aria-pressed'), 'true')
})

test('device readout follows the audio:state broadcast only', async () => {
  await render()
  assert.equal(q('mixer-monbar-device')!.textContent, 'No device open')
  await act(async () => { stateCb?.({ state: 'open', backend: 'asio', outputId: 'Scarlett Solo ASIO', sampleRate: 48000, bufferFrames: 256, xruns: 0, outputLatencyMs: null, inputLatencyMs: null, tone: false }) })
  assert.equal(q('mixer-monbar-device')!.textContent, 'Scarlett Solo ASIO · 1–2 · 48 kHz')
  await act(async () => { stateCb?.({ state: 'disconnected' }) })
  assert.equal(q('mixer-monbar-device')!.dataset.state, 'lost')
})

test('held command music.monitorSpeakers: registered while shown, no shortcut, switches A/B', async () => {
  const def = COMMANDS.find((c) => c.id === 'music.monitorSpeakers')
  assert.ok(def)
  assert.equal(def!.shortcut ?? null, null)
  assert.match(hiddenReasonFor(def!) ?? '', /until reviewed/)
  const { readFileSync } = await import('node:fs')
  assert.equal(readFileSync('docs/automation/exposed-commands.json', 'utf8').includes('"music.monitorSpeakers"'), false)
  await render()
  const b = getBinding('music.monitorSpeakers')
  assert.ok(b)
  await act(async () => { b!.run() })
  await flush()
  assert.deepEqual(patches.at(-1), { section: { speakers: 'alt' } })
})
