import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { CENTER_MIN } from '../src/shared/advancedLayout'
import { DEFAULT_ADVANCED_LAYOUT } from '../src/shared/types'
import { MODE_LABEL, STUDIO_ACCENT } from '../src/shared/workspaceMode'
import { ESTIMATE_MIN_WIDTH, HEADER_WIDTHS, STUDIO_MODE_MIN_WIDTH, studioBarLayout, type StudioBarLayout, type StudioBarLayoutInput } from '../src/shared/headerLayout'
import { ADVANCED_GRID } from '../src/shared/studioFramework/layout'
import { allStudios, gridRegions, layoutTemplate, registerStudio, studioDescriptor, validateStudios } from '../src/shared/studioRegistry'
import { isCommandId as isCommand } from '../src/shared/commands'

/**
 * ARCH-B2 parity oracle: `studioBarLayout` exactly as it was before B2 (develop d26937ae), with the hard-coded
 * `studio === 'combined'` transport and fixed give-way order. Frozen here; the live function now reads the Music Video
 * descriptor. Any difference at any width is a visible change to the bar.
 */
function preB2StudioBarLayout(inp: StudioBarLayoutInput): StudioBarLayout {
  const W = HEADER_WIDTHS
  const width = Math.max(0, inp.width)
  const inner = width - W.padding
  const name = Math.max(W.nameMin, inp.nameWidth)
  const gap = W.gap
  const overflow: StudioBarLayout['overflow'] = []
  let mode = inp.studio !== 'music'
  let assistant = !!inp.assistant
  let estimate = true
  let search = false
  let transport: StudioBarLayout['transport'] = inp.studio === 'combined' ? 'full' : 'none'
  let timecode = inp.studio === 'combined'
  const used = (): number => {
    let n = W.studioBarMark + gap + W.studioBarPill + gap + W.studioBarTabs + gap + name + gap
    n += W.right.undo + gap // F9 (ported from lane B): Undo/Redo beside the name on every studio bar
    if (inp.studio === 'music') n += W.musicPages + gap
    if (transport === 'full') n += W.transport.full + gap
    else if (transport === 'playStop') n += W.transport.playStop + gap
    if (timecode) n += W.transportTimecode + gap
    if (estimate) n += W.right.estimate + gap
    n += W.right.export + gap
    if (search) n += W.studioSearch + gap
    if (mode) n += W.right.mode + gap
    if (assistant) n += W.right.assistant + gap
    if (overflow.length) n += W.more + gap
    return n
  }
  if (mode && (width < STUDIO_MODE_MIN_WIDTH || used() > inner)) {
    mode = false
    overflow.push('mode')
  }
  if (timecode && used() > inner) {
    timecode = false
    overflow.push('timecode')
  }
  if (transport === 'full' && used() > inner) transport = 'playStop'
  if (search && used() > inner) {
    search = false
    overflow.push('search')
  }
  if (assistant && used() > inner) {
    assistant = false
    overflow.push('assistant')
  }
  if (width < ESTIMATE_MIN_WIDTH && estimate && used() > inner) estimate = false
  // FIX-NOTES-panel-review: no `notes` input = no Notes button (parity unchanged).
  return { mode, assistant, estimate, exportBtn: true, notes: false, transport, timecode, search, overflow }
}

test('parity: studioBarLayout equals the pre-B2 algorithm for every studio, width 0-2600, AI on/off, name widths', () => {
  let n = 0
  for (const studio of ['video', 'music', 'combined'] as const) {
    for (const assistant of [false, true]) {
      for (const nameWidth of [0, 90, 180, 320]) {
        for (let width = 0; width <= 2600; width += 1) {
          const inp = { width, studio, assistant, nameWidth }
          assert.deepEqual(studioBarLayout(inp), preB2StudioBarLayout(inp), JSON.stringify(inp))
          n++
        }
      }
    }
  }
  assert.ok(n > 60000)
})

