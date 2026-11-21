// R12b-hardware-inserts cp2: the hardware insert editor model and the editor in jsdom (send / return pickers, round trip
// readout, Ping = one undo step with the measured samples and rate, a new route clears the old round trip, warnings).
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { createElement as h, act } from 'react'

const dom = new JSDOM('<!doctype html><html lang="en"><head><title>t</title></head><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true })
const g = globalThis as Record<string, unknown>
for (const k of ['window', 'document', 'HTMLElement', 'HTMLSelectElement', 'Node', 'KeyboardEvent', 'MouseEvent', 'PointerEvent', 'Event', 'CustomEvent', 'getComputedStyle', 'MutationObserver']) {
  Object.defineProperty(g, k, { value: (dom.window as unknown as Record<string, unknown>)[k], configurable: true, writable: true })
}
Object.defineProperty(g, 'navigator', { value: dom.window.navigator, configurable: true })
g.IS_REACT_ACT_ENVIRONMENT = true
g.requestAnimationFrame = (f: () => void) => setTimeout(f, 0)
g.cancelAnimationFrame = (id: ReturnType<typeof setTimeout>) => clearTimeout(id)
const RO = class { observe(): void {} disconnect(): void {} }
;(dom.window as unknown as Record<string, unknown>).ResizeObserver = RO
Object.defineProperty(g, 'ResizeObserver', { value: RO, configurable: true, writable: true })
// 3715c1b: a fake bridge whose `audio:state` broadcast the test drives (everything else answers { ok: false }).
let emitState: (s: unknown) => void = () => {}
const stub: unknown = new Proxy(function () {}, { get: (_t, k) => (k === 'then' ? undefined : stub), apply: () => Promise.resolve({ ok: false }) })
const audio = new Proxy({ onState: (cb: (s: unknown) => void) => { emitState = cb; return () => {} } } as Record<string | symbol, unknown>, { get: (t, k) => (k === 'then' ? undefined : k in t ? t[k] : stub) })
;(dom.window as unknown as Record<string, unknown>).api = new Proxy({}, { get: (_t, k) => (k === 'then' ? undefined : k === 'audio' ? audio : stub) })

const { createRoot } = await import('react-dom/client')
const { InsertEditor } = await import('../src/renderer/src/components/music/fx/InsertEditor')
const hw = await import('../src/renderer/src/components/music/fx/insertHardware')
const ai = await import('../src/shared/audioInserts')
const { stripChips } = await import('../src/shared/mixerView')
type Ins = import('../src/shared/audioInserts').MusicInsert
type Change = import('../src/renderer/src/components/music/fx/InsertEditor').InsertChange
type Ping = import('../src/renderer/src/components/music/fx/insertHardware').HardwarePing

const doc = dom.window.document
const host = doc.createElement('div')
doc.body.appendChild(host)
const root = createRoot(host)
after(() => {
  act(() => root.unmount())
  dom.window.close()
})
const q = (sel: string): HTMLElement[] => [...host.querySelectorAll(sel)] as HTMLElement[]

function mount(ins: Ins, ping: Ping | null, deviceRate = 0, deviceBackend?: string): { change: Change; label: string }[] {
  const changes: { change: Change; label: string }[] = []
  act(() => root.render(h(InsertEditor, {
    ins, owner: 'Guitar', presets: null as never, hardwarePing: ping, deviceRate, deviceBackend,
    onChange: (change: Change, label: string) => { changes.push({ change, label }) },
    onShowLane: () => null,
    hasLane: () => false
  })))
  return changes
}
const insert = (params: number[]): Ins => ({ id: 'h1', type: 'hardware', bypass: false, mix: 1, params }) as Ins
const pick = (el: HTMLElement, value: string): void => {
  act(() => {
    const s = el as HTMLSelectElement
    s.value = value
    s.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
  })
}

test('model: pair / channel choices, speaker-pair hint, round trip text and warnings, untrusted ping replies', () => {
  const pairs = hw.channelChoices('out', false, 3)
  assert.equal(pairs.length, 16)
  assert.deepEqual(pairs.slice(0, 2), [{ value: '1', label: 'Outputs 1-2' }, { value: '3', label: 'Outputs 3-4' }])
  assert.equal(hw.channelChoices('in', true, 1).length, 32)
  assert.equal(hw.channelChoices('in', true, 1)[4]!.label, 'Input 5')
  assert.ok(hw.channelChoices('out', false, 4).some((o) => o.value === '4' && o.label === 'Outputs 4-5'), 'an off-grid stored pair stays listed')
  assert.match(hw.sendHint(1, false) ?? '', /speaker/)
  assert.match(hw.sendHint(2, true) ?? '', /speaker/)
  assert.equal(hw.sendHint(3, false), undefined)
  assert.equal(hw.roundTripText(0, 0), 'Not measured')
  assert.equal(hw.roundTripText(812, 48000), '812 samples (16.9 ms at 48 kHz)')
  assert.equal(hw.roundTripText(441, 44100), '441 samples (10.0 ms at 44.1 kHz)')
  assert.match(hw.roundTripWarning(0, 0, 48000) ?? '', /Not compensated/)
  assert.match(hw.roundTripWarning(812, 44100, 48000) ?? '', /Measured at 44\.1 kHz; the device runs at 48 kHz/)
  assert.equal(hw.roundTripWarning(812, 48000, 48000), undefined)
  assert.equal(hw.roundTripWarning(812, 48000, 0), undefined, 'unknown device rate: no rate check')
  assert.deepEqual(hw.parsePingReply({ ok: true, value: { samples: 812, sampleRate: 48000, confidence: 0.9 } }), { ok: true, samples: 812, sampleRate: 48000 })
  assert.deepEqual(hw.parsePingReply({ ok: false, error: 'No signal came back.' }), { ok: false, error: 'No signal came back.' })
  assert.equal(hw.parsePingReply({ ok: true, value: { samples: -1, sampleRate: 48000 } }).ok, false)
  assert.equal(hw.parsePingReply({ ok: true, value: { samples: 1e9, sampleRate: 48000 } }).ok, false)
  assert.equal(hw.parsePingReply('x').ok, false)
  assert.equal(ai.INSERT_PARAMS.hardware.find((s) => s.key === 'measuredRate')!.hidden, true)
  assert.deepEqual(stripChips({ inserts: [insert([3, 1, 0, 0, 0, 0, 0])] }).filter((c) => c !== null).map((c) => c!.label), ['HW'])
})

test('editor: pickers, readout, levels and dry/wet; Ping stores samples + rate in one step; a new route clears the round trip', async () => {
  const pings: [number, number][] = []
  const ping: Ping = async (s, r) => { pings.push([s, r]); return { ok: true, samples: 812, sampleRate: 48000 } }
  const changes = mount(insert([3, 1, 0, 0, 0, 0, 0]), ping, 48000)
  assert.equal(q('[data-testid="fx-editor"]')[0]!.getAttribute('data-insert-type'), 'hardware')
  const send = q('[data-testid="fx-hw-send"]')[0] as HTMLSelectElement
  const ret = q('[data-testid="fx-hw-return"]')[0] as HTMLSelectElement
  assert.equal(send.value, '3')
  assert.equal(ret.value, '1')
  assert.equal(q('[data-testid="fx-hw-roundtrip-value"]')[0]!.textContent, 'Not measured')
  assert.match(q('[data-testid="fx-hw-warning"]')[0]!.textContent ?? '', /Not compensated/)
  // send level, return level, channels and dry/wet; no knob for the raw round trip or the channel numbers
  assert.deepEqual(q('[data-testid="fx-param"]').map((e) => e.getAttribute('data-key') ?? e.textContent?.slice(0, 12)).length, 3)
  assert.equal(q('[data-testid="fx-mix"]').length, 1)
  const pingBtn = q('[data-testid="fx-hw-ping"]')[0] as HTMLButtonElement
  assert.equal(pingBtn.disabled, false)
  assert.match(pingBtn.title, /output.*3-4.*inputs 1-2/)
  await act(async () => { pingBtn.click() })
  assert.deepEqual(pings, [[3, 1]])
  assert.deepEqual(changes.at(-1), { change: { params: { 2: 812, 6: 48000 } }, label: 'Ping hardware insert' })
  assert.match(q('[data-testid="fx-hw-status"]')[0]!.textContent ?? '', /Measured 812 samples \(16\.9 ms at 48 kHz\)/)
  // measured state renders the readout without a warning
  mount(insert([3, 1, 812, 0, 0, 0, 48000]), ping, 48000)
  assert.equal(q('[data-testid="fx-hw-roundtrip-value"]')[0]!.textContent, '812 samples (16.9 ms at 48 kHz)')
  assert.equal(q('[data-testid="fx-hw-warning"]').length, 0)
  const c2 = mount(insert([3, 1, 812, 0, 0, 0, 48000]), ping, 48000)
  pick(q('[data-testid="fx-hw-send"]')[0]!, '5')
  assert.deepEqual(c2.at(-1), { change: { params: { 0: 5, 2: 0, 6: 0 } }, label: 'Change Send to' })
  pick(q('[data-testid="fx-hw-return"]')[0]!, '3')
  assert.deepEqual(c2.at(-1), { change: { params: { 1: 3, 2: 0, 6: 0 } }, label: 'Change Return from' })
  // measured at another rate: warned
  mount(insert([3, 1, 812, 0, 0, 0, 44100]), ping, 48000)
  assert.match(q('[data-testid="fx-hw-warning"]')[0]!.textContent ?? '', /Ping again/)
})

test('editor: failed ping shows the reason and changes nothing; no bridge = Ping disabled with a reason; speaker pair hinted', async () => {
  const changes = mount(insert([1, 1, 0, 0, 0, 1, 0]), async () => ({ ok: false, error: 'No signal came back. Check the cables.' }))
  assert.match(host.textContent ?? '', /Also your speaker outputs/)
  assert.equal((q('[data-testid="fx-hw-send"]')[0] as HTMLSelectElement).options[0]!.textContent, 'Output 1', 'mono lists single channels')
  await act(async () => { (q('[data-testid="fx-hw-ping"]')[0] as HTMLButtonElement).click() })
  assert.equal(changes.length, 0)
  assert.equal(q('[data-testid="fx-hw-status"]')[0]!.textContent, 'No signal came back. Check the cables.')
  mount(insert([3, 1, 0, 0, 0, 0, 0]), null)
  const btn = q('[data-testid="fx-hw-ping"]')[0] as HTMLButtonElement
  assert.equal(btn.disabled, true)
  assert.match(btn.title, /needs the audio engine/)
})

test('3715c1a: shared mode warns next to Ping (icon + tooltip), exclusive / ASIO do not; disagreeing pings show the spread', async () => {
  const shared = /Shared mode can shift the round trip; exclusive or ASIO recommended/
  assert.match(hw.sharedModeWarning('wasapi-shared') ?? '', shared)
  for (const b of ['wasapi-exclusive', 'asio', '', undefined]) assert.equal(hw.sharedModeWarning(b), undefined, String(b))
  assert.deepEqual(hw.parsePingReply({ ok: true, value: { samples: 812, sampleRate: 48000, backend: 'wasapi-shared' } }), { ok: true, samples: 812, sampleRate: 48000, backend: 'wasapi-shared' })
  const ok: Ping = async () => ({ ok: true, samples: 812, sampleRate: 48000 })
  mount(insert([3, 1, 812, 0, 0, 0, 48000]), ok, 48000, 'wasapi-shared')
  const icon = q('[data-testid="fx-hw-shared-warning"]')
  assert.equal(icon.length, 1)
  assert.match(icon[0]!.getAttribute('aria-label') ?? '', shared)
  assert.equal(icon[0]!.getAttribute('tabindex'), '0', 'keyboard reaches the tooltip')
  // 3715c1b1a D1/D2: the warning triangle, never the help "?"; the focus box uses the hit-target token
  const { ICON_PATHS } = await import('../src/renderer/src/components/icons')
  const d = icon[0]!.querySelector('svg path')?.getAttribute('d')
  assert.equal(d, ICON_PATHS.warning)
  assert.notEqual(d, ICON_PATHS.help)
  assert.equal(icon[0]!.style.minWidth, 'var(--hit-target-min)')
  assert.equal(icon[0]!.style.minHeight, 'var(--hit-target-min)')
  act(() => { icon[0]!.dispatchEvent(new dom.window.FocusEvent('focusin', { bubbles: true })) })
  assert.match(q('[role="tooltip"]')[0]?.textContent ?? '', shared)
  for (const b of ['wasapi-exclusive', 'asio']) {
    mount(insert([3, 1, 812, 0, 0, 0, 48000]), ok, 48000, b)
    assert.equal(q('[data-testid="fx-hw-shared-warning"]').length, 0, b)
  }
  // no device backend given: the backend the ping reports decides
  mount(insert([3, 1, 0, 0, 0, 0, 0]), async () => ({ ok: true, samples: 812, sampleRate: 48000, backend: 'wasapi-shared' }), 48000)
  assert.equal(q('[data-testid="fx-hw-shared-warning"]').length, 0)
  await act(async () => { (q('[data-testid="fx-hw-ping"]')[0] as HTMLButtonElement).click() })
  assert.equal(q('[data-testid="fx-hw-shared-warning"]').length, 1)
  // the controller's "measurements disagree" refusal is shown as is and changes nothing
  const msg = 'The round trip changed between measurements (812..1253 samples). 2 of 5 pings came back silent. Use an exclusive-mode or ASIO device for hardware inserts.'
  const changes = mount(insert([3, 1, 0, 0, 0, 0, 0]), async () => ({ ok: false, error: msg }), 48000, 'wasapi-shared')
  await act(async () => { (q('[data-testid="fx-hw-ping"]')[0] as HTMLButtonElement).click() })
  assert.equal(changes.length, 0)
  assert.equal(q('[data-testid="fx-hw-status"]')[0]!.textContent, msg)
})

test('3715c1b: InsertStrip passes the open device backend + rate: shared-mode icon and rate warning before any ping', async () => {
  const { InsertStrip } = await import('../src/renderer/src/components/music/InsertStrip')
  const { openDeviceOf } = await import('../src/renderer/src/components/music/useOpenDevice')
  const { parseDeviceState } = await import('../src/shared/audioDevices')
  // pure: only an open device with a rate counts; a driver-changed rate wins
  assert.equal(openDeviceOf(parseDeviceState({ state: 'closed', backend: 'asio', sampleRate: 48000 })), null)
  assert.equal(openDeviceOf(parseDeviceState({ state: 'disconnected', backend: 'wasapi-shared', sampleRate: 48000 })), null)
  assert.equal(openDeviceOf(parseDeviceState(undefined)), null)
  assert.deepEqual(openDeviceOf(parseDeviceState({ state: 'open', backend: 'wasapi-shared', sampleRate: 48000 })), { sampleRate: 48000, backend: 'wasapi-shared' })
  assert.deepEqual(openDeviceOf(parseDeviceState({ state: 'open', backend: 'asio', sampleRate: 48000, sampleRateChangedTo: 44100 })), { sampleRate: 44100, backend: 'asio' })

  const open = (backend: string, sampleRate: number): void => act(() => emitState({ state: 'open', backend, sampleRate, bufferFrames: 256, xruns: 0 }))
  const strip = (params: number[]): void => act(() => root.render(h(InsertStrip, { target: 't1', name: 'Guitar', inserts: [insert(params)], sampleRate: 48000, initialOpen: 'h1' })))
  // no device state yet: no icon (nothing pinged either)
  strip([3, 1, 0, 0, 0, 0, 0])
  assert.equal(q('[data-testid="fx-hw-ping"]').length, 1, 'the hardware editor is open')
  assert.equal(q('[data-testid="fx-hw-shared-warning"]').length, 0)
  // shared mode open: icon shows before any ping
  open('wasapi-shared', 48000)
  assert.equal(q('[data-testid="fx-hw-shared-warning"]').length, 1)
  // ASIO open: none
  open('asio', 48000)
  assert.equal(q('[data-testid="fx-hw-shared-warning"]').length, 0)
  // a round trip measured at 44.1 kHz while the device runs at 48 kHz: the rate warning fires in the app
  strip([3, 1, 812, 0, 0, 0, 44100])
  assert.match(host.textContent ?? '', /Measured at 44\.1 kHz; the device runs at 48 kHz/)
  // device closed: back to no device info (the ping's own backend would decide again)
  act(() => emitState({ state: 'closed' }))
  assert.doesNotMatch(host.textContent ?? '', /the device runs at/)
})
