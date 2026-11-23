// MIX-v3-meters-loudness: master loudness history (pure sampling + sparkline, engine readings only, view state), the Mastering
// console's LOUDNESS HISTORY card, the strip Pk / RMS text, and the held "Clear loudness history" command.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'
import { createElement as h, act } from 'react'

const dom = new JSDOM('<!doctype html><html lang="en"><head><title>t</title></head><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true })
const g = globalThis as Record<string, unknown>
for (const k of ['window', 'document', 'HTMLElement', 'Node', 'Event', 'MouseEvent', 'KeyboardEvent', 'getComputedStyle', 'localStorage']) {
  Object.defineProperty(g, k, { value: (dom.window as unknown as Record<string, unknown>)[k], configurable: true, writable: true })
}
Object.defineProperty(g, 'navigator', { value: dom.window.navigator, configurable: true })
g.IS_REACT_ACT_ENVIRONMENT = true
const bridgeStub: unknown = new Proxy(function () {}, {
  get: (_t, k) => (k === 'then' ? (res: (v: unknown) => void) => Promise.resolve(res({ ok: false })) : bridgeStub),
  apply: () => bridgeStub,
})
;(dom.window as unknown as Record<string, unknown>).api = new Proxy({} as Record<string | symbol, unknown>, { get: (t, k) => (k in t ? t[k] : bridgeStub) })

const hist = await import('../src/renderer/src/components/music/loudnessHistory')
const views = await import('../src/renderer/src/components/music/mixerViews')
const { pkRmsText } = await import('../src/renderer/src/components/music/Mixer')
const { COMMANDS } = await import('../src/shared/commands')
const { hiddenReasonFor } = await import('../src/shared/automation/commandMeta')
const { createRoot } = await import('react-dom/client')

const reading = (o: Partial<Record<string, unknown>>): import('../src/shared/audioProtocol').LoudnessReading => ({
  on: true, sampleRate: 48000, oversampling: 4, momentary: -14, shortTerm: -14, integrated: -14.6, lra: 5, momentaryMax: -10, shortTermMax: -12,
  truePeakL: -1.2, truePeakR: -1.5, samplePeakL: -1.4, samplePeakR: -1.6, frames: 48000, drops: 0, droppedFrames: 0, scopes: null, ...o,
}) as never

test('pushLoudness: one point per second, engine short-term only, capped, reset restarts', () => {
  let s = hist.EMPTY_HISTORY
  s = hist.pushLoudness(s, reading({ shortTerm: -13.9 }), 0)
  s = hist.pushLoudness(s, reading({ shortTerm: -12 }), 400)
  assert.equal(s.points.length, 1, 'sampled at most once per SAMPLE_MS')
  s = hist.pushLoudness(s, reading({ shortTerm: -12 }), 1000)
  assert.deepEqual(s.points.map((p) => p.lufs), [-13.9, -12])
  // Analysis off / no short-term value: no point invented.
  s = hist.pushLoudness(s, reading({ on: false }), 2000)
  s = hist.pushLoudness(s, reading({ shortTerm: null }), 3000)
  s = hist.pushLoudness(s, null, 4000)
  assert.equal(s.points.length, 2)
  for (let i = 0; i < 200; i++) s = hist.pushLoudness(s, reading({ shortTerm: -20 }), 5000 + i * 1000)
  assert.equal(s.points.length, hist.HISTORY_POINTS)
  // A new analysis run (integrated back to null) clears the drawn history.
  s = hist.pushLoudness(s, reading({ integrated: null, shortTerm: null }), 300000)
  assert.equal(s.points.length, 0)
})

test('sparkPoints: newest at the right edge, clamped to the range, empty with < 2 points', () => {
  assert.equal(hist.sparkPoints([{ at: 0, lufs: -14 }], 100, 10), '')
  const pts = hist.sparkPoints([{ at: 0, lufs: 10 }, { at: 1, lufs: -99 }], 119, 10).split(' ')
  assert.deepEqual(pts, ['118.0,0.0', '119.0,10.0'])
})

test('store + card: history fills from the meters source; card shows Integrated / Short / TP; clear is view only', async () => {
  let push: ((m: unknown) => void) | null = null
  let t = 0
  hist.setLoudnessSource((cb) => { push = cb; return () => { push = null } }, () => t)
  const host = dom.window.document.createElement('div')
  dom.window.document.body.appendChild(host)
  const root = createRoot(host)
  after(() => { act(() => root.unmount()); dom.window.close() })
  await act(async () => { root.render(h(views.LoudnessHistoryCard)) })
  const q = (id: string): HTMLElement => host.querySelector(`[data-testid="${id}"]`) as HTMLElement
  assert.equal(q('mixer-loudness-history').dataset['live'], 'false')
  assert.equal(host.querySelectorAll('[data-testid="mixer-loudness-history-measure"]').length, 0, 'one Measure on screen: the LUFS card owns it')
  assert.ok(q('mixer-loudness-history-clear'))
  assert.equal(q('mixer-loudness-history-integrated').textContent, 'Integrated —')
  assert.ok(push, 'subscribed while drawn')
  for (const [at, st] of [[0, -15], [1000, -13.9]] as const) {
    t = at
    await act(async () => { push!({ loudness: reading({ shortTerm: st }) }) })
  }
  assert.equal(q('mixer-loudness-history').dataset['live'], 'true')
  assert.equal(q('mixer-loudness-history-spark').getAttribute('data-points'), '2')
  assert.ok(q('mixer-loudness-history-spark').querySelector('polyline'))
  assert.equal(q('mixer-loudness-history-integrated').textContent, 'Integrated -14.6')
  assert.equal(q('mixer-loudness-history-short').textContent, 'Short -13.9')
  assert.equal(q('mixer-loudness-history-truepeak').textContent, 'TP -1.2')
  await act(async () => { q('mixer-loudness-history-clear').click() })
  assert.equal(q('mixer-loudness-history-spark').getAttribute('data-points'), '0')
  assert.equal(q('mixer-loudness-history-integrated').textContent, 'Integrated -14.6', 'the analysis reading stays')
  assert.equal((q('mixer-loudness-history-clear') as HTMLButtonElement).disabled, true)
})

test('Pk / RMS row never clips: wraps on slim strips, hidden on narrow and docked', () => {
  const css = readFileSync('src/renderer/src/components/music/mixer.css', 'utf8')
  const rule = /\.mixer \.mx-pkrms \{([^}]*)\}/.exec(css)?.[1] ?? ''
  assert.match(rule, /flex-wrap:\s*wrap/)
  assert.doesNotMatch(rule, /overflow:\s*hidden/)
  assert.match(css, /\.mixer\.narrow \.mx-pkrms[^{]*\{\s*display:\s*none/)
  assert.match(css, /\.mixer\.docked \.mx-pkrms/)
})

test('Pk / RMS text and the held command', () => {
  assert.equal(pkRmsText(-Infinity), '-inf')
  assert.equal(pkRmsText(-12.14), '-12.1')
  const def = COMMANDS.find((c) => c.id === 'music.loudnessHistoryClear')
  assert.ok(def)
  assert.equal(def!.shortcut ?? null, null)
  assert.match(hiddenReasonFor(def!) ?? '', /until reviewed/)
  assert.equal(readFileSync('docs/automation/exposed-commands.json', 'utf8').includes('"music.loudnessHistoryClear"'), false)
})
