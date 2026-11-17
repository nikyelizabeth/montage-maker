// FIX-DAW-E4a-review (UIREVIEW-DAW-E4a M1 / M2 / L1 / L4 / L5): the Plugins dialog rendered in jsdom.
// M1: Relink / Load preset open INSIDE the row of the slot that asked, name the slot when the plugin is there twice, take
// focus (first Relink button / the preset list), and Cancel hands focus back to that slot's "⋯" button.
// M2: an unreadable (damaged / newer) slot row is a warn Notice with a heading, no actions.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { createElement as h, act } from 'react'

const dom = new JSDOM('<!doctype html><html lang="en"><head><title>t</title></head><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true })
const g = globalThis as Record<string, unknown>
for (const k of ['window', 'document', 'HTMLElement', 'Node', 'KeyboardEvent', 'MouseEvent', 'Event', 'CustomEvent', 'getComputedStyle', 'MutationObserver']) {
  Object.defineProperty(g, k, { value: (dom.window as unknown as Record<string, unknown>)[k], configurable: true, writable: true })
}
Object.defineProperty(g, 'navigator', { value: dom.window.navigator, configurable: true })
g.IS_REACT_ACT_ENVIRONMENT = true
const RO = class { observe(): void {} disconnect(): void {} }
;(dom.window as unknown as Record<string, unknown>).ResizeObserver = RO
Object.defineProperty(g, 'ResizeObserver', { value: RO, configurable: true, writable: true })

const STUB_UID = 'ABCDEF0123456789ABCDEF0123456789'
;(dom.window as unknown as Record<string, unknown>).api = {
  ops: {},
  library: { op: async () => ({}), onChanged: () => () => {} },
  plugins: {
    list: async () => ({ ok: true, rows: [{ key: `C:\\stub.vst3:${STUB_UID}`, name: 'Mirage Stub Gain', vendor: 'Montage Mirage Test', version: '1.0.0', category: 'effect', status: 'ok' }] }),
    listPresets: async () => ({ ok: true, presets: [{ id: 'p1', name: 'Loud', pluginVersion: '1.0.0' }] }),
    onSlot: () => () => {},
    onChanged: () => () => {},
  },
}

const { makeBlob, newSlot, withState } = await import('../src/shared/plugins/pluginState')
const { createRoot } = await import('react-dom/client')
const { PluginSlotsDialog } = await import('../src/renderer/src/components/music/PluginSlotsDialog')
const { requestSlotAction } = await import('../src/renderer/src/store/plugins')
const doc = dom.window.document
const host = doc.createElement('div')
doc.body.appendChild(host)
const root = createRoot(host)
after(() => {
  act(() => root.unmount())
  dom.window.close()
})

const STUB = { uid: STUB_UID, name: 'Mirage Stub Gain', vendor: 'Montage Mirage Test', version: '1.0.0', format: 'VST3' as const, category: 'effect' as const, layouts: [] }
const blob = makeBlob(new TextEncoder().encode('gain=0.25'), '1.0.0')
// a: running; [1] damaged; c: running (same plugin, no settings); d: missing (other uid, same name + vendor); [4] newer
const raw = [
  withState(newSlot('a', STUB), blob),
  { v: 1, id: 'bad', plugin: 'nope' },
  newSlot('c', STUB),
  withState(newSlot('d', { ...STUB, uid: 'DEADBEEFDEADBEEFDEADBEEFDEADBEEF' }), blob),
  { v: 99, id: 'future' },
]
const flush = async (): Promise<void> => { for (let i = 0; i < 5; i++) await act(async () => { await new Promise((r) => setTimeout(r, 0)) }) }
const row = (id: string): HTMLElement => {
  const el = doc.querySelector(`[data-testid="plugin-slot"][data-slot-id="${id}"]`) as HTMLElement | null
  assert.ok(el, `slot row ${id}`)
  return el
}

await act(async () => { root.render(h(PluginSlotsDialog, { chain: 't1', name: 'Audio 1', raw, onClose: () => {} })) })
await flush()

test('M2: damaged and newer slot rows are warn notices with a heading and no actions', () => {
  const bad = [...doc.querySelectorAll('[data-testid="plugin-slot"].is-problem')] as HTMLElement[]
  assert.deepEqual(bad.map((b) => b.dataset['status']), ['corrupt', 'newer'])
  for (const b of bad) {
    assert.ok(b.querySelector('.ui-notice.ui-tone-warn .ui-notice-icon'), 'shared warn Notice with its icon')
    assert.equal(b.querySelectorAll('button').length, 0, 'not editable: no Remove, no actions')
  }
  assert.equal(bad[0]!.querySelector('.mu-plugslot-problem-head')?.textContent, 'Damaged plugin slot')
  assert.equal(bad[1]!.querySelector('.mu-plugslot-problem-head')?.textContent, 'Plugin slot from a newer version')
  assert.match(bad[0]!.textContent ?? '', /could not be read/)
})

test('L1 / L5 / POLISH N1: notice button on its own line; a not-processing effect uses the idle class (no opacity on the label)', () => {
  const relinkBtn = row('d').querySelector('[data-testid="plugin-slot-relink"]')
  assert.ok(relinkBtn?.parentElement?.classList.contains('mu-plugslot-notice-act'), 'button in its own block')
  const idle = row('d').querySelector('[data-testid="plugin-slot-mix"]') as HTMLElement
  assert.equal(idle.dataset['processing'], 'no')
  assert.ok(idle.classList.contains('mu-plugslot-mix-idle'), 'muted-label idle cue')
  assert.equal(idle.getAttribute('style'), null, 'no whole-control opacity')
  assert.equal((row('a').querySelector('[data-testid="plugin-slot-mix"]') as HTMLElement).dataset['processing'], 'yes')
})

test('M1 / POLISH N2: Load preset opens in-row with a non-collapsible title; Cancel returns to its ⋯ button', async () => {
  await act(async () => { requestSlotAction('loadPreset', 't1', 'c') })
  await flush()
  const panel = doc.querySelector('[data-testid="plugin-panel-loadPreset"]') as HTMLElement | null
  assert.ok(panel, 'panel open')
  assert.equal(panel.closest('[data-testid="plugin-slot"]'), row('c'), 'inside the row of slot c')
  assert.match(panel.textContent ?? '', /Load preset into Mirage Stub Gain \(slot 3\)/)
  assert.equal(panel.querySelector('.ui-section-toggle'), null, 'title is not a collapsible Section button')
  assert.ok(panel.querySelector('h3.mu-plugpanel-title'), 'plain heading')
  assert.equal(doc.activeElement, panel.querySelector('[data-testid="plugin-preset-pick"]'), 'focus on the preset list')
  // L4: one action row, primary first then Cancel
  const actions = [...panel.querySelectorAll('.mu-plugpanel-actions button')].map((b) => b.textContent)
  assert.deepEqual(actions, ['Load preset', 'Cancel'])
  await act(async () => { (panel.querySelector('[data-testid="plugin-panel-cancel"]') as HTMLButtonElement).click() })
  assert.equal(doc.querySelector('[data-testid="plugin-panel-loadPreset"]'), null, 'closed')
  assert.equal(doc.activeElement, row('c').querySelector('[data-testid="plugin-slot-menu"] button'), 'focus back on the slot menu')
})

test('M1: Relink opens in the missing slot row and focuses the first Relink button; Save preset uses the same action row', async () => {
  await act(async () => { requestSlotAction('relink', 't1', 'd') })
  await flush()
  const panel = doc.querySelector('[data-testid="plugin-panel-relink"]') as HTMLElement | null
  assert.ok(panel)
  assert.equal(panel.closest('[data-testid="plugin-slot"]'), row('d'))
  assert.match(panel.textContent ?? '', /Relink Mirage Stub Gain \(slot 4\)/)
  assert.equal(doc.activeElement, panel.querySelector('[data-testid="plugin-relink-pick"]'))
  await act(async () => { (panel.querySelector('[data-testid="plugin-panel-cancel"]') as HTMLButtonElement).click() })

  await act(async () => { requestSlotAction('savePreset', 't1', 'a') })
  await flush()
  const save = doc.querySelector('[data-testid="plugin-panel-savePreset"]') as HTMLElement | null
  assert.ok(save)
  assert.equal(save.closest('[data-testid="plugin-slot"]'), row('a'))
  assert.equal(doc.activeElement, save.querySelector('[data-testid="plugin-preset-name"]'))
  assert.deepEqual([...save.querySelectorAll('.mu-plugpanel-actions button')].map((b) => b.textContent), ['Save preset', 'Cancel'])
})
