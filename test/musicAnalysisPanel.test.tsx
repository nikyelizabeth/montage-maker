// NF-6 UI cp1: the "Detect tempo" / "Key & chords" panel drives detect -> correct -> reset against a fake api that uses the
// real store logic (effectiveMusic / validateCorrection), and the Ctrl K command runs the same detection.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { createElement as h, act } from 'react'

const dom = new JSDOM('<!doctype html><html lang="en"><head><title>t</title></head><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true })
const g = globalThis as Record<string, unknown>
for (const k of ['window', 'document', 'HTMLElement', 'HTMLInputElement', 'HTMLSelectElement', 'Node', 'KeyboardEvent', 'MouseEvent', 'PointerEvent', 'Event', 'CustomEvent', 'getComputedStyle', 'MutationObserver']) {
  Object.defineProperty(g, k, { value: (dom.window as unknown as Record<string, unknown>)[k], configurable: true, writable: true })
}
Object.defineProperty(g, 'navigator', { value: dom.window.navigator, configurable: true })
g.IS_REACT_ACT_ENVIRONMENT = true

const store = await import('../src/shared/music/musicAnalysisStore')
const { createMusicStore, storeDetection, storedDetection, effectiveMusic, setCorrection, storedCorrection, validateCorrection } = store
type MusicDetection = import('../src/shared/music/musicDetect').MusicDetection

const SR = 48000
const ref = { contentHash: 'd'.repeat(64), sampleRate: SR, protected: false }
const detection: MusicDetection = {
  sampleRate: SR,
  tempo: { bpm: 180, confidence: 0.31, beats: [0, 16000, 32000] },
  key: { tonic: 7, mode: 'major', confidence: 0.92 },
  chords: [
    { startSample: 0, endSample: 48000, root: 7, quality: 'maj', confidence: 0.9 },
    { startSample: 48000, endSample: 96000, root: 0, quality: 'maj', confidence: 0.3 },
    { startSample: 96000, endSample: 144000, root: null, quality: null, confidence: 0 }
  ]
}
const ms = createMusicStore()
const calls: string[] = []
const effective = () => effectiveMusic(storedDetection(ms, ref)!, storedCorrection(ms, ref))
;(dom.window as unknown as Record<string, unknown>).api = {
  library: {
    musicStored: async () => { calls.push('stored'); return storedDetection(ms, ref) ? effective() : null },
    musicDetect: async () => { calls.push('detect'); if (!storedDetection(ms, ref)) storeDetection(ms, ref, detection, 144000); return { ok: true, music: effective() } },
    musicCorrect: async (_id: string, c: unknown) => {
      calls.push(`correct:${JSON.stringify(c)}`)
      try { setCorrection(ms, ref, c === null ? null : validateCorrection(c)) } catch (e) { return { ok: false, error: (e as Error).message } }
      return { ok: true, music: effective() }
    }
  }
}

const { createRoot } = await import('react-dom/client')
const { MusicAnalysisPanel } = await import('../src/renderer/src/components/music/MusicAnalysisPanel')
const { runCommand } = await import('../src/renderer/src/store/commands')
const { COMMANDS } = await import('../src/shared/commands')

const doc = dom.window.document
const host = doc.createElement('div')
doc.body.appendChild(host)
const root = createRoot(host)
after(() => { act(() => root.unmount()); dom.window.close() })
const q = (id: string): HTMLElement => { const e = host.querySelector(`[data-testid="${id}"]`); assert.ok(e, id); return e as HTMLElement }
const has = (id: string): boolean => !!host.querySelector(`[data-testid="${id}"]`)
const flush = async (): Promise<void> => { for (let i = 0; i < 4; i++) await act(async () => { await new Promise((r) => setTimeout(r, 0)) }) }
const click = async (id: string): Promise<void> => { await act(async () => { q(id).click() }); await flush() }
const pick = async (id: string, value: string): Promise<void> => {
  const el = q(id) as HTMLSelectElement
  await act(async () => { el.value = value; el.dispatchEvent(new dom.window.Event('change', { bubbles: true })) })
  await flush()
}
const type = async (id: string, value: string): Promise<void> => {
  const el = q(id) as HTMLInputElement
  const setter = Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, 'value')!.set!
  await act(async () => { setter.call(el, value); el.dispatchEvent(new dom.window.Event('input', { bubbles: true })) })
  await flush()
}

