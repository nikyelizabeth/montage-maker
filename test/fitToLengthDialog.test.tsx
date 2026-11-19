// R14 Fit to length UI: the dialog lists the planner's variations (label, length, ending), nudges joins by whole beats,
// applies through the caller in one step and shows errors; the store paths (Music Studio clip, Quick montage soundtrack)
// apply as ONE undo step "Fit to length", and a preview + cancel leaves the project exactly as it was.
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
g.requestAnimationFrame = (f: () => void) => setTimeout(f, 0)
g.cancelAnimationFrame = (id: ReturnType<typeof setTimeout>) => clearTimeout(id)
const RO = class { observe(): void {} disconnect(): void {} }
;(dom.window as unknown as Record<string, unknown>).ResizeObserver = RO
Object.defineProperty(g, 'ResizeObserver', { value: RO, configurable: true, writable: true })

const { planFitRequest, validateFitRequest } = await import('../src/shared/music/fitToLengthRequest')
type EffectiveMusic = import('../src/shared/music/musicAnalysisStore').EffectiveMusic
type FitPlan = import('../src/shared/music/fitToLength').FitPlan

// A 44.1 kHz Library song (same layout as fitToLength.test.ts): 16000-sample bars, chords C C F C F C per 4-bar phrase.
const IR = 44100
const BAR = 16000
const PICKUP = 2000
const LEN = PICKUP + 24 * BAR + 8000
const ROOTS = [0, 0, 5, 0, 5, 0]
const downbeats = Array.from({ length: 24 }, (_, k) => PICKUP + k * BAR)
const beats = Array.from({ length: 96 }, (_, k) => PICKUP + k * (BAR / 4))
const chords = ROOTS.map((root, p) => ({ startSample: p === 0 ? 0 : PICKUP + p * 4 * BAR, endSample: p === 5 ? LEN : PICKUP + (p + 1) * 4 * BAR, root, quality: 'maj' as const, confidence: 0.9, corrected: false }))
const x = new Float32Array(LEN)
{
  let ph = 0
  for (let n = 0; n < LEN; n++) {
    const c = chords.find((s) => n >= s.startSample && n < s.endSample)!
    x[n] = 0.3 * Math.sin(ph) + (n % 4000 < 20 ? 0.5 : 0)
    ph += (2 * Math.PI * 261.63 * Math.pow(2, c.root / 12)) / IR
  }
}
const music: EffectiveMusic = {
  sampleRate: IR, lengthSamples: LEN, bpm: 120, tempoConfidence: 0.9, beats, onsets: [], downbeats, beatsPerBar: 4, downbeatConfidence: 0.9,
  key: null, chords, corrected: { tempo: false, key: false, chords: false, beats: false, downbeats: false }
}
const REF = 'C:\\Songs\\song.wav'
const fitCalls: unknown[] = []
let analysed = false
;(dom.window as unknown as Record<string, unknown>).api = {
  library: {
    musicStored: async () => (analysed ? music : null),
    musicFit: async (_id: string, req: unknown) => {
      fitCalls.push(req)
      analysed = true
      try {
        return planFitRequest(music, x, validateFitRequest(req))
      } catch (e) {
        return { ok: false, error: (e as Error).message }
      }
    },
    snapshot: async () => ({ assets: [{ id: 'lib1', src: REF, kind: 'audio', name: 'song.wav' }], folders: [], collections: [] })
  }
}

const { createRoot } = await import('react-dom/client')
const store = await import('../src/renderer/src/store/project')
const { refreshLibrary } = await import('../src/renderer/src/store/library')
const fit = await import('../src/renderer/src/store/fitToLength')
const { FitToLengthDialog } = await import('../src/renderer/src/components/music/FitToLengthDialog')
const { applyMusicCommand, emptyMusicSection } = await import('../src/shared/music/model')
const { DEFAULT_RENDER_SETTINGS } = await import('../src/shared/types')
type Section = import('../src/shared/music/model').MusicSection
type Project = import('../src/shared/types').Project

