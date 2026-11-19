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
  assert.equal(q('music-bpm-a1').textContent, '180 BPM')
  assert.equal(q('music-tempo-conf-a1').dataset.uncertain, 'true', 'low tempo confidence: muted uncertain chip')
  assert.match(q('music-tempo-conf-a1').textContent ?? '', /uncertain 31 %/)
  assert.equal(q('music-key-conf-a1').dataset.uncertain, 'false')
  assert.equal((q('music-key-select-a1') as HTMLSelectElement).value, '7:major')
  assert.deepEqual([0, 1, 2].map((i) => q(`music-chord-a1-${i}`).textContent), ['G', 'C ?', 'No chord ?'], '"no chord" is spelled out; low confidence is marked "?" in a normal button')
  assert.match(q('music-chord-a1-2').title, /^No chord, 2\.00 s to 3\.00 s, uncertain, confidence 0 %$/)
  assert.ok(!q('music-chord-a1-1').className.includes('ghost'), 'low-confidence chord buttons are not ghost buttons')
  const order = (a: string, b: string): number => q(a).compareDocumentPosition(q(b))
  assert.ok(order('music-chords-a1', 'music-key-a1') & 4 && q('music-chords-a1').contains(q('music-key-a1')), 'key picker sits inside the Key & chords group')
  assert.match(q('music-analysis-a1').textContent ?? '', /Detect tempo.*Key & chords/)
  assert.equal((q('music-analyse-a1') as HTMLButtonElement).disabled, true, 'Analyse is disabled while a result is shown')
  assert.match(q('music-analyse-a1').title, /Already analysed/)
  assert.equal((q('music-reset-a1') as HTMLButtonElement).disabled, true)

  await click('music-halve-a1')
  assert.equal(q('music-bpm-a1').textContent, '90 BPM')
  assert.match(q('music-tempo-conf-a1').textContent ?? '', /corrected/)

  await type('music-bpm-input-a1', '91.5')
  await click('music-bpm-set-a1')
  assert.equal(q('music-bpm-a1').textContent, '91.5 BPM')
  await type('music-bpm-input-a1', '5')
  await click('music-bpm-set-a1')
  assert.match(q('music-error-a1').textContent ?? '', /Tempo must be 20 to 400 BPM/)
  assert.equal(q('music-bpm-a1').textContent, '91.5 BPM', 'an invalid tempo is refused before it is sent')

  await pick('music-key-select-a1', 'none')
  assert.equal((q('music-key-select-a1') as HTMLSelectElement).value, 'none')
  assert.equal(q('music-bpm-a1').textContent, '91.5 BPM', 'the key edit keeps the tempo correction')

  await click('music-chord-a1-1')
  assert.equal(q('music-chord-a1-1').getAttribute('aria-pressed'), 'true')
  await pick('music-chord-select-a1', '9:min')
  assert.equal(q('music-chord-a1-1').textContent, 'Am *')
  assert.equal((q('music-key-select-a1') as HTMLSelectElement).value, 'none', 'the chord edit keeps the key correction')
  assert.equal(q('music-chord-a1-1').getAttribute('aria-pressed'), 'true', 'the edited segment stays picked')

  assert.equal((q('music-reset-a1') as HTMLButtonElement).disabled, false)
  await click('music-reset-a1')
  assert.equal(calls.at(-1), 'correct:null', 'Reset to detected sends null')
  assert.equal(q('music-bpm-a1').textContent, '180 BPM')
  assert.equal((q('music-key-select-a1') as HTMLSelectElement).value, '7:major')
  assert.equal(q('music-chord-a1-1').textContent, 'C ?')

  // remounting (another pick, then back) shows the stored result without a new detection
  const detects = calls.filter((c) => c === 'detect').length
  act(() => root.render(h('div')))
  act(() => root.render(h(MusicAnalysisPanel, { id: 'a1' })))
  await flush()
  assert.equal(q('music-bpm-a1').textContent, '180 BPM')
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

