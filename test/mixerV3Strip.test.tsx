// MIX-v3-names-fader-trim: strip head (track #, meta row, two-line name), fader double-click reset commits at once,
// visible input trim + polarity on the strip face, frozen mark, and the held selected-strip commands (pure builders).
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
;(dom.window as unknown as Record<string, unknown>).api = new Proxy({ ops: {}, library: { op: async () => ({}), onChanged: () => () => {} } } as Record<string | symbol, unknown>,
  { get: (t, k) => (k in t ? t[k] : bridgeStub) })

const { emptyMusicSection } = await import('../src/shared/music/model')
const { createRoot } = await import('react-dom/client')
const { Mixer, shortStripName, STRIP_NAME_CHARS } = await import('../src/renderer/src/components/music/Mixer')
const { Fader, onThumb } = await import('../src/renderer/src/components/music/Strip')
const { resetFadersCommand, invertPolarityCommand } = await import('../src/renderer/src/components/music/mixerStripCommands')
const { COMMANDS } = await import('../src/shared/commands')
const store = await import('../src/renderer/src/store/project')
const { DEFAULT_RENDER_SETTINGS } = await import('../src/shared/types')
const { setMixerWide } = await import('../src/renderer/src/store/mixerView')
const doc = dom.window.document
const host = doc.createElement('div')
doc.body.appendChild(host)
const root = createRoot(host)
after(() => { act(() => root.unmount()); dom.window.close() })
const flush = async (): Promise<void> => { for (let i = 0; i < 3; i++) await act(async () => { await new Promise((r) => setTimeout(r, 0)) }) }

const base = { gainDb: 0, pan: 0, mute: false, solo: false, clips: [] }
const tracks = [
  { ...base, id: 'k', name: 'Kick', type: 'audio', inputTrimDb: -6, icon: 'drum' },
  { ...base, id: 'v', name: 'Vox double take', type: 'audio', invert: true },
  { ...base, id: 'p', name: 'Prophet', type: 'instrument', frozen: { audioTrackId: 'fa', clipId: 'fc' } },
  { ...base, id: 'b', name: 'Drum bus', type: 'bus' },
]
const strip = (name: string): HTMLElement => {
  const el = doc.querySelector(`[data-testid="mixer-strip"][aria-label="Channel ${name}"]`) as HTMLElement | null
  assert.ok(el, `strip ${name}`)
  return el
}

test('head: track number (position in the song), type tag, frozen mark; the name is whole (no 14-char cut)', async () => {
  await act(async () => { root.render(h(Mixer, { section: { ...emptyMusicSection(48000), tracks } as never })) })
  await flush()
  assert.equal(strip('Kick').querySelector('[data-testid="mixer-num"]')?.textContent, '1')
  assert.equal(strip('Drum bus').querySelector('[data-testid="mixer-num"]')?.textContent, '4')
  assert.equal(strip('Drum bus').querySelector('[data-testid="mixer-meta-tag"]')?.textContent, 'G')
  // MIX-v3-suite-gaps (Suite 537): nothing routes into the bus here: ←0 (dimmed), also read out; audio strips carry no count
  assert.equal(strip('Drum bus').querySelector('[data-testid="mixer-meta-feeders"]')?.textContent, '←0')
  assert.ok(strip('Drum bus').querySelector('[data-testid="mixer-meta-feeders"]')?.classList.contains('is-empty'))
  assert.equal(strip('Drum bus').querySelector('[data-testid="mixer-feeders-sr"]')?.textContent, 'Drum bus: no tracks feed it')
  assert.equal(strip('Kick').querySelector('[data-testid="mixer-meta-feeders"]'), null)
  assert.equal(strip('Kick').querySelector('[data-testid="mixer-meta-tag"]'), null, 'audio strips carry no tag')
  assert.equal(strip('Kick').querySelector('[data-testid="mixer-meta"]')?.getAttribute('aria-hidden'), 'true')
  assert.ok(strip('Prophet').querySelector('[data-testid="mixer-meta-frozen"]'), 'frozen mark in the head')
  assert.ok(strip('Prophet').querySelector('[data-testid="mixer-frozen-badge"]'), 'Frozen chip + Unfreeze stay on the strip')
  assert.equal(strip('Vox double take').querySelector('[data-testid="mixer-name-text"]')?.textContent, 'Vox double take')
  assert.match(strip('Kick').querySelector('[data-testid="mixer-select"]')?.getAttribute('title') ?? '', /^Track 1: Kick\./)
})