const doc = dom.window.document
const host = doc.createElement('div')
doc.body.appendChild(host)
const root = createRoot(host)
after(() => { act(() => root.unmount()); dom.window.close() })
const q = (id: string): HTMLElement => { const e = doc.querySelector(`[data-testid="${id}"]`); assert.ok(e, id); return e as HTMLElement }
const has = (id: string): boolean => !!doc.querySelector(`[data-testid="${id}"]`)
const flush = async (): Promise<void> => { for (let i = 0; i < 6; i++) await act(async () => { await new Promise((r) => setTimeout(r, 0)) }) }
const click = async (id: string): Promise<void> => { await act(async () => { q(id).click() }); await flush() }
const type = async (id: string, value: string): Promise<void> => {
  const el = q(id) as HTMLInputElement
  const setter = Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, 'value')!.set!
  await act(async () => { setter.call(el, value); el.dispatchEvent(new dom.window.Event('input', { bubbles: true })) })
  await flush()
}

const TARGET = (LEN - 8 * BAR) / IR

test('text helpers: m:ss parsing and formatting, endings', () => {
  assert.equal(fit.parseFitLength('2:05'), 125)
  assert.equal(fit.parseFitLength('1:02:05'), 3725)
  assert.equal(fit.parseFitLength('95.5'), 95.5)
  assert.equal(fit.parseFitLength('2:75'), null)
  assert.equal(fit.parseFitLength('0.2'), null)
  assert.equal(fit.parseFitLength('abc'), null)
  assert.equal(fit.formatFitLength(125), '2:05')
  assert.equal(fit.formatFitLength(3725.5), '1:02:05.5')
})

test('dialog: find lists variations with label, length and ending; nudge enables/disables; Apply calls the apply once; errors shown', async () => {
  const applied: FitPlan[] = []
  let refuse: string | null = null
  const closed: number[] = []
  await act(async () => {
    root.render(h(FitToLengthDialog, { libraryId: 'lib1', subject: 'song.wav', onApply: (p: FitPlan) => { applied.push(p); return refuse }, onClose: () => closed.push(1) }))
  })
  await flush()
  assert.equal((q('fit-find') as HTMLButtonElement).disabled, true, 'no target yet')
  await type('fit-target-input', '2:99')
  assert.match(q('fit-dialog').textContent ?? '', /Type a length like 2:05/)
  await type('fit-target-input', TARGET.toFixed(3))
  assert.equal((q('fit-find') as HTMLButtonElement).disabled, false)
  await click('fit-find')
  assert.equal(fitCalls.length, 1)
  assert.deepEqual(Object.keys(fitCalls[0] as object).sort(), ['count', 'targetSeconds'])
  const n = doc.querySelectorAll('[data-testid^="fit-variation-"]').length
  assert.ok(n >= 2 && n <= 4, `variations ${n}`)
  const first = q('fit-variation-0')
  assert.equal(first.getAttribute('aria-pressed'), 'true')
  assert.match(first.textContent ?? '', /1 cut/)
  assert.match(first.textContent ?? '', /Ends exactly/)
  assert.match(first.textContent ?? '', /0:0[56]/)
  // The bar strip appears once the song is analysed.
  assert.ok(has('fit-strip'))
  // Nudge: one join; moving it a beat later is allowed on a steady grid.
  assert.ok(has('fit-seam-0'))
  const before = q('fit-seam-0').textContent
  assert.equal((q('fit-nudge-fwd-0') as HTMLButtonElement).disabled, false)
  await click('fit-nudge-fwd-0')
  assert.notEqual(q('fit-seam-0').textContent, before)
  // Apply refused: the reason shows and the dialog stays.
  refuse = 'That clip is no longer in the project.'
  await click('fit-apply')
  assert.equal(applied.length, 1)
  assert.match(q('fit-error').textContent ?? '', /no longer/)
  assert.equal(closed.length, 0)
  refuse = null
  await click('fit-apply')
  assert.equal(applied.length, 2)
  assert.equal(closed.length, 1)
  assert.equal(applied[1].seams.length, 1)
  await act(async () => root.render(h('div')))
})

test('card wording states the result at the target (exact, fade with song length, silence)', () => {
  const base = { sampleRate: 1000, sourceLength: 60000, seams: [], crossfade: 10, label: 'x', phraseBars: 4 }
  assert.equal(fit.fitVariationDetail({ ...base, targetSamples: 40000, planLength: 40000, ending: 'exact' } as unknown as FitPlan), '0:40 · Ends exactly')
  assert.equal(fit.fitVariationDetail({ ...base, targetSamples: 32000, planLength: 40000, ending: 'fade' } as unknown as FitPlan), '0:32 · Fades out (song 0:40)')
  assert.equal(fit.fitVariationDetail({ ...base, targetSamples: 32000, planLength: 24000, ending: 'silence' } as unknown as FitPlan), '0:24 · 8.0 s silence')
})

