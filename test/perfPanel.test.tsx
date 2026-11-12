// DAW-E6c cp2 + cp3: the Performance panel (Tools > Performance...) rendered in jsdom: it tells main it is open while mounted,
// shows buffer/rate/xruns, one bar per core, CPU per track/bus/master/plugin sorted by cost, and logs a dropout with its
// culprit and suggestions when a report shows new xruns (store/perf.ts + shared/music/perfDiagnostics.ts).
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
const perfWatch: boolean[] = []
let perfCb: ((n: unknown) => void) | null = null
;(dom.window as unknown as Record<string, unknown>).api = new Proxy({
  plugins: { onSlot: () => () => {}, onChanged: () => () => {} },
  audio: new Proxy({ playback: {
    watchPerf: async (open: boolean) => { perfWatch.push(open); return { ok: true } },
    onPerf: (cb: (n: unknown) => void) => { perfCb = cb; return () => {} },
    watchPdc: async () => ({ ok: true }), onPdc: () => () => {},
  } } as Record<string | symbol, unknown>, { get: (t, k) => (k in t ? t[k] : bridgeStub) }),
} as Record<string | symbol, unknown>, { get: (t, k) => (k in t ? t[k] : bridgeStub) })

const { createRoot } = await import('react-dom/client')
const { PerformancePanel } = await import('../src/renderer/src/components/music/PerformancePanel')
const { applyPerfNotice, getPerf, resetPerf } = await import('../src/renderer/src/store/perf')
const { applySlotNotice, resetSlotRuntime } = await import('../src/renderer/src/store/plugins')
const project = await import('../src/renderer/src/store/project')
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

const report = (over: Record<string, unknown> = {}) => ({
  windowMs: 500, sampleRate: 48000, bufferFrames: 256, workers: 2, cpuLoad: 0.35, xruns: 0, callbackOverruns: 0, lateCommands: 0,
  missingFrames: 0, playing: true, position: 96000, timing: true,
  nodes: [{ track: 't1', load: 0.05, peak: 0.07 }, { track: 't2', load: 0.22, peak: 0.3 }, { track: 'b1', load: 0.01, peak: 0.02 }],
  master: { load: 0.02, peak: 0.03 }, cores: [0.35, 0.2, 0.1], ...over,
})

test('panel: open while mounted, summary, cores, rows sorted by cost incl. plugins; closed on unmount', async () => {
  project.load({ ...project.getState().project, music: { tracks: [
    { id: 't1', name: 'Drums', type: 'audio' }, { id: 't2', name: 'Synth', type: 'instrument' }, { id: 'b1', name: 'Group', type: 'bus' },
  ] } } as never, null)
  resetPerf(); resetSlotRuntime()
  applySlotNotice({ chain: 't1', slotId: 's1', state: 'ready', pluginName: 'Heavy Verb', latency: 1024, metrics: { cpu: 0.4, peakCpu: 0.5, memoryMb: 30, underruns: 0, hostLate: 0 } }, (c) => c)
  await act(async () => { root.render(h(PerformancePanel)) })
  await flush()
  assert.deepEqual(perfWatch, [true], 'the panel says it is open')
  assert.ok(q('[data-testid=perf-wait]').length === 1, 'waiting text before the first report')
  await act(async () => { perfCb!(report()) })
  assert.match(q('[data-testid=perf-summary]')[0].textContent!, /256 samples \(5\.3 ms\).*48\.0 kHz.*35 %.*0 device · 0 late blocks/)
  assert.equal(q('[data-testid=perf-cores] li').length, 3, 'audio thread + 2 workers')
  assert.match(q('[data-testid=perf-cores] li')[0].textContent!, /Audio thread.*35 %/)
  const keys = q('[data-testid=perf-row]').map((r) => r.dataset.key)
  assert.deepEqual(keys, ['p:t1#s1', 't:t2', 't:t1', 'master', 't:b1'], 'sorted by average cost, plugin first')
  const plugin = q('[data-testid=perf-row]')[0]
  assert.match(plugin.textContent!, /Heavy Verb on Drums.*Plugin.*40 %.*50 %.*21\.3 ms/)
  assert.match(q('[data-testid=perf-row]')[4].textContent!, /Group.*Bus/)
  // sort by name
  const nameTab = q('[role=tab]').find((b) => b.textContent === 'Name')!
  await act(async () => { nameTab.click() })
  assert.deepEqual(q('[data-testid=perf-row] th').map((t) => t.textContent!.replace(/ on .*/, '')), ['Drums', 'Group', 'Heavy Verb', 'Master', 'Synth'])
  assert.ok(q('[data-testid=perf-log-empty]').length === 1)
  await act(async () => { root.render(h('div')) })
  await flush()
  assert.deepEqual(perfWatch, [true, false], 'closed on unmount')
})