/**
 * FIX-ARCH-B2 #1: what the Music Video bar really draws with a song loaded, in CSS px (measured by
 * planning/app/checks/arch-b2-song-bar.mjs in the built app: Demo Combined, 1440x900 / 1920x1080). The fit must keep
 * this inside the window so Export video, More and AI are never clipped.
 */
function drawnSongBar(l: StudioBarLayout, width: number, assistantShown: boolean): number {
  const gap = 8
  const items: number[] = [22, 173, 224, 165, 72] // mark, page pill, studio tabs, name, Undo/Redo
  if (l.transport !== 'none') {
    let slot = l.transport === 'full' ? 259 : 70
    if (l.timecode) slot += gap + 129
    if (l.timecode && l.bars) slot += gap + 148
    if (l.transport === 'full' && slot >= 560) slot += 39 // « 1x » replaces the speed select
    items.push(12 + slot)
  }
  if (l.estimate) items.push(width <= 1440 ? 69 : 128)
  items.push(103) // Export video
  if (l.mode) items.push(152)
  if (l.overflow.length) items.push(68) // More ▾
  if (l.assistant && assistantShown) items.push(37)
  return 24 + 24 + items.reduce((a, b) => a + b, 0) + gap * (items.length - 1)
}

test('song loaded: Export video, More and AI stay inside the Music Video bar at 1100-1920 (AI on/off)', () => {
  // 1100 is the app minWidth; 1024 is below it and is not a target for the song-bar fit.
  for (const width of [1100, 1280, 1366, 1440, 1600, 1920]) {
    for (const assistant of [false, true]) {
      const l = studioBarLayout({ width, studio: 'combined', assistant, nameWidth: 165, song: true })
      assert.equal(l.exportBtn, true)
      assert.equal(typeof l.bars, 'boolean', 'bars is reported with a song')
      if (l.bars) assert.equal(l.timecode, true, 'BAR|BEAT|TICK never without the timecode')
      assert.ok(drawnSongBar(l, width, assistant) <= width, `${width} ai=${assistant}: drawn ${drawnSongBar(l, width, assistant)} > ${width} ${JSON.stringify(l)}`)
      assert.equal(l.estimate, true)
    }
  }
  // 1440x900 (POLISH-B5): TIMECODE stays; AI moves into More so Export never clips; BAR|BEAT|TICK already gave way.
  const r1440 = studioBarLayout({ width: 1440, studio: 'combined', assistant: true, nameWidth: 165, song: true })
  assert.equal(r1440.transport, 'full')
  assert.equal(r1440.timecode, true)
  assert.equal(r1440.bars, false)
  assert.equal(r1440.assistant, false)
  assert.ok(r1440.overflow.includes('assistant') || r1440.overflow.includes('mode'))
  // 1920: everything, including both counters.
  const r1920 = studioBarLayout({ width: 1920, studio: 'combined', assistant: true, nameWidth: 165, song: true })
  assert.deepEqual([r1920.mode, r1920.transport, r1920.timecode, r1920.bars, r1920.assistant], [true, 'full', true, true, true])
  // At 1366 with a song, TIMECODE and AI both give way (More keeps them reachable).
  const mid = studioBarLayout({ width: 1366, studio: 'combined', assistant: true, nameWidth: 165, song: true })
  assert.equal(mid.timecode, false)
  assert.equal(mid.bars, false)
  // Wider: TIMECODE + AI return with the long estimate chip.
  const above = studioBarLayout({ width: 1600, studio: 'combined', assistant: true, nameWidth: 165, song: true })
  assert.deepEqual([above.timecode, above.bars, above.assistant], [true, false, true])
  // Without a song the layout is the pre-B2 one (no `bars` key; the parity test above covers every width).
  assert.equal('bars' in studioBarLayout({ width: 1440, studio: 'combined', assistant: true, nameWidth: 165 }), false)
  assert.equal('bars' in studioBarLayout({ width: 1440, studio: 'video', assistant: true, nameWidth: 165, song: true }), false)
})