test('library.analyseMusic is in the shared registry (Ctrl K) with the neutral names', () => {
  const c = COMMANDS.find((x) => x.id === 'library.analyseMusic')
  assert.ok(c)
  assert.equal(c.label, 'Detect tempo and Key & chords')
  assert.ok(c.needs?.includes('unlocked'))
})

test('detect -> correct (halve, typed bpm, no key, chord) -> reset', async () => {
  act(() => root.render(h(MusicAnalysisPanel, { id: 'a1' })))
  await flush()
  assert.ok(has('music-none-a1'), 'not analysed yet: one short line')
  assert.equal(has('music-bpm-a1'), false)

  // Ctrl K command runs the same detection as the button
  let ran = false
  await act(async () => { ran = await runCommand('library.analyseMusic') })
  await flush()
  assert.equal(ran, true)
  assert.ok(calls.includes('detect'))
  assert.equal(q('music-bpm-a1').textContent, '180 bpm')
  assert.equal(q('music-tempo-conf-a1').dataset.uncertain, 'true', 'low tempo confidence: muted uncertain chip')
  assert.match(q('music-tempo-conf-a1').textContent ?? '', /uncertain 31 %/)
  assert.equal(q('music-key-conf-a1').dataset.uncertain, 'false')
  assert.equal((q('music-key-select-a1') as HTMLSelectElement).value, '7:major')
  assert.deepEqual([0, 1, 2].map((i) => q(`music-chord-a1-${i}`).textContent), ['G', 'C', 'N'], '"no chord" shows as N')
  assert.equal((q('music-reset-a1') as HTMLButtonElement).disabled, true)

  await click('music-halve-a1')
  assert.equal(q('music-bpm-a1').textContent, '90 bpm')
  assert.match(q('music-tempo-conf-a1').textContent ?? '', /corrected/)

  await type('music-bpm-input-a1', '91.5')
  await click('music-bpm-set-a1')
  assert.equal(q('music-bpm-a1').textContent, '91.5 bpm')
  await type('music-bpm-input-a1', '5')
  await click('music-bpm-set-a1')
  assert.match(q('music-error-a1').textContent ?? '', /Tempo must be 20 to 400 bpm/)
  assert.equal(q('music-bpm-a1').textContent, '91.5 bpm', 'an invalid tempo is refused before it is sent')

  await pick('music-key-select-a1', 'none')
  assert.equal((q('music-key-select-a1') as HTMLSelectElement).value, 'none')
  assert.equal(q('music-bpm-a1').textContent, '91.5 bpm', 'the key edit keeps the tempo correction')

  await click('music-chord-a1-1')
  assert.equal(q('music-chord-a1-1').getAttribute('aria-pressed'), 'true')
  await pick('music-chord-select-a1', '9:min')
  assert.equal(q('music-chord-a1-1').textContent, 'Am *')
  assert.equal((q('music-key-select-a1') as HTMLSelectElement).value, 'none', 'the chord edit keeps the key correction')
  assert.equal(q('music-chord-a1-1').getAttribute('aria-pressed'), 'true', 'the edited segment stays picked')

  assert.equal((q('music-reset-a1') as HTMLButtonElement).disabled, false)
  await click('music-reset-a1')
  assert.equal(calls.at(-1), 'correct:null', 'Reset to detected sends null')
  assert.equal(q('music-bpm-a1').textContent, '180 bpm')
  assert.equal((q('music-key-select-a1') as HTMLSelectElement).value, '7:major')
  assert.equal(q('music-chord-a1-1').textContent, 'C')

  // remounting (another pick, then back) shows the stored result without a new detection
  const detects = calls.filter((c) => c === 'detect').length
  act(() => root.render(h('div')))
  act(() => root.render(h(MusicAnalysisPanel, { id: 'a1' })))
  await flush()
  assert.equal(q('music-bpm-a1').textContent, '180 bpm')
  assert.equal(calls.filter((c) => c === 'detect').length, detects)
})

