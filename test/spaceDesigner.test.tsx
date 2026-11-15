// Acoustic Space Designer UI in jsdom: the convolution reverb's saved-space picker, and the "Measure a room…" wizard
// (Level check → Sweep → Result → Save) against a stubbed window.api.audio.space. Save sends ONE "Save space" step that
// adds the source + preset and points the reverb at it.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { createElement as h, act } from 'react'

const dom = new JSDOM('<!doctype html><html lang="en"><head><title>t</title></head><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true })
const g = globalThis as Record<string, unknown>
for (const k of ['window', 'document', 'HTMLElement', 'HTMLSelectElement', 'HTMLInputElement', 'Node', 'KeyboardEvent', 'MouseEvent', 'PointerEvent', 'Event', 'CustomEvent', 'getComputedStyle', 'MutationObserver']) {
  Object.defineProperty(g, k, { value: (dom.window as unknown as Record<string, unknown>)[k], configurable: true, writable: true })
}
Object.defineProperty(g, 'navigator', { value: dom.window.navigator, configurable: true })
g.IS_REACT_ACT_ENVIRONMENT = true

const calls: { op: string; arg: unknown }[] = []
let measureReply: (arg: { seconds: number }) => unknown = () => ({ ok: false, error: 'not set' })
const SAVED_REF = 'C:/data/spaces/' + 'ef'.repeat(32) + '.wav'
;(dom.window as unknown as Record<string, unknown>).api = {
  pickFiles: async () => [],
  audio: {
    playback: { importRefs: async () => null },
    space: {
      measure: async (arg: { seconds: number }) => { calls.push({ op: 'measure', arg }); return measureReply(arg) },
      preview: async (edit: { reverse: boolean }) => { calls.push({ op: 'preview', arg: edit }); return { ok: true, value: edit.reverse ? [0.1, 0.5, 1] : [1, 0.6, 0.3, 0.1] } },
      save: async (req: { name: string }) => { calls.push({ op: 'save', arg: req }); return { ok: true, value: { ref: SAVED_REF, name: 'x.wav', duration: 0.9, channels: 1, sourceRate: 48000, presetName: req.name.trim() || 'Measured space' } } },
      clear: async () => { calls.push({ op: 'clear', arg: null }); return { ok: true } }
    }
  }
}

const { createRoot } = await import('react-dom/client')
const { ConvIrPanel } = await import('../src/renderer/src/components/music/fx/ConvIrPanel')
const { SpaceDesigner, verdictText } = await import('../src/renderer/src/components/music/fx/SpaceDesigner')
const { newInsert } = await import('../src/shared/audioInserts')
const { convIrState } = await import('../src/shared/music/convIr')
const { DEFAULT_SPACE_EDIT, insertWithSpace, insertSpace, sectionSpaces } = await import('../src/shared/music/spacePresets')
const { emptyMusicSection } = await import('../src/shared/music/model')
const { normalizeProject } = await import('../src/shared/montage/migrate')
const { DEFAULT_RENDER_SETTINGS } = await import('../src/shared/types')
const store = await import('../src/renderer/src/store/project')
type Ins = import('../src/shared/audioInserts').MusicInsert
type Preset = import('../src/shared/music/spacePresets').SpacePreset
type Section = import('../src/shared/music/model').MusicSection

const doc = dom.window.document
const host = doc.createElement('div')
doc.body.appendChild(host)
const root = createRoot(host)
after(() => { act(() => root.unmount()); dom.window.close() })
const flush = async (): Promise<void> => { for (let i = 0; i < 6; i++) await act(async () => { await new Promise((r) => setTimeout(r, 0)) }) }
const q = (id: string): HTMLElement | null => doc.body.querySelector(`[data-testid="${id}"]`)
const click = async (id: string): Promise<void> => { await act(async () => { (q(id) as HTMLButtonElement).click() }); await flush() }
async function choose(el: HTMLSelectElement, value: string): Promise<void> {
  await act(async () => {
    Object.getOwnPropertyDescriptor(dom.window.HTMLSelectElement.prototype, 'value')!.set!.call(el, value)
    el.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
  })
  await flush()
}

const SR = 48000
const reverb = (): Ins => ({ ...newInsert('r1', 'convReverb'), params: [1, 0, 100, 100, 0, 0, 0, 0] })
const src = (id: string) => ({ id, ref: `C:/data/spaces/${id}.wav`, name: id, duration: 1.2, channels: 1, sampleRate: SR })
const preset = (id: string, source: string, name: string): Preset => ({ id, name, source, edit: DEFAULT_SPACE_EDIT, origin: 'measured' })

test('picker: saved spaces are listed; choosing one makes the reverb play it; the current one is shown', async () => {
  const sources = [src('s1'), src('s2')]
  const spaces = [preset('p1', 's1', 'Kitchen'), preset('p2', 's2', 'Stairwell')]
  let chosen: Preset | null = null
  act(() => root.render(h(ConvIrPanel, { ins: reverb(), sources, sampleRate: SR, onPick: () => undefined, spaces, onSpace: (p: Preset) => { chosen = p } })))
  const sel = q('conv-ir-space') as HTMLSelectElement
  assert.deepEqual([...sel.options].map((o) => o.textContent), ['Choose a saved space…', 'Kitchen', 'Stairwell'])
  assert.equal(q('conv-ir-measure'), null, 'no chain target: no wizard button')
  await choose(sel, 'p2')
  assert.equal((chosen as Preset | null)?.id, 'p2')
  const playing = insertWithSpace(reverb(), chosen as unknown as Preset)
  assert.deepEqual(convIrState(playing, { sources }), { kind: 'user', source: sources[1] })
  act(() => root.render(h(ConvIrPanel, { ins: playing, sources, sampleRate: SR, onPick: () => undefined, spaces, onSpace: () => undefined })))
  assert.equal((q('conv-ir-space') as HTMLSelectElement).value, 'p2')
  assert.match(q('conv-ir-file')!.textContent ?? '', /s2 · 1\.20 s · mono/)
})

test('picker: a space whose IR file is missing is not offered and the reverb falls back with the existing message', () => {
  const spaces = sectionSpaces({ sources: [], spaces: [preset('p1', 'gone', 'Kitchen')] })
  assert.deepEqual(spaces, [])
  const ins = insertWithSpace(reverb(), preset('p1', 'gone', 'Kitchen'))
  act(() => root.render(h(ConvIrPanel, { ins, sources: [], sampleRate: SR, onPick: () => undefined, spaces, onSpace: () => undefined })))
  assert.equal(q('conv-ir-space'), null, 'no usable space: no picker')
  assert.match(q('conv-ir-fallback')!.textContent ?? '', /missing from this project; the built-in space plays/)
})

test('verdict texts say what to fix', () => {
  assert.match(verdictText({ level: 'none', recordedPeakDb: null }, 2), /input 2/)
  assert.match(verdictText({ level: 'clipping', recordedPeakDb: -0.1 }, 1), /Lower the test level/)
  assert.match(verdictText({ level: 'low', recordedPeakDb: -36 }, 1), /-36\.0 dBFS/)
  assert.match(verdictText({ level: 'ok', recordedPeakDb: -12.3 }, 1), /Good level \(peak -12\.3 dBFS\)/)
})

test('wizard: level check, sweep, result with live preview, Save = one "Save space" step pointing the reverb at the room', async () => {
  const music: Section = { ...emptyMusicSection(), master: { gainDb: 0, inserts: [reverb()] } }
  store.load(normalizeProject({ version: 4, media: [], audio: [], panels: [], seed: 1, render: DEFAULT_RENDER_SETTINGS, music } as never), 'C:/p.montage.json')
  act(() => root.render(h(ConvIrPanel, { ins: reverb(), sources: [], sampleRate: SR, onPick: () => undefined, target: '@master' })))
  await click('conv-ir-measure')
  assert.ok(q('space-step-level'), 'the wizard opens on the level check')
  assert.equal((q('space-next') as HTMLButtonElement).disabled, true, 'Next waits for a usable level')

  measureReply = () => ({ ok: true, value: { level: 'clipping', recordedPeakDb: -0.2, sampleRate: SR, seconds: 0.5, latencyMs: 3, overview: [1] } })
  await click('space-check')
  assert.equal(q('space-verdict')!.dataset['level'], 'clipping')
  assert.equal((q('space-next') as HTMLButtonElement).disabled, true)
  await choose(q('space-level') as HTMLSelectElement, '-18')
  await choose(q('space-input') as HTMLSelectElement, '2')
  measureReply = () => ({ ok: true, value: { level: 'ok', recordedPeakDb: -14.2, sampleRate: SR, seconds: 0.5, latencyMs: 3, overview: [1] } })
  await click('space-check')
  const check = calls.filter((c) => c.op === 'measure').at(-1)!.arg as Record<string, number>
  assert.equal(check['seconds'], 1, 'the level check plays a 1 s sweep')
  assert.equal(check['inputChannel'], 2)
  assert.ok(Math.abs(check['level']! - Math.pow(10, -18 / 20)) < 1e-9, 'chosen level, linear')
  assert.match(q('space-verdict')!.textContent ?? '', /Good level/)
  await click('space-next')

  assert.ok(q('space-step-sweep'))
  measureReply = (a) => ({ ok: true, value: { level: 'ok', recordedPeakDb: -10, sampleRate: SR, seconds: 0.9, latencyMs: 3, overview: a.seconds === 6 ? [1, 0.6, 0.3, 0.1] : [] } })
  await click('space-sweep')
  assert.equal((calls.filter((c) => c.op === 'measure').at(-1)!.arg as { seconds: number }).seconds, 6, 'default sweep 6 s')
  assert.ok(q('space-step-result'))
  assert.equal(q('space-overview')!.children.length, 4)

  await act(async () => { (q('space-reverse') as HTMLInputElement).click() })
  await act(async () => { await new Promise((r) => setTimeout(r, 200)) })
  await flush()
  const prev = calls.filter((c) => c.op === 'preview').at(-1)!.arg as { reverse: boolean }
  assert.equal(prev.reverse, true, 'the edit goes to main for a live preview')
  assert.equal(q('space-overview')!.children.length, 3, 'the preview overview is shown')

  const name = q('space-name') as HTMLInputElement
  await act(async () => {
    Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, 'value')!.set!.call(name, 'Garage')
    name.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
  })
  await click('space-save')
  const req = calls.filter((c) => c.op === 'save').at(-1)!.arg as { name: string; edit: { reverse: boolean } }
  assert.equal(req.name, 'Garage')
  assert.equal(req.edit.reverse, true)
  assert.equal(q('space-step-result'), null, 'the wizard closes after saving')
  assert.equal(store.scopedUndoLabel('music'), 'Save space')
  const sec = store.getState().project.music as Section
  const spaces = sectionSpaces(sec)
  assert.deepEqual(spaces.map((p) => [p.name, p.origin, p.edit.reverse]), [['Garage', 'measured', true]])
  assert.equal(sec.sources!.find((s) => s.id === spaces[0]!.source)!.ref, SAVED_REF)
  assert.equal(insertSpace(sec.master.inserts![0]!, spaces)?.name, 'Garage', 'the reverb plays the new space')
  assert.equal(store.undoScope('music'), true)
  assert.equal(sectionSpaces(store.getState().project.music as Section).length, 0, 'one undo removes it all')
})