test('dropout log: a report with new xruns logs the node culprit with suggestions; Clear empties it', async () => {
  resetPerf(); resetSlotRuntime()
  perfWatch.length = 0
  await act(async () => { root.render(h(PerformancePanel)) })
  await flush()
  await act(async () => { perfCb!(report()) })
  await act(async () => { perfCb!(report({ xruns: 2, cpuLoad: 0.9, nodes: [{ track: 't1', load: 0.05, peak: 0.07 }, { track: 't2', load: 0.6, peak: 0.95 }, { track: 'b1', load: 0, peak: 0 }] })) })
  const entries = q('[data-testid=perf-log-entry]')
  assert.equal(entries.length, 1)
  assert.equal(entries[0].dataset.culprit, 'node')
  assert.match(entries[0].textContent!, /Track over budget.*at 0:02\.000.*×2.*Synth took 95 % of a block.*Freeze Synth.*Raise the buffer to 512 samples/)
  assert.match(q('[data-testid=perf-xruns]')[0].textContent!, /2 device/)
  const clear = [...host.querySelectorAll('button')].find((b) => b.textContent === 'Clear')!
  await act(async () => { clear.click() })
  assert.equal(q('[data-testid=perf-log-entry]').length, 0)
  assert.equal(getPerf().log.length, 0)
  await act(async () => { root.render(h('div')) })
  await flush()
})

test('FIX-DAW-E6c-review: visible "Sort by" caption (aria name unchanged), "Load per core" heading, busy core tone, focusable scroll areas', async () => {
  resetPerf(); resetSlotRuntime()
  await act(async () => { root.render(h(PerformancePanel)) })
  await flush()
  await act(async () => { perfCb!(report({ cores: [0.75, 0.2, 0] })) })
  const cap = q('.perf-sortbar .ui-segmented-label')[0]
  assert.equal(cap?.textContent, 'Sort by', 'visible caption before the pills')
  assert.equal(cap.getAttribute('aria-hidden'), 'true', 'caption not read twice')
  assert.equal(q('.perf-sortbar [role=tablist]')[0].getAttribute('aria-label'), 'Sort by', 'aria name unchanged')
  const coresH = doc.getElementById('perf-cores-h')
  assert.equal(coresH?.textContent, 'Load per core')
  assert.deepEqual(q('[data-testid=perf-cores] li').map((l) => l.className === 'is-busy'), [true, false, false], 'busy tone only at/above BUSY_LOAD')
  assert.deepEqual(q('[data-testid=perf-cores] li .perf-num').map((n) => n.textContent), ['75 %', '20 %', '0 %'], 'exactly no work reads 0 %')
  const table = q('[data-testid=perf-table-scroll]')[0]
  assert.equal(table.getAttribute('tabindex'), '0'); assert.equal(table.getAttribute('role'), 'region')
  await act(async () => { perfCb!(report({ xruns: 1, cores: [0.75, 0.2, 0] })) })
  const log = q('[data-testid=perf-log-scroll]')[0]
  assert.equal(log?.getAttribute('tabindex'), '0'); assert.equal(log.getAttribute('aria-label'), 'Dropout log')
  await act(async () => { root.render(h('div')) })
  await flush()
})

test('store: a counter that went backwards (service restart) is not a dropout; bad notices are ignored', () => {
  resetPerf()
  assert.equal(applyPerfNotice(report({ xruns: 5 }), [], 1), null)
  assert.equal(applyPerfNotice(report({ xruns: 0 }), [], 2), null, 'restart: counters reset')
  assert.equal(applyPerfNotice(report({ xruns: 1, cpuLoad: 0.1 }), [], 3)?.culprit, 'system')
  assert.equal(applyPerfNotice({ nope: 1 }, [], 4), null)
  assert.equal(getPerf().log.length, 1)
})