test('R14-beats overlay: add / move / bar start / delete / snap, one undo each, reset', async () => {
  act(() => root.render(h(MusicAnalysisPanel, { id: 'a1' })))
  await flush()
  assert.deepEqual([0, 1, 2].map((i) => has(`beat-a1-${i}`)), [true, true, true])
  assert.equal(has('beat-a1-3'), false)
  assert.equal((q('beat-undo-a1') as HTMLButtonElement).disabled, true)
  // The strip is 1000 px wide for 144000 samples (144 samples per px).
  const strip = q('beat-strip-a1')
  strip.getBoundingClientRect = () => ({ left: 0, top: 0, width: 1000, height: 48, right: 1000, bottom: 48, x: 0, y: 0, toJSON: () => ({}) })
  const stripClick = async (x: number): Promise<void> => {
    await act(async () => { strip.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, clientX: x })) })
    await flush()
  }
  const mouse = async (id: string, type: string, x: number): Promise<void> => {
    await act(async () => { q(id).dispatchEvent(new dom.window.MouseEvent(type, { bubbles: true, clientX: x })) })
    await flush()
  }
  // Add (snap Beat, far from any beat: unsnapped 72000).
  await stripClick(500)
  assert.deepEqual(effective().beats, [0, 16000, 32000, 72000])
  assert.equal((q('beat-undo-a1') as HTMLButtonElement).disabled, false)
  // Snap: a click 5 px (720 samples) from the beat at 16000 lands on it, which is a duplicate -> no new beat.
  const n = calls.length
  await stripClick(Math.round(16000 / 144) + 5)
  assert.equal(calls.length, n, 'a snapped duplicate changes nothing and sends nothing')
  // Snap off: the exact position is kept.
  await pick('beat-snap-a1', 'off')
  await stripClick(250)
  assert.deepEqual(effective().beats, [0, 16000, 32000, 36000, 72000])
  // Move the beat at 36000 (index 3) to px 300 = 43200 by dragging.
  await mouse('beat-a1-3', 'pointerdown', 250)
  await mouse('beat-strip-a1', 'pointermove', 300)
  await mouse('beat-strip-a1', 'pointerup', 300)
  assert.deepEqual(effective().beats, [0, 16000, 32000, 43200, 72000])
  // Bar start at index 1 (beats per bar 4 -> bars at 16000 and beyond).
  await click('beat-a1-1')
  await click('beat-bar-start-a1')
  assert.deepEqual(effective().downbeats, [16000])
  // Delete beat index 2.
  await click('beat-a1-2')
  await click('beat-delete-a1')
  assert.deepEqual(effective().beats, [0, 16000, 43200, 72000])
  assert.ok(has('beat-edited-a1'))
  // Four edits plus the add = five undo steps; undo walks back one at a time.
  await click('beat-undo-a1')
  assert.deepEqual(effective().beats, [0, 16000, 32000, 43200, 72000])
  await runCommandAct('library.beatsUndo')
  assert.deepEqual(effective().downbeats, [0, 16000, 32000, 43200, 72000].filter((_b, i) => i % 4 === 0), 'bar start undone')
  await click('beat-undo-a1')
  await click('beat-undo-a1')
  await click('beat-undo-a1')
  assert.deepEqual(effective().beats, [0, 16000, 32000])
  assert.equal((q('beat-undo-a1') as HTMLButtonElement).disabled, true)
  // Reset clears every beat edit.
  await click('beat-a1-0')
  await click('beat-delete-a1')
  assert.deepEqual(effective().beats, [16000, 32000])
  await click('music-reset-a1')
  assert.deepEqual(effective().beats, [0, 16000, 32000])
  assert.equal((q('beat-undo-a1') as HTMLButtonElement).disabled, true, 'reset empties the beat undo stack')
})

async function runCommandAct(id: string): Promise<void> {
  await act(async () => { await runCommand(id) })
  await flush()
}

test('the command is unbound when no sample panel is on screen', async () => {
  act(() => root.render(h('div')))
  let ran = true
  await act(async () => { ran = await runCommand('library.analyseMusic') })
  assert.equal(ran, false)
})