test('dialog: the bar strip is keyboard-usable (move, Shift-extend, Enter keeps, Delete removes) and shows bar labels + join ranges', async () => {
  await act(async () => {
    root.render(h(FitToLengthDialog, { libraryId: 'lib1', subject: 's', initialTarget: TARGET, onApply: () => null, onClose: () => {} }))
  })
  await flush()
  await click('fit-find')
  assert.ok(has('fit-strip'))
  assert.equal(q('fit-strip').getAttribute('role'), 'listbox')
  // Bar numbers + times every 4 bars.
  assert.match(q('fit-ruler').textContent ?? '', /^1 · 0:00.*5 · /)
  // The join's left-out range is shaded and the cells say their bar and time.
  assert.ok(has('fit-join-range-0'))
  assert.match(q('fit-bar-2').getAttribute('aria-label') ?? '', /^Bar 3, 0:0\d/)
  // Only one cell is in the tab order.
  assert.equal(doc.querySelectorAll('[data-testid^="fit-bar-"][tabindex="0"]').length, 1)
  const key = async (k: string, shiftKey = false): Promise<void> => {
    await act(async () => { (doc.activeElement as HTMLElement).dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: k, shiftKey, bubbles: true, cancelable: true })) })
    await flush()
  }
  await act(async () => { q('fit-bar-0').focus() })
  await key('ArrowRight')
  await key('ArrowRight')
  assert.equal(doc.activeElement, q('fit-bar-2'), 'arrows move the focus')
  await key('ArrowRight', true)
  await key('ArrowRight', true)
  assert.ok(q('fit-bar-3').classList.contains('is-range'))
  await key('Enter')
  assert.ok(has('fit-pin-0'), 'Enter keeps the extended range')
  for (const i of [2, 3, 4]) assert.equal(q(`fit-bar-${i}`).getAttribute('aria-selected'), 'true', `bar ${i} kept`)
  assert.equal(q('fit-bar-5').getAttribute('aria-selected'), 'false')
  assert.match(q('fit-bar-4').getAttribute('aria-label') ?? '', /kept$/)
  await click('fit-find')
  const pins = (fitCalls.at(-1) as { pins?: { start: number; end: number }[] }).pins
  assert.equal(pins?.length, 1)
  assert.ok(Math.abs(pins![0].start - (PICKUP + 2 * BAR) / IR) < 1e-6 && Math.abs(pins![0].end - (PICKUP + 5 * BAR) / IR) < 1e-6, JSON.stringify(pins))
  await act(async () => { q('fit-bar-3').focus() })
  await key('Delete')
  assert.ok(!has('fit-pin-0'), 'Delete removes the kept part')
  // Space on a single bar keeps it; Space again un-keeps it.
  await key(' ')
  assert.ok(has('fit-pin-0'))
  await key(' ')
  assert.ok(!has('fit-pin-0'))
  await act(async () => root.render(h('div')))
})

test('dialog: a target out of range shows the planner error; video target sends the video length', async () => {
  await act(async () => {
    root.render(h(FitToLengthDialog, { libraryId: 'lib1', subject: 's', videoSeconds: 7.5, onApply: () => null, onClose: () => {} }))
  })
  await flush()
  assert.equal(q('fit-target-video').getAttribute('aria-selected'), 'true')
  assert.match(q('fit-target-value').textContent ?? '', /0:07\.5/)
  await click('fit-find')
  assert.equal((fitCalls.at(-1) as { targetSeconds: number }).targetSeconds, 7.5)
  assert.ok(has('fit-variations'))
  await click('fit-target-typed')
  await type('fit-target-input', '9999:00')
  assert.equal((q('fit-find') as HTMLButtonElement).disabled, true)
  await act(async () => root.render(h('div')))
})

function project(): Project {
  let s: Section = { ...emptyMusicSection(48000), sources: [{ id: 's1', ref: REF, name: 'song.wav', duration: LEN / IR, channels: 1, sampleRate: IR }] } as Section
  const clipLen = Math.round((LEN / IR) * 48000)
  for (const c of [
    { op: 'addTrack', id: 't1', name: 'Song' },
    { op: 'addClip', trackId: 't1', clip: { id: 'c1', media: { kind: 'music', id: 's1' }, sourceStart: 0, length: clipLen, start: 48000, fadeIn: 480 } }
  ]) {
    const r = applyMusicCommand(s, c as never)
    assert.ok(r.ok, r.ok ? '' : r.reason)
    if (r.ok) s = r.section
  }
  const p = store.emptyProject({ ...DEFAULT_RENDER_SETTINGS, layout: 1 } as never) as Project
  return { ...p, music: s, audio: [{ id: 'a1', path: REF, name: 'song.wav', duration: LEN / IR, assetId: 'lib1' }] as never, arrangement: { ...p.arrangement, music: [{ id: 'm0', sourceId: 'a1', in: 0, duration: LEN / IR }] } } as Project
}

