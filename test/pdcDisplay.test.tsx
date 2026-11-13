// DAW-E6-3 cp2 + cp3: the Mix view's plugin latency / CPU figures (Mixer strips, master PDC total, Plugins dialog load line)
// rendered in jsdom, and the once-per-take recording warning (store/pdc.ts).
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

const STUB_UID = 'ABCDEF0123456789ABCDEF0123456789'
// a callable, thenable stub: any call returns itself (usable as an unsubscribe), awaiting it gives { ok: false }
const bridgeStub: unknown = new Proxy(function () {}, {
  get: (_t, k) => (k === 'then' ? (res: (v: unknown) => void) => Promise.resolve(res({ ok: false, available: false })) : bridgeStub),
  apply: () => bridgeStub,
})
const watchCalls: boolean[] = []
let pdcCb: ((n: unknown) => void) | null = null
let slotCb: ((n: unknown) => void) | null = null
;(dom.window as unknown as Record<string, unknown>).api = new Proxy({
  ops: {},
  library: { op: async () => ({}), onChanged: () => () => {} },
  plugins: {
    list: async () => ({ ok: true, rows: [{ key: `C:\\stub.vst3:${STUB_UID}`, name: 'Mirage Stub Latency', vendor: 'Montage Mirage Test', version: '1.0.0', category: 'effect', status: 'ok' }] }),
    onSlot: (cb: (n: unknown) => void) => { slotCb = cb; return () => {} },
    onChanged: () => () => {},
  },
  // everything else on the audio bridge (meters, recorder, tuner) answers "not available"
  audio: new Proxy({ playback: { watchPdc: async (open: boolean) => { watchCalls.push(open); return { ok: true } }, onPdc: (cb: (n: unknown) => void) => { pdcCb = cb; return () => {} } } } as Record<string | symbol, unknown>,
    { get: (t, k) => (k in t ? t[k] : bridgeStub) }),
} as Record<string | symbol, unknown>, { get: (t, k) => (k in t ? t[k] : bridgeStub) })

const { newSlot } = await import('../src/shared/plugins/pluginState')
const { emptyMusicSection } = await import('../src/shared/music/model')
const { createRoot } = await import('react-dom/client')
const { Mixer } = await import('../src/renderer/src/components/music/Mixer')
const { PluginSlotsDialog } = await import('../src/renderer/src/components/music/PluginSlotsDialog')
const { applyPdcNotice, noteTakeStarted, resetPdc } = await import('../src/renderer/src/store/pdc')
const { PDC_RECORDING_WARNING, pdcTotalSpoken, stripPerf, stripPerfSpoken } = await import('../src/shared/music/pdcDisplay')
const doc = dom.window.document
const host = doc.createElement('div')
doc.body.appendChild(host)
const root = createRoot(host)
after(() => {
  act(() => root.unmount())
  dom.window.close()
})

const STUB = { uid: STUB_UID, name: 'Mirage Stub Latency', vendor: 'Montage Mirage Test', version: '1.0.0', format: 'VST3' as const, category: 'effect' as const, layouts: [] }
const track = (id: string, name: string, slots?: unknown[]) => ({ id, name, type: 'audio', gainDb: 0, pan: 0, mute: false, solo: false, clips: [], ...(slots ? { pluginSlots: slots } : {}) })
const section = (withSlots: boolean) => ({ ...emptyMusicSection(48000), tracks: [track('t1', 'Vox', withSlots ? [newSlot('s1', STUB)] : undefined), track('t2', 'Bass')] }) as never
const flush = async (): Promise<void> => { for (let i = 0; i < 5; i++) await act(async () => { await new Promise((r) => setTimeout(r, 0)) }) }
const perf = (name: string): HTMLElement => {
  const strip = doc.querySelector(`[data-testid="mixer-strip"][aria-label="Channel ${name}"]`)
  const el = strip?.querySelector('[data-testid="mixer-perf"]') as HTMLElement | null
  assert.ok(el, `perf line of ${name}`)
  return el
}

