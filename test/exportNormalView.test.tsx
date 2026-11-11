// UX-export-normal-and-advanced-build checkpoint 2: the Normal export view writes the same project.render fields as
// Advanced. Goal pick -> one "Export settings" patch; an Advanced-only change -> Custom chip; Reset -> recognised goal;
// presets load the same in both views; the view choice is remembered (Quick opens Normal).
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { createElement as h, act, useState } from 'react'
import { goalCapabilities, exportViewOf, presetPatch, recognizeVideoGoal, normalCards, normalSizes, withEstimate, type ProjectShape } from '../src/shared/exportGoals'
import type { ExportFormatId, FormatTest } from '../src/shared/exportFormats'
import type { ExportPreset, RenderSettings } from '../src/shared/types'
import { readSource } from './helpers/source'

const dom = new JSDOM('<!doctype html><html lang="en"><head><title>t</title></head><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true })
const g = globalThis as Record<string, unknown>
for (const k of ['window', 'document', 'HTMLElement', 'Node', 'KeyboardEvent', 'MouseEvent', 'Event', 'CustomEvent', 'getComputedStyle', 'MutationObserver']) {
  Object.defineProperty(g, k, { value: (dom.window as unknown as Record<string, unknown>)[k], configurable: true, writable: true })
}
Object.defineProperty(g, 'navigator', { value: dom.window.navigator, configurable: true })
g.IS_REACT_ACT_ENVIRONMENT = true
;(dom.window as unknown as Record<string, unknown>).ResizeObserver = class { observe(): void {} disconnect(): void {} }
let retests = 0

const { createRoot } = await import('react-dom/client')
const { ExportNormal, UNDO_LABEL } = await import('../src/renderer/src/components/ExportNormal')
const doc = dom.window.document
after(() => dom.window.close())

const pass = (format: ExportFormatId, encoder: 'x264' | 'nvenc' = 'nvenc'): FormatTest => ({ id: `${format}@${encoder === 'x264' ? 'cpu' : 'nvenc:0'}`, format, encoder, testId: encoder === 'x264' ? null : 'nvenc:0', device: 0, ok: true })
const caps = goalCapabilities([pass('mp4-h264'), pass('mp4-hevc'), pass('mkv-hevc'), pass('webm-vp9', 'x264')], false, { audioRender: false, codecs: { hevcEncode: true } })
const project: ProjectShape = { resolution: '1920x1080', fps: 30 }
const base = { format: 'mp4-h264', resolution: '1920x1080', fps: 30, quality: 'standard', hdr: null, audioQuality: null, batchCount: 1 } as unknown as RenderSettings

type Edit = { patch: Partial<RenderSettings>; label?: string }
async function mount(start: RenderSettings, presets: ExportPreset[] = [], useCaps = caps, estimate?: { size: string; time: string }): Promise<{ host: HTMLElement; edits: Edit[]; settings: () => RenderSettings; set: (p: Partial<RenderSettings>) => Promise<void>; done: () => void }> {
  const host = doc.createElement('div')
  doc.body.appendChild(host)
  const root = createRoot(host)
  const edits: Edit[] = []
  let current = start
  let setOutside: (p: Partial<RenderSettings>) => void = () => {}
  function Harness(): React.JSX.Element {
    const [s, setS] = useState(start)
    const [shape, setShape] = useState(project)
    current = s
    setOutside = (p) => setS((x) => ({ ...x, ...p }))
    return h(ExportNormal, {
      studio: 'video',
      settings: s,
      project,
      shape,
      onShape: setShape,
      opening: start,
      caps: useCaps,
      presets,
      onRender: (patch: Partial<RenderSettings>, label?: string) => {
        edits.push({ patch, label })
        setS((x) => ({ ...x, ...patch }))
      },
      onPreset: (p: ExportPreset) => setS((x) => ({ ...x, ...presetPatch(p) })),
      onRetest: () => void retests++,
      estimate
    })
  }
  await act(async () => root.render(h(Harness)))
  return {
    host,
    edits,
    settings: () => current,
    set: async (p) => act(async () => setOutside(p)),
    done: () => {
      act(() => root.unmount())
      host.remove()
    }
  }
}
const click = async (el: Element | null): Promise<void> => {
  assert.ok(el, 'element exists')
  await act(async () => (el as HTMLElement).click())
}
const pressed = (host: HTMLElement): string[] => [...host.querySelectorAll('[role="group"] .ui-choice-card[aria-pressed="true"]')].map((b) => b.getAttribute('data-testid') ?? '')

test('goal pick -> one "Export settings" patch of existing render fields only; the card shows as picked', async () => {
  const m = await mount(base)
  await click(m.host.querySelector('[data-testid="export-goal-archive"]'))
  assert.equal(m.edits.length, 1)
  assert.equal(m.edits[0].label, UNDO_LABEL)
  assert.deepEqual(Object.keys(m.edits[0].patch).sort(), ['audioQuality', 'format', 'fps', 'hdr', 'quality', 'resolution'])
  assert.equal(m.settings().format, 'mkv-hevc')
  assert.equal(m.settings().quality, 'high')
  assert.deepEqual(pressed(m.host), ['export-goal-archive'])
  assert.match(m.host.querySelector('[data-testid="export-summary"]')!.textContent ?? '', /HEVC.*1920×1080 · 30 fps · graphics card/)
  m.done()
})

test('an Advanced-only change (HDR) shows Custom settings with the true summary; Reset goes back to a recognised goal', async () => {
  const m = await mount(base)
  await click(m.host.querySelector('[data-testid="export-goal-share"]'))
  await m.set({ hdr: { transfer: 'hlg', refWhite: 203 } })
  assert.match(m.host.textContent ?? '', /● Custom settings/)
  assert.deepEqual(pressed(m.host), [], 'no card picked while custom')
  assert.match(m.host.querySelector('[data-testid="export-summary"]')!.textContent ?? '', /HDR \(HLG\)/)
  const before = m.edits.length
  await act(async () => new Promise((r) => setTimeout(r, 10)))
  assert.equal(m.edits.length, before, 'custom settings are never overwritten while Normal shows them')
  const reset = [...m.host.querySelectorAll('button')].find((b) => b.textContent === 'Reset to recommended')
  await click(reset ?? null)
  assert.equal(m.settings().hdr, null)
  assert.ok(recognizeVideoGoal(m.settings(), 'video', project, caps), 'recognised after reset')
  assert.deepEqual(pressed(m.host), ['export-goal-share'], 'Reset returns to the last picked goal')
  m.done()
})

test('presets load the same patch in both views; Normal then recognises the goal or shows Custom', async () => {
  const preset: ExportPreset = { id: 'p1', name: 'Big', format: 'mp4-h264', quality: 'high', resolution: '2560x1440', fps: 60 }
  const patch = presetPatch(preset)
  assert.deepEqual(patch, { format: 'mp4-h264', quality: 'high', resolution: '2560x1440', fps: 60, audioQuality: patch.audioQuality, hdr: null })
  // Advanced applies the same function (ExportSetup.applyPreset -> presetPatch).
  assert.match(readSource('src/renderer/src/components/ExportSetup.tsx'), /const applyPreset = \(p: ExportPreset\): void => onRender\(presetPatch\(p\)\)/)
  const m = await mount(base, [preset])
  await m.set(patch)
  assert.match(m.host.textContent ?? '', /● Custom settings/, '60 fps / 1440p from a 1080p30 project is no recipe -> Custom')
  m.done()
})

test('3511c1a: the summary line carries the estimate (≈ size · time) before the encoder, for a goal and for custom settings', async () => {
  assert.equal(withEstimate('MP4 · 1920×1080 · 30 fps · graphics card', { size: '≈ 210 MB', time: 'about 1 min' }), 'MP4 · 1920×1080 · 30 fps · ≈ 210 MB · about 1 min · graphics card')
  assert.equal(withEstimate('MP4 · 1920×1080', undefined), 'MP4 · 1920×1080', 'no estimate yet: line unchanged')
  const est = { size: '≈ 210 MB', time: 'about 1 min' }
  const m = await mount(base, [], caps, est)
  await click(m.host.querySelector('[data-testid="export-goal-share"]'))
  const line = m.host.querySelector('[data-testid="export-summary"] .export-summary-line')!.textContent ?? ''
  assert.match(line, /· 30 fps · ≈ 210 MB · about 1 min · graphics card$/)
  await m.set({ hdr: { transfer: 'hlg', refWhite: 203 } })
  assert.match(m.host.querySelector('[data-testid="export-summary"] .export-summary-line')!.textContent ?? '', /≈ 210 MB · about 1 min/, 'custom settings too')
  m.done()
})

test('3511c1a: footer estimate line and window layout rules (source)', () => {
  const est = readSource('src/renderer/src/components/ExportEstimate.tsx')
  assert.match(est, /\[p\.size, p\.time, p\.free\]\.filter\(Boolean\)\.join\(' · '\)/, 'one line: ≈ size · time · free')
  const setup = readSource('src/renderer/src/components/ExportSetup.tsx')
  assert.match(setup, /<ExportEstimateFoot expanded=\{estOpen\} onExpanded=\{setEstOpen\} \/>/, 'estimate line in the footer')
  assert.match(setup, /useState\(!!props\.openDetails\)/, 'toolbar chip still opens with the details shown')
  assert.ok(setup.indexOf('className="export-adv"') < setup.indexOf("{view === 'advanced' && checks}"), 'Advanced: nav + pane first, Before you export after')
  assert.doesNotMatch(readSource('src/renderer/src/components/ExportChecks.tsx'), /Quick choice/, 'no duplicate quick choice')
  const mix = readSource('src/renderer/src/components/music/RenderMixDialog.tsx')
  const cancelAt = mix.search(/Cancel\s*<\/Button>/)
  assert.ok(cancelAt > 0 && cancelAt < mix.indexOf('data-testid="render-start"'), 'Music footer: Cancel left of the primary')
})

test('view memory: saved Advanced reopens Advanced; Quick mode and unknown values open Normal', () => {
  assert.equal(exportViewOf('advanced', false), 'advanced')
  assert.equal(exportViewOf('advanced', true), 'normal')
  assert.equal(exportViewOf(undefined, false), 'normal')
  assert.equal(exportViewOf('weird', false), 'normal')
  const src = readSource('src/renderer/src/components/ExportSetup.tsx')
  assert.match(src, /useState<ExportView>\(\(\) => exportViewOf\(props\.exportView, props\.quick\)\)/)
  assert.match(src, /props\.onExportView\?\.\(v\)/)
})

test('unverified goals leave the grid with one reason line and a re-test link; Video lists Audio only as a reason, never a card', async () => {
  const thin = goalCapabilities([pass('mp4-h264')], false, { audioRender: false, codecs: { hevcEncode: true } })
  const { cards, notOffered } = normalCards('video', project, thin)
  assert.ok(!cards.some((c) => c.id === 'audio' || c.id === 'editor'))
  assert.deepEqual(notOffered.map((g) => g.id).sort(), ['audio', 'editor'])
  const m = await mount(base, [], thin)
  const line = m.host.querySelector('[data-testid="export-not-offered"]')!
  assert.match(line.textContent ?? '', /Another editor/)
  assert.match(line.textContent ?? '', /Audio only: Sound-only files come from the Music engine/)
  assert.equal(m.host.querySelector('[data-testid="export-goal-audio"]'), null)
  const links = [...line.querySelectorAll('button')].filter((b) => b.textContent === 'Run the test again')
  assert.equal(links.length, 1, 're-test only where a test can change it (not for Audio only)')
  await click(links[0])
  assert.equal(retests, 1)
  m.done()
  assert.deepEqual(normalSizes('share', 'vertical', '1920x1080').map((x) => x.id), ['1080x1920'], 'fixed-size destination offers only its size')
  assert.equal(normalSizes('share', 'youtube', '1920x1080')[0].label, 'Same as project (1920×1080)')
})
