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
  return { mode, assistant, estimate, exportBtn: true, transport, timecode, search, overflow }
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