/** Visible parts of a readout (everything except the visually hidden name), joined by "|". */
const visible = (el: HTMLElement): string => [...el.children].filter((c) => !c.classList.contains('sr-only')).map((c) => c.textContent).join('|')
/** Text a screen reader gets from an element: aria-hidden subtrees dropped (aria-label is asserted absent separately). */
const accName = (el: HTMLElement): string => {
  const walk = (n: Node): string => n.nodeType === 3 ? (n.textContent ?? '') : n instanceof dom.window.HTMLElement && n.getAttribute('aria-hidden') === 'true' ? '' : [...n.childNodes].map(walk).join('')
  return el.getAttribute('aria-hidden') === 'true' ? '' : walk(el).trim()
}

test('no plugin slots: no figures and main is never asked to poll', async () => {
  await act(async () => { root.render(h(Mixer, { section: section(false) })) })
  await flush()
  assert.equal(doc.querySelectorAll('[data-testid="mixer-perf"], [data-testid="mixer-pdc-total"]').length, 0)
  assert.deepEqual(watchCalls, [])
})

test('with plugin slots: every strip and the master get the (empty) row; Mix view open -> watchPdc(true)', async () => {
  resetPdc()
  await act(async () => { root.render(h(Mixer, { section: section(true) })) })
  await flush()
  assert.deepEqual(watchCalls, [true])
  assert.equal(perf('Vox').dataset['empty'], 'true')
  assert.equal(perf('Bass').dataset['empty'], 'true')
  assert.equal((doc.querySelector('[data-testid="mixer-pdc-total"]') as HTMLElement).dataset['empty'], 'true')
})

test('figures: strip latency in ms (samples in the tooltip), CPU % beside it, master PDC total with its "?"', async () => {
  await act(async () => { pdcCb!({ totalSamples: 1024, limited: false, replans: 2, tracks: [{ track: 't1', latencySamples: 512 }], duringRecording: false, changed: false }) })
  await act(async () => { slotCb!({ chain: 't1', slotId: 's1', pluginName: 'Mirage Stub Latency', state: 'ready', message: null, forcedBypass: false, latency: 512, crashed: false, metrics: { cpu: 0.192, peakCpu: 0.201, memoryMb: 4, underruns: 0, hostLate: 0 } }) })
  await flush()
  const vox = perf('Vox')
  assert.equal(visible(vox), '10.7 ms|· CPU 19 %', 'FIX-DAW-E6-3: the CPU figure says "CPU"')
  assert.equal(vox.dataset['latency'], '512')
  assert.equal(vox.dataset['overload'], 'false')
  assert.match(vox.title, /Plugin latency 10\.7 ms \(512 samples\)\. Plugin CPU 19 % of the audio block \(peak 20 %\)\. Memory 4 MB\. Underruns 0/)
  assert.equal(perf('Bass').dataset['empty'], 'true', 'a track the engine did not report stays empty')
  const total = doc.querySelector('[data-testid="mixer-pdc-total"]') as HTMLElement
  assert.equal(total.dataset['total'], '1024')
  assert.equal(visible(total), 'PDC|21.3 ms')
  assert.match(total.title, /PDC total 21\.3 ms \(1024 samples\)/)
  assert.ok(doc.querySelector('[data-testid="mixer-master-menu"] [data-testid="mixer-master-pop"] [data-testid="mixer-pdc-help"] .info-tip'), 'explanation behind the "?" in the Master options popover')
  // the docked / narrow caption under the master figure (CSS shows it only there)
  assert.equal(doc.querySelector('[data-testid="mixer-master"] [data-testid="mixer-pdc-cap"]')?.textContent, 'PDC')
})

test('FIX-DAW-E6-3 accessible names: visually hidden text, no aria-label on <p>, visible figures hidden from readers', () => {
  const vox = perf('Vox')
  const total = doc.querySelector('[data-testid="mixer-pdc-total"]') as HTMLElement
  assert.equal(accName(vox), 'Vox plugin latency 10.7 ms, CPU 19 %')
  assert.equal(accName(total), 'Plugin delay compensation total 21.3 ms')
  for (const p of [vox, total]) {
    assert.equal(p.tagName, 'P')
    assert.equal(p.hasAttribute('aria-label'), false, 'no aria-label on a plain <p> (axe aria-prohibited-attr)')
    assert.equal(p.querySelectorAll('.sr-only').length, 1)
  }
  assert.equal(accName(doc.querySelector('[data-testid="mixer-master"] [data-testid="mixer-pdc-cap"]') as HTMLElement), '', 'the docked "PDC" caption is not the only label')
  // spoken wording for the rounded-away and capped figures
  const p = stripPerf(256, [{ cpu: 0.004, peakCpu: 0.004, memoryMb: 1, underruns: 0, hostLate: 0 }])
  assert.equal(stripPerfSpoken('Audio 1', p, 48000), 'Audio 1 plugin latency 5.3 ms, CPU under 1 %')
  assert.equal(pdcTotalSpoken(1472, true, 48000), 'Plugin delay compensation total 30.7 ms, more latency than can be compensated')
})

