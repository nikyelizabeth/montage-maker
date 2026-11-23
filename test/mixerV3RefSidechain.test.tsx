// MIX-v3-ref-sidechain: Mastering console REFERENCE COMPARISON card (measured profiles only, disabled steps say what is missing,
// A/B listen disabled with the reason) and the Inspector's sidechain entry (compressor/gate key source, one undo step), plus the
// two held commands.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'
import { createElement as h, act } from 'react'

const dom = new JSDOM('<!doctype html><html lang="en"><head><title>t</title></head><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true })
const g = globalThis as Record<string, unknown>
for (const k of ['window', 'document', 'HTMLElement', 'Node', 'Event', 'MouseEvent', 'KeyboardEvent', 'getComputedStyle', 'localStorage', 'requestAnimationFrame']) {
  Object.defineProperty(g, k, { value: (dom.window as unknown as Record<string, unknown>)[k], configurable: true, writable: true })
}
Object.defineProperty(g, 'navigator', { value: dom.window.navigator, configurable: true })
g.IS_REACT_ACT_ENVIRONMENT = true

const refModel = await import('../src/renderer/src/components/music/referenceCompareModel')
const refUi = await import('../src/renderer/src/components/music/mixerReference')
const scModel = await import('../src/renderer/src/components/music/sidechainEntryModel')
const scUi = await import('../src/renderer/src/components/music/mixerSidechain')
const { REF_BAND_COUNT } = await import('../src/renderer/src/components/music/referenceMatch')
const { newInsert } = await import('../src/shared/audioInserts')
const { applyMusicCommand } = await import('../src/shared/music/model')
const { starterMusicSection } = await import('../src/shared/music/starter')
const { COMMANDS } = await import('../src/shared/commands')
const { hiddenReasonFor } = await import('../src/shared/automation/commandMeta')
const { createRoot } = await import('react-dom/client')
type Section = ReturnType<typeof starterMusicSection>

const host = document.createElement('div')
document.body.appendChild(host)
const root = createRoot(host)
after(async () => { await act(async () => root.unmount()) })

const profile = (name: string, lufs: number, side: number, lowDb: number): import('../src/renderer/src/components/music/referenceMatch').ReferenceProfile => ({
  source: 'file', name, seconds: 180, lufs, peakDb: -1, rmsDb: -12, sideToMidDb: side,
  bands: Array.from({ length: REF_BAND_COUNT }, (_, b) => (b < 6 ? lowDb : -30))
})

test('card model: nothing measured = every compare step disabled with the missing step; never an estimate', () => {
  const none = refModel.referenceCard({ ref: null, mix: null })
  assert.equal(none.refLabel, 'Ref A · none')
  assert.equal(none.loaded, false)
  assert.ok(none.items.every((x) => !x.enabled && x.reading === null && /reference first/.test(x.title)))
  const refOnly = refModel.referenceCard({ ref: profile('Pro master.wav', -9, -8, -20), mix: null })
  assert.equal(refOnly.loaded, true)
  assert.match(refOnly.refLabel, /^Ref A · Pro master\.wav$/)
  assert.ok(refOnly.items.every((x) => !x.enabled && /Measure the mix first/.test(x.title)))
  assert.equal(refOnly.readout, 'Mix not measured yet')
})

test('card model: both measured = loudness, width and largest tone difference from compareProfiles', () => {
  const m = refModel.referenceCard({ ref: profile('A very long reference file name.flac', -9, -8, -20), mix: profile('Live mix', -14, -11, -26) })
  assert.match(m.refLabel, /^Ref A · A very long refer…$/)
  const by = Object.fromEntries(m.items.map((x) => [x.id, x]))
  assert.equal(by.lufs.reading, '+5.0 LU')
  assert.equal(by.width.reading, '+3.0 dB')
  assert.ok(by.tone.reading && /dB$/.test(by.tone.reading))
  assert.ok(m.items.every((x) => x.enabled && /one undo step/.test(x.title)))
  assert.match(m.readout, /^Loudness \+5\.0 LU · Width \+3\.0 dB · Tone /)
})

test('profiles belong to the open document only (memory, no project change)', () => {
  refModel.setReferenceProfiles({ ref: profile('r.wav', -9, -8, -20) })
  assert.equal(refModel.referenceProfiles().ref?.name, 'r.wav')
  refModel.setReferenceProfiles({ ref: null })
  assert.equal(refModel.referenceProfiles().ref, null)
})

test('card renders the shared profiles; A/B listen is disabled with the reason on its wrapper', async () => {
  refModel.setReferenceProfiles({ ref: null, mix: null })
  await act(async () => root.render(h('div', null, h(refUi.ReferenceAbButton), h(refUi.ReferenceComparisonCard))))
  const ab = host.querySelector('[data-testid="mixer-master-ref"]') as HTMLButtonElement
  assert.equal(ab.disabled, true)
  assert.equal((host.querySelector('[data-testid="mixer-master-ref-tip"]') as HTMLElement).title, refUi.REFERENCE_AB_REASON)
  assert.equal(host.querySelector('[data-testid="mixer-ref-a"]')?.textContent, 'Ref A · none')
  assert.equal((host.querySelector('[data-testid="mixer-ref-lufs"]') as HTMLButtonElement).disabled, true)
  await act(async () => { refModel.setReferenceProfiles({ ref: profile('Ref.wav', -9, -8, -20), mix: profile('Live mix', -14, -11, -26) }) })
  assert.equal(host.querySelector('[data-testid="mixer-ref-a"]')?.textContent, 'Ref A · Ref.wav')
  for (const id of ['lufs', 'width', 'tone']) assert.equal((host.querySelector(`[data-testid="mixer-ref-${id}"]`) as HTMLButtonElement).disabled, false, id)
  assert.match(host.querySelector('[data-testid="mixer-ref-readout"]')?.textContent ?? '', /Loudness \+5\.0 LU/)
  await act(async () => { refModel.setReferenceProfiles({ ref: null, mix: null }) })
})

function apply(s: Section, cmd: Parameters<typeof applyMusicCommand>[1]): Section {
  const r = applyMusicCommand(s, cmd)
  assert.ok(r.ok, r.ok ? '' : r.reason)
  return r.ok ? r.section : s
}

test('sidechain entry: no compressor/gate = disabled with the reason; master has no key; a pick is one setInserts', () => {
  let s = starterMusicSection()
  const music = s.tracks[0]!.id, voice = s.tracks[1]!.id
  assert.equal(scModel.sidechainEntry(s, music).disabledReason, scModel.SIDECHAIN_NO_KEYABLE)
  assert.equal(scModel.sidechainEntry(s, '@master').disabledReason, scModel.SIDECHAIN_NOT_TRACK)
  s = apply(s, { op: 'setInserts', target: music, inserts: [newInsert('eq1', 'eq'), newInsert('c1', 'compressor'), newInsert('g1', 'gate')] })
  const e = scModel.sidechainEntry(s, music)
  assert.equal(e.disabledReason, null)
  assert.equal(e.insertId, 'c1')
  assert.equal(e.insertLabel, 'Compressor (1 of 2)')
  assert.ok(e.options.some((o) => o.id === voice))
  assert.ok(!e.options.some((o) => o.id === music), 'a track never keys itself')
  const cmd = scModel.sidechainPickCommand(s, music, 'c1', voice)
  assert.ok(!('reason' in cmd))
  if ('reason' in cmd) return
  assert.equal(cmd.label, 'Set key source')
  s = apply(s, cmd)
  const after = scModel.sidechainEntry(s, music)
  assert.equal(after.value, voice)
  assert.equal(after.problem, null)
  // A keyed gate is preferred over an unkeyed first compressor.
  const chain = s.tracks.find((t) => t.id === music)!.inserts!.map((x) => (x.id === 'c1' ? { ...x, keyFrom: undefined } : x.id === 'g1' ? { ...x, keyFrom: voice } : x))
  s = apply(s, { op: 'setInserts', target: music, inserts: chain })
  assert.equal(scModel.sidechainEntry(s, music).insertId, 'g1')
  const off = scModel.sidechainPickCommand(s, music, 'g1', null)
  assert.ok(!('reason' in off))
  if (!('reason' in off)) assert.equal(off.inserts.find((x) => x.id === 'g1')!.keyFrom, undefined)
})

test('inspector field: disabled select with the reason, or the key options with None', async () => {
  let s = starterMusicSection()
  const music = s.tracks[0]!.id
  await act(async () => root.render(h(scUi.SidechainEntryField, { section: s, trackId: music })))
  const sel = (): HTMLSelectElement => host.querySelector('[data-testid="insp-sidechain"]') as HTMLSelectElement
  assert.equal(sel().disabled, true)
  assert.equal(sel().title, scModel.SIDECHAIN_NO_KEYABLE)
  s = apply(s, { op: 'setInserts', target: music, inserts: [newInsert('c1', 'compressor')] })
  await act(async () => root.render(h(scUi.SidechainEntryField, { section: s, trackId: music })))
  assert.equal(sel().disabled, false)
  assert.equal(sel().options[0]!.textContent, 'None')
  assert.ok(sel().options.length >= 2)
  assert.match(host.textContent ?? '', /Sidechain · Compressor/)
  await act(async () => root.render(h('div')))
})

test('held commands: Tools, no shortcut, not exposed to automation', () => {
  for (const id of ['music.mixerReferenceCompare', 'music.mixerSidechain']) {
    const def = COMMANDS.find((c) => c.id === id)
    assert.ok(def, id)
    assert.equal(def!.category, 'Tools')
    assert.equal(def!.shortcut ?? null, null)
    assert.match(hiddenReasonFor(def!) ?? '', /until reviewed/)
    assert.equal(readFileSync('docs/automation/exposed-commands.json', 'utf8').includes(`"${id}"`), false)
  }
})
