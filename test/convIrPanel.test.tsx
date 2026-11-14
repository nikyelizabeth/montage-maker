// FEATURE-convolution-reverb-user-ir cp4: the convolution reverb's "Import impulse response…" panel in jsdom. The source choice
// is a visible control now; a good file becomes a project source + `ir` in one chain edit; refused files say why inline; the
// readout names the file, its length and layout; a source that cannot be used says the built-in space plays.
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
let picked: string[] = []
let reply: unknown = null
;(dom.window as unknown as Record<string, unknown>).api = {
  pickFiles: async () => picked,
  audio: { playback: { importRefs: async () => reply } }
}

const { createRoot } = await import('react-dom/client')
const { ConvIrPanel, withUserIr } = await import('../src/renderer/src/components/music/fx/ConvIrPanel')
const { INSERT_PARAMS, insertProblem, newInsert } = await import('../src/shared/audioInserts')
type Ins = import('../src/shared/audioInserts').MusicInsert
type Src = import('../src/shared/music/sources').MusicSource

const doc = dom.window.document
const host = doc.createElement('div')
doc.body.appendChild(host)
const root = createRoot(host)
after(() => { act(() => root.unmount()); dom.window.close() })
const flush = async (): Promise<void> => { for (let i = 0; i < 4; i++) await act(async () => { await new Promise((r) => setTimeout(r, 0)) }) }
const q = (id: string): Element | null => host.querySelector(`[data-testid="${id}"]`)

function render(ins: Ins, sources: Src[], onPick: (s: Src) => void = () => undefined): void {
  act(() => root.render(h(ConvIrPanel, { ins, sources, sampleRate: 48000, onPick })))
}

test('the IR source is a visible choice (Built-in / Own file) now that own files work', () => {
  const src = INSERT_PARAMS.convReverb[7]!
  assert.equal(src.key, 'source')
  assert.ok(!src.hidden)
  assert.deepEqual(src.stepLabels, ['Built-in', 'Own file'])
})

test('import: a good stereo WAV becomes a source, the insert plays it (source 1 + ir) in one edit', async () => {
  const base = { ...newInsert('c1', 'convReverb'), params: [1, 0, 100, 100, 0, 0, 0, 0] } as Ins
  let got: Src | null = null
  render(base, [], (s) => { got = s })
  assert.equal(q('conv-ir-fallback'), null, 'built-in source: no reason shown')
  picked = ['C:\\irs\\Hall.wav']
  reply = { ok: true, items: [{ ref: 'C:\\irs\\Hall.wav', name: 'Hall.wav', duration: 2.4, channels: 2, sourceRate: 44100 }] }
  await act(async () => { (q('conv-ir-import') as HTMLButtonElement).click() })
  await flush()
  assert.ok(got, 'onPick called')
  const s = got as unknown as Src
  assert.equal(s.name, 'Hall.wav')
  assert.equal(s.sampleRate, 44100)
  const next = withUserIr(base, s)
  assert.equal(next.params[7], 1)
  assert.deepEqual(next['ir'], { source: s.id })
  assert.equal(insertProblem(next), null)
  render(next, [s])
  assert.match(q('conv-ir-file')!.textContent ?? '', /Hall\.wav · 2\.40 s · stereo/)
})

test('refusals are shown inline and nothing is picked: wrong type, 3 channels, too long, unreadable', async () => {
  const base = newInsert('c2', 'convReverb')
  const cases: [string[], unknown, RegExp][] = [
    [['C:\\irs\\a.mp3'], null, /WAV or AIFF/],
    [['C:\\irs\\b.wav'], { ok: true, items: [{ ref: 'b', name: 'b.wav', duration: 1, channels: 3, sourceRate: 48000 }] }, /3 channels/],
    [['C:\\irs\\c.aiff'], { ok: true, items: [{ ref: 'c', name: 'c.aiff', duration: 20, channels: 2, sourceRate: 48000 }] }, /at most 12 seconds/],
    [['C:\\irs\\d.wav'], { ok: true, items: [], skipped: [{ error: 'The file could not be read.' }] }, /could not be read/]
  ]
  for (const [files, r, why] of cases) {
    let calls = 0
    render(base, [], () => { calls++ })
    picked = files
    reply = r
    await act(async () => { (q('conv-ir-import') as HTMLButtonElement).click() })
    await flush()
    assert.equal(calls, 0)
    assert.match(q('conv-ir-refused')!.textContent ?? '', why)
  }
})

test('own file chosen but unusable: the editor says why and that the built-in space plays (never silent)', () => {
  const ins = { ...newInsert('c3', 'convReverb'), params: [1, 0, 100, 100, 0, 0, 0, 1], ir: { source: 'gone' } } as Ins
  render(ins, [])
  assert.match(q('conv-ir-fallback')!.textContent ?? '', /missing from this project; the built-in space plays/)
  render({ ...ins, ir: undefined } as Ins, [])
  assert.match(q('conv-ir-fallback')!.textContent ?? '', /No impulse response file is chosen yet/)
})