test('FIX-R14 cp1/cp2: a real mouse press + click selects a beat, a second click deselects, a drag keeps the moved beat selected; list changes drop the selection', async () => {
  act(() => root.render(h(MusicAnalysisPanel, { id: 'a1' })))
  await flush()
  const strip = q('beat-strip-a1')
  strip.getBoundingClientRect = () => ({ left: 0, top: 0, width: 1000, height: 48, right: 1000, bottom: 48, x: 0, y: 0, toJSON: () => ({}) })
  const send = async (id: string, type: string, x: number, detail = 1): Promise<void> => {
    await act(async () => { q(id).dispatchEvent(new dom.window.MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, detail })) })
    await flush()
  }
  const enabled = (id: string): boolean => !(q(id) as HTMLButtonElement).disabled
  const x1 = Math.round(16000 / 144)
  // Mouse click = pointerdown, pointerup, click on the beat.
  await send('beat-a1-1', 'pointerdown', x1)
  await send('beat-a1-1', 'pointerup', x1)
  await send('beat-a1-1', 'click', x1)
  assert.equal(enabled('beat-bar-start-a1'), true, 'a mouse click leaves the beat selected')
  assert.equal(enabled('beat-delete-a1'), true)
  assert.equal(q('beat-a1-1').getAttribute('aria-pressed'), 'true')
  // A second mouse click deselects.
  await send('beat-a1-1', 'pointerdown', x1)
  await send('beat-a1-1', 'pointerup', x1)
  await send('beat-a1-1', 'click', x1)
  assert.equal(enabled('beat-bar-start-a1'), false, 'a second click deselects')
  // Drag beat 1 to px 150 (21600): pointerdown, pointermove, pointerup, click -> moved and still selected, no beat added.
  await pick('beat-snap-a1', 'off')
  await send('beat-a1-1', 'pointerdown', x1)
  await send('beat-strip-a1', 'pointermove', 150)
  await send('beat-a1-1', 'pointerup', 150)
  await send('beat-a1-1', 'click', 150)
  assert.deepEqual(effective().beats, [0, 21600, 32000], 'moved, nothing added')
  assert.equal(enabled('beat-bar-start-a1'), true, 'the moved beat stays selected after the drag')
  assert.equal(q('beat-a1-1').getAttribute('aria-pressed'), 'true')
  // A drag that ends with its click on the empty strip does not add a beat.
  await send('beat-a1-1', 'pointerdown', 150)
  await send('beat-strip-a1', 'pointermove', 170)
  await send('beat-strip-a1', 'pointerup', 170)
  await send('beat-strip-a1', 'click', 170)
  assert.deepEqual(effective().beats, [0, 24480, 32000], 'moved again, the trailing strip click adds nothing')
  // Keyboard / programmatic click (detail 0) still toggles.
  await click('beat-a1-2')
  assert.equal(q('beat-a1-2').getAttribute('aria-pressed'), 'true')
  // cp2: Undo changes the list -> nothing stays selected.
  await click('beat-undo-a1')
  assert.equal(enabled('beat-bar-start-a1'), false, 'undo drops the selection')
  assert.equal(enabled('beat-delete-a1'), false)
  // Halve on the detected grid (a list change from outside the strip) drops it too.
  await click('music-reset-a1')
  await click('beat-a1-1')
  assert.equal(enabled('beat-delete-a1'), true)
  const before = effective().beats.join(',')
  await click('music-halve-a1')
  assert.notEqual(effective().beats.join(','), before, 'Halve rebuilt the beat list')
  assert.equal(enabled('beat-delete-a1'), false, 'Halve drops the selection')
  await click('music-reset-a1')
  await pick('beat-snap-a1', 'beat')
})

test('FIX-UIREVIEW-1.6.16 cp5: hand-edited beats lock the tempo field + buttons with a reason reachable without hover; Reset unlocks', async () => {
  act(() => root.render(h(MusicAnalysisPanel, { id: 'a1' })))
  await flush()
  const input = (): HTMLInputElement => q('music-bpm-input-a1') as HTMLInputElement
  assert.equal(input().disabled, false, 'detected beats: field enabled')
  assert.equal(input().getAttribute('aria-describedby'), null)
  assert.equal(has('music-tempo-lock-a1'), false)
  await click('beat-a1-0')
  await click('beat-delete-a1')
  assert.equal(input().disabled, true, 'hand-edited beats: the Tempo (BPM) field is disabled')
  const reason = q('music-tempo-lock-a1')
  assert.match(reason.textContent ?? '', /Beats were edited by hand/)
  for (const tid of ['music-bpm-input-a1', 'music-halve-a1', 'music-double-a1', 'music-bpm-set-a1']) {
    const el = q(tid)
    assert.equal((el as HTMLButtonElement | HTMLInputElement).disabled, true, `${tid} disabled`)
    assert.ok((el.getAttribute('aria-describedby') ?? '').split(' ').includes(reason.id), `${tid} is described by the reason`)
  }
  assert.equal(q('music-tempo-conf-a1').textContent, 'from beats', 'the tempo chip says where the tempo comes from')
  await click('music-reset-a1')
  assert.equal(input().disabled, false, 'Reset unlocks the field')
  assert.equal(input().getAttribute('aria-describedby'), null)
  assert.equal(has('music-tempo-lock-a1'), false)
  assert.notEqual(q('music-tempo-conf-a1').textContent, 'from beats')
})

test('FIX-R14 cp4: 360 beats in a 1000 px strip never overlap at the default zoom; every beat is a reachable button', async () => {
  const { BeatOverlay, MIN_BEAT_PX } = await import('../src/renderer/src/components/music/BeatOverlay')
  const len = 180 * SR
  const beats = Array.from({ length: 360 }, (_v, i) => i * 24000)
  const music = { ...effective(), lengthSamples: len, beats, downbeats: beats.filter((_b, i) => i % 4 === 0), onsets: [] }
  act(() => root.render(h(BeatOverlay, { id: 'd1', music, onEdit: () => {}, canUndo: false, onUndo: () => {} })))
  await flush()
  assert.equal(q('beat-zoom-d1').tagName, 'SELECT')
  assert.equal((q('beat-zoom-d1') as HTMLSelectElement).value, '1', 'default zoom is Fit')
  const strip = q('beat-strip-d1')
  const minPx = parseFloat(strip.style.minWidth)
  assert.equal(minPx, 360 * MIN_BEAT_PX)
  const trackPx = Math.max(1000, minPx) // Fit = 100 % of a 1000 px scroller, but never under the minimum
  const lefts = [...strip.querySelectorAll('[data-testid^="beat-d1-"]')].map((b) => (parseFloat((b as HTMLElement).style.left) / 100) * trackPx)
  assert.equal(lefts.length, 360, 'every beat is drawn as a button')
  const minGap = Math.min(...lefts.slice(1).map((l, i) => l - lefts[i]))
  assert.ok(minGap >= 7, `beat buttons (7 px) do not overlap: smallest gap ${minGap.toFixed(1)} px`)
  assert.equal(q('beat-scroll-d1').className, 'beat-scroll', 'the strip scrolls sideways inside its own scroller')
  await pick('beat-zoom-d1', '4')
  assert.equal(q('beat-strip-d1').style.width, '400%')
  act(() => root.render(h('div')))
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
