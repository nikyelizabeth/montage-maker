// DAW-E6b cp5: the hosting controls of the Plugins dialog (components/music/PluginBrowser.tsx) in jsdom: "Run plugins"
// shows the profile's mode (Each alone by default) and sends a validated change; a plugin with a crash history is marked
// "Isolated after a crash"; the selected plugin's "Always run alone" switch and Forget send their changes (ids only).
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { createElement as h, act } from 'react'

const dom = new JSDOM('<!doctype html><html lang="en"><head><title>t</title></head><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true })
const g = globalThis as Record<string, unknown>
for (const k of ['window', 'document', 'HTMLElement', 'Node', 'KeyboardEvent', 'MouseEvent', 'PointerEvent', 'Event', 'CustomEvent', 'getComputedStyle', 'MutationObserver']) {
  Object.defineProperty(g, k, { value: (dom.window as unknown as Record<string, unknown>)[k], configurable: true, writable: true })
}
Object.defineProperty(g, 'navigator', { value: dom.window.navigator, configurable: true })
g.IS_REACT_ACT_ENVIRONMENT = true
const RO = class { observe(): void {} disconnect(): void {} }
;(dom.window as unknown as Record<string, unknown>).ResizeObserver = RO
Object.defineProperty(g, 'ResizeObserver', { value: RO, configurable: true, writable: true })

const bridgeStub: unknown = new Proxy(function () {}, {
  get: (_t, k) => (k === 'then' ? (res: (v: unknown) => void) => Promise.resolve(res({ ok: false, available: false })) : bridgeStub),
  apply: () => bridgeStub,
})
let settings: Record<string, unknown> = { version: 1, mode: 'individual', alone: [], history: { CRASHY01: { crashes: 2, hangs: 0, quarantines: 0, last: 5 } } }
const changes: unknown[] = []
const row = (uid: string, name: string) => ({ key: `p:c:\\x.vst3:${uid}`, name, vendor: 'Mirage', version: '1.0', category: 'effect', format: 'VST3', file: 'C:\\VST3\\x.vst3', status: 'ok', reason: null, detail: null, trustedScan: false, canScanTrusted: false, uid })
;(dom.window as unknown as Record<string, unknown>).api = new Proxy({
  plugins: {
    onSlot: () => () => {}, onChanged: () => () => {}, onProgress: () => () => {},
    list: async () => ({ ok: true, rows: [row('GAIN0001', 'Stub Gain'), row('CRASHY01', 'Crashy')], folders: [], scanning: false, cacheState: 'ok', lastScan: null }),
    getHosting: async () => ({ ok: true, settings }),
    setHosting: async (c: Record<string, unknown>) => {
      changes.push(c)
      if (c['kind'] === 'mode') settings = { ...settings, mode: c['mode'] }
      if (c['kind'] === 'alone') settings = { ...settings, alone: c['alone'] ? [c['key']] : [] }
      if (c['kind'] === 'forget') settings = { ...settings, history: {} }
      return { ok: true, settings }
    },
  },
} as Record<string | symbol, unknown>, { get: (t, k) => (k in t ? t[k] : bridgeStub) })

const { createRoot } = await import('react-dom/client')
const { PluginBrowser } = await import('../src/renderer/src/components/music/PluginBrowser')
const doc = dom.window.document
const host = doc.createElement('div')
doc.body.appendChild(host)
const root = createRoot(host)
after(() => {
  act(() => root.unmount())
  dom.window.close()
})
const flush = async (): Promise<void> => { for (let i = 0; i < 5; i++) await act(async () => { await new Promise((r) => setTimeout(r, 0)) }) }
const q = (sel: string) => [...host.querySelectorAll(sel)] as HTMLElement[]
const click = async (el: HTMLElement | undefined): Promise<void> => { assert.ok(el); await act(async () => { el.click() }); await flush() }

test('Plugins dialog: Run plugins mode, crash-history note, Run alone and Forget', async () => {
  act(() => root.render(h(PluginBrowser)))
  await flush()
  const mode = q('[data-testid="plugin-hosting"]')[0]
  assert.ok(mode, 'hosting row shown')
  assert.match(mode.textContent ?? '', /Run plugins/)
  const pressed = (id: string) => q(`[data-testid="plugin-hosting-${id}"]`)[0]?.getAttribute('aria-checked') ?? q(`[data-testid="plugin-hosting-${id}"]`)[0]?.getAttribute('aria-pressed') ?? q(`[data-testid="plugin-hosting-${id}"]`)[0]?.getAttribute('aria-selected')
  assert.equal(pressed('individual'), 'true', 'Each alone is the default')
  await click(q('[data-testid="plugin-hosting-shared"]')[0])
  assert.deepEqual(changes.at(-1), { kind: 'mode', mode: 'shared' })
  assert.equal(pressed('shared'), 'true')
  const notes = q('[data-testid="plugin-alone-note"]')
  assert.equal(notes.length, 1)
  assert.match(notes[0]!.textContent ?? '', /Isolated after a crash/)
  // select Crashy: history line + Forget; "Always run alone" switch (the user's choice, separate from the automatic isolation)
  await click(q('[data-testid="plugin-select"]').find((b) => b.textContent === 'Crashy'))
  assert.match(q('[data-testid="plugin-history"]')[0]?.textContent ?? '', /^Isolated automatically after 2 crashes$/)
  assert.match(q('[data-testid="plugin-selected"]')[0]?.textContent ?? '', /Always run alone/)
  assert.doesNotMatch(q('[data-testid="plugin-selected"]')[0]?.textContent ?? '', /Runs alone after/)
  await click(q('[data-testid="plugin-forget-history"]')[0])
  assert.deepEqual(changes.at(-1), { kind: 'forget', key: 'CRASHY01' })
  assert.equal(q('[data-testid="plugin-history"]').length, 0)
  const sw = q('[data-testid="plugin-run-alone"] input, input[data-testid="plugin-run-alone"], [data-testid="plugin-run-alone"]')[0]
  await click(sw)
  assert.deepEqual(changes.at(-1), { kind: 'alone', key: 'CRASHY01', alone: true })
  assert.match(q('[data-testid="plugin-alone-note"]')[0]?.textContent ?? '', /your choice/)
})
