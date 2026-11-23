// MIX-v3-routing-dock: Routing overview graph (real outputs + sends only, never a guessed route), bus/return/folder highlight
// (feeders incl. through other buses; view only), the panel render, and the two held commands.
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
const bridgeStub: unknown = new Proxy(function () {}, {
  get: (_t, k) => (k === 'then' ? (res: (v: unknown) => void) => Promise.resolve(res({ ok: false })) : bridgeStub),
  apply: () => bridgeStub,
})
;(dom.window as unknown as Record<string, unknown>).api = new Proxy({} as Record<string | symbol, unknown>, { get: (t, k) => (k in t ? t[k] : bridgeStub) })

const m = await import('../src/renderer/src/components/music/routingGraphModel')
const r = await import('../src/renderer/src/components/music/mixerRouting')
const { COMMANDS } = await import('../src/shared/commands')
const { hiddenReasonFor } = await import('../src/shared/automation/commandMeta')
const { createRoot } = await import('react-dom/client')

const tr = (id: string, type: string, o: Record<string, unknown> = {}): never => ({ id, type, name: id.toUpperCase(), gainDb: 0, pan: 0, mute: false, solo: false, ...o }) as never
const TRACKS = [
  tr('drums', 'folder'),
  tr('kick', 'audio', { parent: 'drums', output: { to: 'dbus', matrix: [] } }),
  tr('snare', 'audio', { parent: 'drums', output: { to: 'dbus', matrix: [] }, sends: [{ id: 's1', to: 'verb', level: -12, post: true }] }),
  tr('vox', 'audio', { sends: [{ id: 's2', to: 'verb', level: -8, post: false }, { id: 's3', to: 'gone', level: 0, post: true }] }),
  tr('keys', 'instrument'),
  tr('lost', 'audio', { output: { to: 'nowhere', matrix: [] } }),
  tr('dbus', 'bus', { output: { to: 'verb', matrix: [] } }),
  tr('verb', 'aux'),
]

test('routingGraph: real outputs and sends only; folders are not nodes; dangling routes draw nothing', () => {
  const gr = m.routingGraph(TRACKS)
  assert.deepEqual(gr.sources.map((n) => n.id), ['kick', 'snare', 'vox', 'keys', 'lost'])
  assert.deepEqual(gr.buses.map((n) => [n.id, n.kind]), [['dbus', 'bus'], ['verb', 'aux']])
  const e = gr.edges.map((x) => `${x.from}>${x.to}:${x.kind}${x.kind === 'send' ? (x.post ? '/post' : '/pre') : ''}`)
  assert.deepEqual(e, [
    'kick>dbus:out', 'snare>dbus:out', 'snare>verb:send/post', 'vox>master:out', 'vox>verb:send/pre', 'keys>master:out',
    'dbus>verb:out', 'verb>master:out',
  ])
  assert.ok(!e.some((x) => x.includes('gone') || x.includes('nowhere')), 'no guessed route for a missing target')
})

test('feedersOf: bus feeders through other buses; folder = nested members; unknown / null = none', () => {
  assert.deepEqual([...m.feedersOf(TRACKS, 'dbus')].sort(), ['kick', 'snare'])
  assert.deepEqual([...m.feedersOf(TRACKS, 'verb')].sort(), ['dbus', 'kick', 'snare', 'vox'])
  assert.deepEqual([...m.feedersOf(TRACKS, 'drums')].sort(), ['kick', 'snare'])
  assert.equal(m.feedersOf(TRACKS, 'kick').size, 0, 'an audio track is not a highlight target')
  assert.equal(m.feedersOf(TRACKS, 'missing').size, 0)
  assert.equal(m.feedersOf(TRACKS, null).size, 0)
  assert.deepEqual(m.highlightTargets(TRACKS).map((t) => t.id), ['drums', 'dbus', 'verb'])
  const f = m.feedersOf(TRACKS, 'dbus')
  assert.equal(m.edgeHighlighted({ from: 'kick', to: 'dbus', kind: 'out', post: true }, 'dbus', f), true)
  assert.equal(m.edgeHighlighted({ from: 'vox', to: 'master', kind: 'out', post: true }, 'dbus', f), false)
})

test('RoutingPanel: graph + highlight chips; strip role follows the highlight; view only', async () => {
  const host = dom.window.document.createElement('div')
  dom.window.document.body.appendChild(host)
  const root = createRoot(host)
  after(() => { act(() => root.unmount()); dom.window.close() })
  const section = { tracks: TRACKS, master: { inserts: [] } } as never
  await act(async () => { root.render(h(r.RoutingPanel, { section })) })
  const svg = host.querySelector('[data-testid="mixer-routing-graph"]') as SVGElement
  assert.match(svg.getAttribute('aria-label') ?? '', /5 tracks, 2 groups or returns, 6 outputs, 2 sends/)
  assert.equal(svg.querySelectorAll('.mx-rg-edge').length, 8)
  assert.equal(svg.querySelectorAll('.mx-rg-edge.is-send').length, 2)
  const chips = [...host.querySelectorAll('[data-testid="mixer-routing-hl"]')] as HTMLButtonElement[]
  assert.deepEqual(chips.map((b) => b.textContent), ['DRUMS (folder)', 'DBUS', 'VERB'])
  await act(async () => { chips[2]!.click() })
  assert.equal(r.routingHighlightNow(), 'verb')
  assert.equal(chips[2]!.getAttribute('aria-pressed'), 'true')
  assert.equal(host.querySelector('[data-testid="mixer-routing-hl-status"]')?.textContent, '4 channels feed VERB')
  assert.equal(svg.querySelectorAll('.mx-rg-edge.is-hl').length, 5) // snare>verb, vox>verb, dbus>verb, kick>dbus, snare>dbus
  // The strip role hook reads the same highlight.
  let role: unknown = 'unset'
  const Probe = (p: { id: string }): null => { role = r.useStripRouteRole(section, p.id); return null }
  const host2 = dom.window.document.createElement('div')
  const root2 = createRoot(host2)
  await act(async () => { root2.render(h(Probe, { id: 'vox' })) })
  assert.equal(role, 'feeds')
  await act(async () => { root2.render(h(Probe, { id: 'verb' })) })
  assert.equal(role, 'target')
  await act(async () => { root2.render(h(Probe, { id: 'keys' })) })
  assert.equal(role, null)
  await act(async () => { (host.querySelector('[data-testid="mixer-routing-hl-clear"]') as HTMLButtonElement).click() })
  assert.equal(r.routingHighlightNow(), null)
  assert.equal(svg.classList.contains('has-hl'), false)
  act(() => root2.unmount())
})

test('held commands: Tools, no shortcut, not exposed to automation', () => {
  for (const id of ['music.routingOverview', 'music.routingHighlightClear']) {
    const def = COMMANDS.find((c) => c.id === id)
    assert.ok(def, id)
    assert.equal(def!.shortcut ?? null, null)
    assert.match(hiddenReasonFor(def!) ?? '', /until reviewed/)
    assert.equal(readFileSync('docs/automation/exposed-commands.json', 'utf8').includes(`"${id}"`), false)
  }
})