test('input row: trim value on audio strips, polarity on audio + group strips, none on instrument strips; Ø only on the face', () => {
  assert.equal(strip('Kick').querySelector('[data-testid="mixer-trim-value"]')?.textContent, 'Trim -6.0', 'M1: the chip names itself')
  assert.equal(strip('Kick').querySelector('[data-testid="mixer-meta-trim"]'), null, 'wide strips show trim on the face, no meta mark')
  const inv = strip('Vox double take').querySelector('[data-testid="mixer-invert"]') as HTMLElement
  assert.equal(inv.getAttribute('aria-pressed'), 'true')
  assert.ok(strip('Drum bus').querySelector('[data-testid="mixer-input-row"] [data-testid="mixer-invert"]'))
  assert.equal(strip('Drum bus').querySelector('[data-testid="mixer-trim-value"]'), null)
  assert.equal(strip('Prophet').querySelector('[data-testid="mixer-invert"], [data-testid="mixer-trim-value"]'), null)
  assert.equal(strip('Prophet').querySelector('[data-testid="mixer-input-row"]')?.getAttribute('aria-hidden'), 'true', 'empty row keeps alignment')
  for (const n of ['Kick', 'Vox double take', 'Drum bus']) assert.equal(strip(n).querySelectorAll('[data-testid="mixer-invert"]').length, 1, `${n}: one Ø`)
})

test('M1: typing into the trim chip (no "Trim" prefix in the box) applies one setTrack command', async () => {
  const p = store.emptyProject({ ...DEFAULT_RENDER_SETTINGS, layout: 1 })
  await act(async () => { store.load({ ...p, music: { ...emptyMusicSection(48000), tracks } } as never, null) })
  const music = (): { tracks: { id: string; inputTrimDb?: number }[] } => (store.getState().project as unknown as { music: { tracks: { id: string; inputTrimDb?: number }[] } }).music
  await act(async () => { root.render(h(Mixer, { section: music() as never })) })
  await flush()
  const before = store.getHistory().undo.length
  await act(async () => { (strip('Kick').querySelector('[data-testid="mixer-trim-value"]') as HTMLElement).click() })
  const box = strip('Kick').querySelector('[data-testid="mixer-trim-value-input"]') as HTMLInputElement
  assert.equal(box.defaultValue, '-6.0', 'the box holds the number only')
  box.value = '+3'
  await act(async () => { box.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true })) })
  assert.equal(music().tracks.find((t) => t.id === 'k')?.inputTrimDb, 3)
  assert.equal(store.getHistory().undo.length, before + 1, 'one undo step')
})