test('Music Video descriptor: registered, valid, same label/accent/template as before; Video and Music not registered yet', () => {
  assert.deepEqual(validateStudios(), [])
  assert.deepEqual(allStudios().map((s) => s.id), ['combined'])
  const mv = studioDescriptor('combined')!
  assert.equal(mv.label, MODE_LABEL.combined)
  assert.deepEqual({ ...mv.accent }, STUDIO_ACCENT.combined)
  assert.equal(mv.layoutTemplate, ADVANCED_GRID)
  assert.equal(mv.bar.centre.kind, 'transport')
  assert.equal(mv.transport, 'linked')
  assert.deepEqual([...mv.bar.actions], ['file.export'])
  for (const c of [...mv.bar.actions, ...mv.emptyActions]) assert.ok(isCommand(c), c)
  assert.equal(studioDescriptor('video'), undefined)
  assert.equal(studioDescriptor('music'), undefined)
  assert.ok(Object.isFrozen(mv) && Object.isFrozen(mv.bar) && Object.isFrozen(mv.bar.hideOrder))
})

test('registerStudio refuses a duplicate id, raw colours, an unknown template and a bad hideOrder', () => {
  const base = studioDescriptor('combined')!
  assert.deepEqual(registerStudio({ ...base }).map((e) => e.problem), ['already registered'])
  const fresh = { ...base, id: 'test.studio' }
  assert.ok(registerStudio({ ...fresh, accent: { from: '#ff0000', to: 'var(--audio)' } }).some((e) => e.field === 'accent'))
  assert.ok(registerStudio({ ...fresh, layoutTemplate: 'nope' }).some((e) => e.field === 'layoutTemplate'))
  assert.ok(registerStudio({ ...fresh, bar: { ...base.bar, hideOrder: ['mode', 'mode'] as never } }).some((e) => e.field === 'bar.hideOrder'))
  assert.ok(registerStudio({ ...fresh, bar: { ...base.bar, actions: [] } }).some((e) => e.field === 'bar.actions'))
  assert.equal(studioDescriptor('test.studio'), undefined)
})

test('parity: advanced-grid template equals AdvancedView LIMITS/TITLES/REGION_PANEL and DEFAULT_ADVANCED_LAYOUT', () => {
  const g = gridRegions(ADVANCED_GRID)!
  assert.deepEqual(
    { ...g },
    {
      left: { min: 240, max: 900, default: DEFAULT_ADVANCED_LAYOUT.left, title: 'Library', panel: 'library' },
      right: { min: 260, max: 700, default: DEFAULT_ADVANCED_LAYOUT.right, title: 'Properties', panel: 'properties' },
      bottom: { min: 90, max: 600, default: DEFAULT_ADVANCED_LAYOUT.bottom, title: 'Timeline', panel: 'timeline' }
    }
  )
  assert.equal(layoutTemplate(ADVANCED_GRID)!.regions.find((r) => r.id === 'center')!.min, CENTER_MIN)
  assert.equal(gridRegions('nope'), undefined)
  // The pre-B2 constants AdvancedView keeps for Video (G2: Video's path is unchanged until B3a).
  const src = readFileSync('src/renderer/src/components/AdvancedView.tsx', 'utf8')
  assert.match(src, /const LIMITS: Record<Region, \[number, number\]> = \{ left: \[240, 900\], right: \[260, 700\], bottom: \[90, 600\] \}/)
  assert.match(src, /const TITLES: Record<Region, string> = \{ left: 'Library', right: 'Properties', bottom: 'Timeline' \}/)
  assert.match(src, /const REGION_PANEL: Partial<Record<Region, PanelId>> = \{ left: 'library', right: 'properties', bottom: 'timeline' \}/)
})