test('FIX-DAW-E6-3 keyboard: the strip ⋯ menu holds the same figures as the tooltip', () => {
  const strip = doc.querySelector('[data-testid="mixer-strip"][aria-label="Channel Vox"]') as HTMLElement
  const detail = strip.querySelector('[data-testid="mixer-menu"] [data-testid="mixer-perf-detail"]')
  assert.equal(detail?.textContent, perf('Vox').title)
  assert.equal(doc.querySelector('[data-testid="mixer-strip"][aria-label="Channel Bass"] [data-testid="mixer-perf-detail"]'), null, 'nothing for a strip without figures')
})

test('overload: cpu > 0.9 of the block shows the shared warn badge (text, not colour only); no plugin-count cap', async () => {
  await act(async () => { slotCb!({ chain: 't1', slotId: 's1', pluginName: 'Mirage Stub Latency', state: 'ready', message: null, forcedBypass: false, latency: 512, crashed: false, metrics: { cpu: 0.95, peakCpu: 1.2, memoryMb: 4, underruns: 3, hostLate: 1 } }) })
  await flush()
  const vox = perf('Vox')
  assert.equal(vox.dataset['overload'], 'true')
  const badge = vox.querySelector('.ui-badge.ui-tone-warn')
  assert.equal(badge?.textContent, '! CPU 95 %')
  assert.match(vox.title, /overloaded/)
  assert.equal(accName(vox), 'Vox plugin latency 10.7 ms, CPU 95 %, overloaded')
})

test('Plugins dialog: slot latency in ms and samples, load line with CPU, peak, memory, underruns', async () => {
  await act(async () => { root.render(h(PluginSlotsDialog, { chain: 't1', name: 'Vox', raw: [newSlot('s1', STUB)], sampleRate: 48000, onClose: () => {} })) })
  await flush()
  assert.deepEqual(watchCalls, [true, false], 'Mixer unmounted -> watchPdc(false)')
  assert.equal(doc.querySelector('[data-testid="plugin-slot-latency"]')?.textContent, '10.7 ms · 512 samples')
  const load = doc.querySelector('[data-testid="plugin-slot-load"]') as HTMLElement
  assert.equal(load.dataset['overload'], 'true')
  assert.equal(load.querySelector('.ui-badge.ui-tone-warn')?.textContent, '! CPU 95 %')
  assert.match(load.textContent ?? '', /peak 120 %.*4 MB.*3 underruns/)
  // FIX-DAW-G2-review #2: the latency leads the load line; the header keeps its room for the plugin name
  assert.ok(load.querySelector('[data-testid="plugin-slot-latency"]'), 'latency on the stats line')
  assert.equal(doc.querySelector('.mu-plugslot-head [data-testid="plugin-slot-latency"]'), null, 'not in the slot header')
})

test('cp3: a re-plan during recording warns once per take; polls and other takes behave', () => {
  resetPdc()
  const body = { totalSamples: 768, limited: false, replans: 3, tracks: [{ track: 't1', latencySamples: 256 }] }
  assert.equal(applyPdcNotice({ ...body, duringRecording: false, changed: true }), null)
  noteTakeStarted()
  assert.equal(applyPdcNotice({ ...body, duringRecording: true, changed: true }), PDC_RECORDING_WARNING)
  assert.equal(PDC_RECORDING_WARNING, 'Plugin latency changed while recording; timing of this take may be off')
  assert.equal(applyPdcNotice({ ...body, duringRecording: true, changed: true }), null, 'same take: once')
  noteTakeStarted()
  assert.equal(applyPdcNotice({ ...body, duringRecording: true, changed: true }), PDC_RECORDING_WARNING, 'next take warns again')
  assert.equal(applyPdcNotice({ ...body, duringRecording: true, changed: true, totalSamples: -1 }), null, 'malformed notice ignored')
})