test('M2: narrow strips draw no trim/Ø face row; one Ø per strip in the strip menu; meta marks keep the state visible', async () => {
  await act(async () => { setMixerWide(false) })
  await act(async () => { root.render(h(Mixer, { section: { ...emptyMusicSection(48000), tracks } as never })) })
  await flush()
  assert.equal(doc.querySelector('[data-testid="mixer"]')?.classList.contains('narrow'), true)
  for (const n of ['Kick', 'Vox double take', 'Prophet', 'Drum bus']) assert.equal(strip(n).querySelector('[data-testid="mixer-input-row"]'), null, `${n}: no face row`)
  for (const n of ['Kick', 'Vox double take', 'Drum bus']) {
    const all = strip(n).querySelectorAll('[data-testid="mixer-invert"]')
    assert.equal(all.length, 1, `${n}: one Ø`)
    assert.ok(all[0].closest('[data-testid="mixer-menu"]'), `${n}: Ø is in the strip menu`)
  }
  assert.equal(strip('Prophet').querySelector('[data-testid="mixer-invert"]'), null)
  assert.ok(strip('Kick').querySelector('[data-testid="mixer-trim"]'), 'trim knob stays in the strip menu')
  assert.equal(strip('Kick').querySelector('[data-testid="mixer-meta-trim"]')?.getAttribute('title'), 'Input trim -6.0 dB')
  assert.equal(strip('Kick').querySelector('[data-testid="mixer-meta-invert"]'), null)
  assert.equal(strip('Vox double take').querySelector('[data-testid="mixer-meta-invert"]')?.getAttribute('title'), 'Polarity inverted')
  assert.equal(strip('Vox double take').querySelector('[data-testid="mixer-meta-trim"]'), null)
  assert.equal(strip('Drum bus').querySelector('[data-testid="mixer-meta-invert"], [data-testid="mixer-meta-trim"]'), null)
  await act(async () => { setMixerWide(true) })
})

test('fader: double-click resets to 0 dB and ends the gesture at once (one commit); thumb press does not jump', async () => {
  const calls: string[] = []
  await act(async () => { root.render(h(Fader, { db: -12, label: 'Kick', onChange: (db: number) => calls.push(`change ${db}`), onEnd: () => calls.push('end') })) })
  const slider = doc.querySelector('[role="slider"]') as HTMLElement
  await act(async () => { slider.dispatchEvent(new dom.window.MouseEvent('dblclick', { bubbles: true })) })
  assert.deepEqual(calls, ['change 0', 'end'])
  assert.match(slider.title, /double-click to reset; Ctrl\/Cmd-drag/)
  assert.equal(onThumb(0.5, 0.5, 200), true)
  assert.equal(onThumb(0.52, 0.5, 200), true, '~4 px from the centre is on the thumb')
  assert.equal(onThumb(0.7, 0.5, 200), false)
  assert.equal(onThumb(0.5, 0.5, 0), false)
})

test('names: up to 40 characters whole, linked outputs keep "…Out n"', () => {
  assert.equal(shortStripName('Vox double take', STRIP_NAME_CHARS), 'Vox double take')
  assert.equal(shortStripName('Lead Output 2', STRIP_NAME_CHARS), 'Lead…Out 2')
})

test('held commands: registered without shortcut, one undo step on the selection, locked/no-field strips skipped', () => {
  for (const id of ['music.mixerResetFaders', 'music.mixerInvertPolarity']) {
    const c = COMMANDS.find((x) => x.id === id)
    assert.ok(c, id)
    assert.equal(c.shortcut ?? null, null)
  }
  const ts = [
    { ...base, id: 'a', name: 'A', type: 'audio', gainDb: -6 },
    { ...base, id: 'c', name: 'C', type: 'audio', gainDb: 3, locked: true },
    { ...base, id: 'i', name: 'I', type: 'instrument', gainDb: -2 },
    { ...base, id: 'z', name: 'Z', type: 'audio', gainDb: 0 },
  ] as never[]
  const sel = new Set(['a', 'c', 'i', 'z'])
  const reset = resetFadersCommand(ts, sel, ['audio', 'instrument'])
  assert.deepEqual(reset, { op: 'batch', label: 'Reset 2 faders', commands: [{ op: 'setTrack', id: 'a', gainDb: 0 }, { op: 'setTrack', id: 'i', gainDb: 0 }] })
  assert.deepEqual(invertPolarityCommand(ts, new Set(['a']), ['instrument']), { op: 'setTrack', id: 'a', invert: true })
  assert.equal(invertPolarityCommand(ts, new Set(['i', 'c']), ['instrument']), null)
  assert.equal(resetFadersCommand(ts, new Set(['z']), ['audio']), null, 'already at 0 dB: nothing to undo')
})
