// MIX-v3-sections-eq-gate: strip section caps collapse for the whole console (remembered), mini EQ + band markers + BYP,
// GATE row (— without a gate or without an engine reading; never invented), held commands registered without shortcuts.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { createElement as h, act } from 'react'

const dom = new JSDOM('<!doctype html><html lang="en"><head><title>t</title></head><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true })
const g = globalThis as Record<string, unknown>
for (const k of ['window', 'document', 'HTMLElement', 'Node', 'KeyboardEvent', 'MouseEvent', 'PointerEvent', 'Event', 'CustomEvent', 'getComputedStyle', 'MutationObserver', 'localStorage']) {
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
;(dom.window as unknown as Record<string, unknown>).api = new Proxy({ ops: {}, library: { op: async () => ({}), onChanged: () => () => {} } } as Record<string | symbol, unknown>,
  { get: (t, k) => (k in t ? t[k] : bridgeStub) })

const { emptyMusicSection } = await import('../src/shared/music/model')
const { newInsert } = await import('../src/shared/audioInserts')
const { createRoot } = await import('react-dom/client')
const { Mixer } = await import('../src/renderer/src/components/music/Mixer')
const { setAllStripSections } = await import('../src/renderer/src/components/music/stripSections')
const { setMixerWide } = await import('../src/renderer/src/store/mixerView')
const { COMMANDS } = await import('../src/shared/commands')
const doc = dom.window.document
const host = doc.createElement('div')
doc.body.appendChild(host)
const root = createRoot(host)
after(() => { act(() => root.unmount()); dom.window.close() })
const flush = async (): Promise<void> => { for (let i = 0; i < 3; i++) await act(async () => { await new Promise((r) => setTimeout(r, 0)) }) }

const eq = newInsert('eq1', 'eq')
eq.params = eq.params.slice()
eq.params[4] = 5 // band 2 +5 dB
const base = { gainDb: 0, pan: 0, mute: false, solo: false, clips: [] }
const tracks = [
  { ...base, id: 'v', name: 'Vox', type: 'audio', inserts: [newInsert('g1', 'gate'), eq] },
  { ...base, id: 'k', name: 'Kick', type: 'audio' },
  { ...base, id: 'l', name: 'Locked', type: 'audio', inserts: [newInsert('eq2', 'parametricEq')], locked: true },
]
const strip = (name: string): HTMLElement => {
  const el = doc.querySelector(`[data-testid="mixer-strip"][aria-label="Channel ${name}"]`) as HTMLElement | null
  assert.ok(el, `strip ${name}`)
  return el
}
const render = async (): Promise<void> => {
  await act(async () => { root.render(h(Mixer, { section: { ...emptyMusicSection(48000), tracks } as never })) })
  await flush()
}

test('standard layout: inserts + sends open, EQ closed; caps are buttons with aria-expanded', async () => {
  await render()
  const vox = strip('Vox')
  assert.equal(vox.querySelector('[data-testid="mixer-sec-inserts"]')?.getAttribute('aria-expanded'), 'true')
  assert.equal(vox.querySelector('[data-testid="mixer-sec-sends"]')?.getAttribute('aria-expanded'), 'true')
  assert.equal(vox.querySelector('[data-testid="mixer-sec-eq"]')?.getAttribute('aria-expanded'), 'false')
  assert.ok(vox.querySelector('[data-testid="mixer-chips"]'), 'chips shown while inserts are open')
  assert.equal(vox.querySelector('[data-testid="mixer-mini-eq"]'), null, 'closed EQ paints no curve')
  assert.ok(doc.querySelector('[data-testid="mixer-master"] [data-testid="mixer-sec-eq"]'), 'master has the same sections (alignment)')
})

test('a cap toggles that section on every strip and the choice is remembered for the profile', async () => {
  const cap = strip('Kick').querySelector('[data-testid="mixer-sec-eq"]') as HTMLElement
  await act(async () => { cap.click() })
  for (const n of ['Vox', 'Kick', 'Locked']) assert.equal(strip(n).querySelector('[data-testid="mixer-sec-eq"]')?.getAttribute('aria-expanded'), 'true', n)
  assert.deepEqual(JSON.parse(dom.window.localStorage.getItem('mm.mixerStripSections') ?? '{}'), { eq: true })
  const ins = strip('Vox').querySelector('[data-testid="mixer-sec-inserts"]') as HTMLElement
  await act(async () => { ins.click() })
  assert.equal(strip('Vox').querySelector('[data-testid="mixer-chips"]'), null, 'collapsed inserts paint only the cap')
  assert.match(ins.querySelector('.mx-sec-count')?.textContent ?? '', /^2$/, 'collapsed cap still says how many inserts')
  await act(async () => { setAllStripSections(true) })
})

test('mini EQ: curve + one marker per active band; BYP state and reasons', () => {
  const mini = strip('Vox').querySelector('[data-testid="mixer-mini-eq"]') as HTMLElement
  assert.ok(mini)
  assert.equal(mini.querySelectorAll('[data-testid="mixer-eq-dot"]').length, 1)
  assert.match(mini.getAttribute('aria-label') ?? '', /Band 2: 400 Hz, \+5\.0 dB/)
  const byp = strip('Vox').querySelector('[data-testid="mixer-eq-byp"]') as HTMLButtonElement
  assert.equal(byp.disabled, false)
  assert.equal(byp.getAttribute('aria-pressed'), 'false')
  const none = strip('Kick').querySelector('[data-testid="mixer-eq-byp"]') as HTMLButtonElement
  assert.equal(none.disabled, true)
  assert.match(none.title, /no EQ insert/)
  assert.ok(strip('Kick').querySelector('[data-testid="mixer-mini-eq-none"]'))
  const locked = strip('Locked').querySelector('[data-testid="mixer-eq-byp"]') as HTMLButtonElement
  assert.equal(locked.disabled, true)
  assert.match(locked.title, /locked/)
})

test('GATE row: — with no gate insert, — with a gate but no engine reading (never invented)', () => {
  const vGate = strip('Vox').querySelector('[data-testid="mixer-extra-gate"]') as HTMLElement
  assert.equal(vGate.getAttribute('data-has-gate'), 'true')
  assert.equal(vGate.getAttribute('data-gate'), '—')
  assert.match(vGate.title, /no live reading/)
  const kGate = strip('Kick').querySelector('[data-testid="mixer-extra-gate"]') as HTMLElement
  assert.equal(kGate.getAttribute('data-has-gate'), 'false')
  assert.equal(kGate.querySelector('[data-testid="mixer-extra-gate-bar"]')?.getAttribute('data-live'), 'no')
})

test('compact strips: a remembered choice wins over the compact default (default itself: stripSections model test); collapse all', async () => {
  await act(async () => { setMixerWide(false) })
  await render()
  // the previous test set every section open (a remembered choice)
  assert.equal(strip('Vox').querySelector('[data-testid="mixer-sec-inserts"]')?.getAttribute('aria-expanded'), 'true')
  await act(async () => { setAllStripSections(false) })
  assert.equal(strip('Vox').querySelector('[data-testid="mixer-chips"]'), null)
  await act(async () => { setMixerWide(true) })
})

test('FIX M1: Master BYP bypasses the master EQ insert in one undo step; a second click turns it back on', async () => {
  const store = await import('../src/renderer/src/store/project')
  const { DEFAULT_RENDER_SETTINGS } = await import('../src/shared/types')
  const sec = emptyMusicSection(48000)
  const music = { ...sec, tracks, master: { ...sec.master, inserts: [newInsert('meq', 'eq'), newInsert('mg', 'gate')] } }
  const p = store.emptyProject({ ...DEFAULT_RENDER_SETTINGS, layout: 1 })
  await act(async () => { store.load({ ...p, music } as never, null) })
  type M = { master: { inserts?: { id: string; bypass?: boolean }[] } }
  const cur = (): M => (store.getState().project as unknown as { music: M }).music
  const draw = async (): Promise<void> => { await act(async () => { root.render(h(Mixer, { section: cur() as never })) }); await flush() }
  await draw()
  const byp = (): HTMLButtonElement => doc.querySelector('[data-testid="mixer-master"] [data-testid="mixer-eq-byp"]') as HTMLButtonElement
  assert.equal(byp().disabled, false)
  const before = store.getHistory().undo.length
  await act(async () => { byp().click() })
  assert.equal(cur().master.inserts?.find((i) => i.id === 'meq')?.bypass, true)
  assert.equal(store.getHistory().undo.length, before + 1, 'one undo step')
  await draw()
  await act(async () => { byp().click() })
  assert.equal(cur().master.inserts?.find((i) => i.id === 'meq')?.bypass ?? false, false)
  assert.equal(store.getHistory().undo.length, before + 2)
  // FIX L4: the master has a gate insert, so its GATE title must not claim there is none (still —, nothing invented)
  const mGate = doc.querySelector('[data-testid="mixer-master"] [data-testid="mixer-extra-gate"]') as HTMLElement
  assert.ok(mGate)
  assert.doesNotMatch(mGate.title, /No gate insert/)
  assert.match(mGate.title, /no live reading/)
  assert.equal(mGate.getAttribute('data-gate'), '—')
})

test('held commands: registered, no shortcut, not exposed to automation', async () => {
  for (const id of ['music.mixerExpandSections', 'music.mixerCollapseSections', 'music.mixerEqBypass']) {
    const c = COMMANDS.find((x) => x.id === id)
    assert.ok(c, id)
    assert.equal(c.shortcut ?? null, null)
  }
  const { readFileSync } = await import('node:fs')
  const exposed = readFileSync('docs/automation/exposed-commands.json', 'utf8')
  for (const id of ['music.mixerExpandSections', 'music.mixerCollapseSections', 'music.mixerEqBypass']) assert.equal(exposed.includes(`"${id}"`), false, id)
})