test('wizard: Cancel while measuring ignores the result and drops it in main; closing without saving drops it too', async () => {
  act(() => root.render(h(SpaceDesigner, { onClose: () => undefined })))
  let release: (v: unknown) => void = () => undefined
  measureReply = () => ({ ok: true, value: { level: 'ok', recordedPeakDb: -12, sampleRate: SR, seconds: 0.5, latencyMs: 3, overview: [1] } })
  await click('space-check')
  await click('space-next')
  measureReply = () => new Promise((r) => { release = r })
  await act(async () => { (q('space-sweep') as HTMLButtonElement).click() })
  assert.ok(q('space-cancel'), 'Cancel is offered while measuring')
  const clears = calls.filter((c) => c.op === 'clear').length
  await click('space-cancel')
  assert.equal(calls.filter((c) => c.op === 'clear').length, clears + 1)
  release({ ok: true, value: { level: 'ok', recordedPeakDb: -12, sampleRate: SR, seconds: 1, latencyMs: 3, overview: [1, 1] } })
  await flush()
  assert.equal(q('space-step-result'), null, 'a cancelled sweep never shows a result')
  assert.equal(calls.filter((c) => c.op === 'clear').length, clears + 2, 'the late result is dropped in main as well')
  act(() => root.render(h('div')))
  await flush()
  assert.equal(calls.filter((c) => c.op === 'clear').length, clears + 3, 'closing without saving drops the measurement')
})