/** Loads the project and lets the store settle its derived fields (as any first edit would), without a history step. */
function loadSettled(): Project {
  act(() => store.load(project(), null))
  store.edit('settle', () => {}, { record: false, keepHistory: true, silent: true })
  return store.getState().project
}

async function plan(): Promise<FitPlan> {
  const r = planFitRequest(music, x, validateFitRequest({ targetSeconds: TARGET }))
  assert.ok(r.ok)
  return r.plans[0]
}

test('store, Music Studio: target from the Library item; preview + cancel restores exactly; Apply is one undo step', async () => {
  await refreshLibrary()
  const before = loadSettled()
  const t = fit.fitClipTarget(before, 'c1')
  assert.ok(!('reason' in t), 'reason' in t ? t.reason : '')
  assert.equal(t.libraryId, 'lib1')
  assert.equal(t.from, 0)
  assert.ok(Math.abs(t.to - LEN / IR) < 1e-4)
  const p = await plan()
  const labelBefore = store.getState().undoLabel
  assert.equal(fit.beginClipFitPreview('c1', p), null)
  const during = store.getState().project.music as Section
  assert.ok((during.tracks[0].clips ?? []).length >= 2, 'preview shows the pieces')
  assert.equal(store.getState().undoLabel, labelBefore, 'preview makes no undo step')
  fit.endFitPreview()
  assert.equal(store.getState().project.music, before.music, 'cancel puts back the very same section')
  assert.deepEqual(store.getState().project, before)
  assert.equal(store.getState().undoLabel, labelBefore)
  // Apply: one step, undo brings the clip back.
  assert.equal(fit.applyClipFit('c1', p), null)
  assert.equal(store.getState().undoLabel, 'Fit to length')
  const after = store.getState().project.music as Section
  const clips = after.tracks[0].clips ?? []
  assert.equal(clips.length, p.seams.length + 1)
  assert.equal(clips[0].start, 48000)
  assert.equal(clips[0].fadeIn, 480, 'the clip’s own fade-in stays on the first piece')
  act(() => store.undo())
  assert.deepEqual(store.getState().project.music, before.music)
  assert.equal(store.getState().undoLabel, labelBefore)
  // Refusals become entry reasons.
  assert.match((fit.fitClipTarget(before, 'nope') as { reason: string }).reason, /no longer/)
})

test('store, Quick montage: soundtrack target needs one Library song and a video; preview + cancel restores; Apply is one undo step', async () => {
  const before = loadSettled()
  assert.match((fit.fitSoundtrackTarget(before) as { reason: string }).reason, /Add video/)
  const two = {
    ...before,
    audio: [...before.audio, { id: 'a2', path: 'C:\\Songs\\other.wav', name: 'other.wav', duration: 3 }],
    arrangement: { ...before.arrangement, music: [...before.arrangement.music!, { id: 'm1', sourceId: 'a2', in: 0, duration: 3 }] }
  } as Project
  assert.match((fit.fitSoundtrackTarget(two) as { reason: string }).reason, /one song/)
  const p = await plan()
  const labelBefore = store.getState().undoLabel
  assert.equal(fit.beginSoundtrackFitPreview('a1', p), null)
  assert.ok((store.getState().project.arrangement.music ?? []).length >= 2)
  fit.endFitPreview()
  assert.equal(store.getState().project.arrangement.music, before.arrangement.music)
  assert.deepEqual(store.getState().project, before)
  assert.equal(fit.applySoundtrackFit('a1', p), null)
  assert.equal(store.getState().undoLabel, 'Fit to length')
  const pieces = store.getState().project.arrangement.music ?? []
  assert.equal(pieces.length, p.seams.length + 1)
  assert.equal(pieces[1].crossfadeShape, 'equalPower')
  act(() => store.undo())
  assert.deepEqual(store.getState().project.arrangement.music, before.arrangement.music)
  assert.equal(store.getState().undoLabel, labelBefore)
})