const footer = (): string[] => [...doc.body.querySelectorAll('.space-designer .ui-dialog-actions button')].map((b) => b.textContent ?? '')
const escape = async (el: Element): Promise<void> => {
  await act(async () => { el.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })) })
  await flush()
}

test('wizard footer: same secondary logic every step (extra, Cancel or Cancel measuring, primary)', async () => {
  let closed = 0
  act(() => root.render(h(SpaceDesigner, { onClose: () => { closed++ } })))
  assert.deepEqual(footer(), ['Cancel', 'Next'])
  measureReply = () => ({ ok: true, value: { level: 'ok', recordedPeakDb: -12, sampleRate: SR, seconds: 0.5, latencyMs: 3, overview: [1] } })
  await click('space-check')
  assert.match(q('space-verdict')!.className, /fx-notice/, 'the verdict is a status line')
  assert.doesNotMatch(q('space-verdict')!.textContent ?? '', /\.$/)
  await click('space-next')
  assert.deepEqual(footer(), ['Back', 'Cancel', 'Start measuring'])
  let release: (v: unknown) => void = () => undefined
  measureReply = () => new Promise((r) => { release = r })
  await act(async () => { (q('space-sweep') as HTMLButtonElement).click() })
  assert.deepEqual(footer(), ['Back', 'Cancel measuring', 'Start measuring'])
  release({ ok: true, value: { level: 'ok', recordedPeakDb: -10, sampleRate: SR, seconds: 0.9, latencyMs: 3, overview: [1, 0.5] } })
  await flush()
  assert.ok(q('space-step-result'))
  assert.deepEqual(footer(), ['Measure again', 'Cancel', 'Save space'])
  const length = [...doc.body.querySelectorAll('.space-grid .ui-slider')].find((s) => /Length/.test(s.textContent ?? ''))!
  assert.equal(length.querySelector('label')!.textContent, 'Length (ms)')
  assert.equal(length.querySelector('input')!.getAttribute('aria-valuetext'), 'All', 'length 0 reads "All"')
  assert.equal(closed, 0)
  act(() => root.render(h('div')))
  await flush()
})

test('wizard: closing an unsaved result asks first; Keep editing keeps it, Discard drops it', async () => {
  let closed = 0
  const opener = doc.createElement('button')
  doc.body.appendChild(opener)
  opener.focus()
  act(() => root.render(h(SpaceDesigner, { onClose: () => { closed++; act(() => root.render(h('div'))) } })))
  measureReply = () => ({ ok: true, value: { level: 'ok', recordedPeakDb: -12, sampleRate: SR, seconds: 0.5, latencyMs: 3, overview: [1] } })
  await click('space-check')
  await click('space-next')
  measureReply = () => ({ ok: true, value: { level: 'ok', recordedPeakDb: -10, sampleRate: SR, seconds: 0.9, latencyMs: 3, overview: [1, 0.5] } })
  await click('space-sweep')
  assert.ok(q('space-step-result'))
  const clears = calls.filter((c) => c.op === 'clear').length

  // Cancel → confirm with Keep editing focused; Keep editing keeps the result
  await click('space-close')
  assert.ok(q('space-discard'), 'Cancel on an unsaved result asks to discard')
  assert.equal(doc.activeElement, q('space-keep'), 'Keep editing is the default focus')
  await click('space-keep')
  assert.equal(q('space-discard'), null)
  assert.ok(q('space-step-result'), 'the result is still there')
  assert.equal(closed, 0)
  assert.equal(calls.filter((c) => c.op === 'clear').length, clears, 'nothing dropped in main')

  // Escape on the wizard asks too; Escape on the question keeps editing
  await escape(doc.body.querySelector('.space-designer')!)
  assert.ok(q('space-discard'), 'Escape on Result asks to discard')
  await escape(q('space-keep')!)
  assert.equal(q('space-discard'), null)
  assert.ok(q('space-step-result'))
  assert.equal(closed, 0)

  // × → Discard closes and drops the measurement; focus goes back to the opener
  await act(async () => { (doc.body.querySelector('.space-designer .ui-dialog-x') as HTMLButtonElement).click() })
  await flush()
  await click('space-discard')
  assert.equal(closed, 1)
  assert.equal(q('space-step-result'), null)
  assert.equal(calls.filter((c) => c.op === 'clear').length, clears + 1, 'the measurement is dropped only after Discard')
  assert.equal(doc.activeElement, opener, 'focus returns to the button that opened the wizard')
  opener.remove()
})

test('wizard keyboard: Tab order follows the footer order; Escape before a result closes at once', async () => {
  let closed = 0
  act(() => root.render(h(SpaceDesigner, { onClose: () => { closed++ } })))
  const box = doc.body.querySelector('.space-designer')!
  const order = [...box.querySelectorAll<HTMLElement>('button:not(:disabled), select:not(:disabled), input:not(:disabled)')].map((e) => e.dataset['testid'] ?? e.getAttribute('aria-label') ?? e.textContent)
  assert.deepEqual(order, ['space-level', 'space-input', 'space-check', 'space-close', 'Close'], 'fields, then the footer left to right, × last')
  await escape(box)
  assert.equal(closed, 1, 'nothing to lose on the level step: Escape closes')
  act(() => root.render(h('div')))
  await flush()
})
