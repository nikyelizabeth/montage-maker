import { test } from 'node:test'
import assert from 'node:assert/strict'
import { pathKey } from '../src/shared/sceneCollapse'
import {
  clampLabelW,
  defaultTimelineView,
  LABEL_W_DEFAULT,
  LABEL_W_MAX,
  LABEL_W_MIN,
  MAX_EXPANDED,
  MAX_HIDDEN_ROWS,
  parseTimelineView,
  pruneOrder,
  sameTimelineView,
  stepForHeight
} from '../src/shared/timelineView'
import { stepRowHeight } from '../src/shared/timelineLayout'
import { applyUi, emptyUi, parseUiIntent } from '../src/shared/uiSync'

test('the default view state is valid and round-trips through JSON', () => {
  const d = defaultTimelineView()
  assert.deepEqual(parseTimelineView(JSON.parse(JSON.stringify(d))), d)
  const v = { zoom: 42.5, scrollX: 1200, hiddenRows: [3, 1, 3], rowStep: -1.5, labelW: 120, density: 'large', expanded: ['t1', 't2'] }
  const p = parseTimelineView(JSON.parse(JSON.stringify(v)))
  assert.deepEqual(p, {
    zoom: 42.5,
    scrollX: 1200,
    hiddenRows: [1, 3],
    rowStep: -1.5,
    labelW: 120,
    density: 'large',
    expanded: ['t1', 't2'],
    collapsedGroups: [],
    sbMode: 'tiles',
    sbOpen: [],
    waveformZoom: 1
  })
  assert.ok(p && sameTimelineView(p, parseTimelineView(p)!))
})

test('missing fields take defaults; out-of-range or oversized input is refused', () => {
  assert.deepEqual(parseTimelineView({}), defaultTimelineView())
  const bads: unknown[] = [
    null,
    'x',
    [],
    { zoom: 0 },
    { zoom: -1 },
    { zoom: 'a' },
    { zoom: Infinity },
    { scrollX: -1 },
    { scrollX: NaN },
    { hiddenRows: [-1] },
    { hiddenRows: [1.5] },
    { hiddenRows: 'x' },
    { hiddenRows: new Array(MAX_HIDDEN_ROWS + 1).fill(1) },
    { rowStep: 99 },
    { rowStep: '1' },
    { labelW: LABEL_W_MIN - 1 },
    { labelW: LABEL_W_MAX + 1 },
    { density: 'huge' },
    { expanded: [1] },
    { expanded: ['x'.repeat(201)] },
    { expanded: new Array(MAX_EXPANDED + 1).fill('a') },
    { waveformZoom: 0 },
    { waveformZoom: 9 },
    { waveformZoom: 'x' }
  ]
  for (const b of bads) assert.equal(parseTimelineView(b), null, JSON.stringify(b)?.slice(0, 60))
})

test('waveformZoom is view-only, clamped 1..8, and compared by sameTimelineView', () => {
  assert.equal(defaultTimelineView().waveformZoom, 1)
  const z = parseTimelineView({ waveformZoom: 2.5 })
  assert.equal(z?.waveformZoom, 2.5)
  assert.equal(sameTimelineView(defaultTimelineView(), { ...defaultTimelineView(), waveformZoom: 2 }), false)
  assert.ok(sameTimelineView(z!, parseTimelineView(z!)!))
})

test('collapsing groups is view-only: no export, render or project code reads the timeline view state', async () => {
  const { readdirSync, statSync } = await import('node:fs')
  const { readSource } = await import('./helpers/source')
  const { join } = await import('node:path')
  const walk = (dir: string): string[] =>
    readdirSync(dir).flatMap((n) => {
      const p = join(dir, n)
      return statSync(p).isDirectory() ? walk(p) : p.endsWith('.ts') ? [p] : []
    })
  const files = [...walk('src/main'), ...walk('src/shared/montage'), ...walk('src/shared/oplayer')]
  assert.ok(files.length > 20)
  for (const f of files) {
    const s = readSource(f)
    assert.ok(!/collapsedGroups|timelineView/.test(s), `${f} must not read the timeline view state`)
  }
})

test('collapsedGroups: closed list, de-duplicated, ordered; unknown or oversized input is refused', () => {
  assert.deepEqual(parseTimelineView({ collapsedGroups: ['text', 'panels', 'text'] })!.collapsedGroups, ['panels', 'text'])
  assert.equal(parseTimelineView({ collapsedGroups: ['nope'] }), null)
  assert.equal(parseTimelineView({ collapsedGroups: 'panels' }), null)
  assert.equal(parseTimelineView({ collapsedGroups: ['panels', 'music', 'text', 'backgrounds', 'overlays', 'panels'] }), null)
  const a = parseTimelineView({ collapsedGroups: ['panels'] })!
  assert.ok(!sameTimelineView(a, defaultTimelineView()))
})

test('storyboard mode and opened outline entries: validated, de-duplicated, bounded', () => {
  assert.equal(defaultTimelineView().sbMode, 'tiles')
  const v = parseTimelineView({ sbMode: 'outline', sbOpen: ['s1', 's1', 's1|panels'] })
  assert.equal(v?.sbMode, 'outline')
  assert.deepEqual(v?.sbOpen, ['s1', 's1|panels'])
  assert.equal(parseTimelineView({ sbMode: 'grid' }), null)
  assert.equal(parseTimelineView({ sbOpen: [1] }), null)
  assert.equal(parseTimelineView({ sbOpen: ['x'.repeat(201)] }), null)
  assert.equal(parseTimelineView({ sbOpen: Array.from({ length: MAX_EXPANDED + 1 }, (_, i) => `s${i}`) }), null)
  const a = defaultTimelineView()
  assert.equal(sameTimelineView(a, { ...a, sbMode: 'outline' }), false)
  assert.equal(sameTimelineView(a, { ...a, sbOpen: ['s1'] }), false)
})

test('label width is clamped to 46..240', () => {
  assert.equal(clampLabelW(10), LABEL_W_MIN)
  assert.equal(clampLabelW(1000), LABEL_W_MAX)
  assert.equal(clampLabelW(100.4), 100)
  assert.equal(clampLabelW(NaN), LABEL_W_DEFAULT)
  assert.ok(LABEL_W_DEFAULT >= 76, 'wide enough for "Panel 3" in the default view')
})

test('dragging to a row height gives the step that produces it', () => {
  for (const [base, target] of [[20, 30], [20, 12], [12, 12], [24, 100]] as const) {
    const s = stepForHeight(base, target)
    assert.ok(Math.abs(stepRowHeight(base, s) - target) <= 1, `${base}->${target} step ${s}`)
  }
  assert.equal(stepForHeight(0, 10), 0)
  assert.equal(stepForHeight(10, -3), 0)
})

test('a view may set timelineView only with a well formed state', () => {
  const ok = parseUiIntent({ kind: 'set', key: 'timelineView', value: { zoom: 10, labelW: 80 } })
  assert.equal(ok?.kind, 'set')
  assert.deepEqual(ok && ok.kind === 'set' ? ok.value : null, { ...defaultTimelineView(), zoom: 10, labelW: 80 })
  assert.equal(parseUiIntent({ kind: 'set', key: 'timelineView', value: { labelW: 5000 } }), null)
  assert.equal(parseUiIntent({ kind: 'set', key: 'timelineView', value: 'x' }), null)
  // The patch a pop-out receives replaces its copy.
  const s = applyUi(emptyUi(), { kind: 'state', patch: { timelineView: { ...defaultTimelineView(), zoom: 3 } } })
  assert.equal(s.timelineView.zoom, 3)
})

test('project view-state keys are short, stable and never contain the path', () => {
  const p = 'C:\\Users\\someone\\Videos\\holiday.mmproj'
  assert.equal(pathKey(p), pathKey(p))
  assert.notEqual(pathKey(p), pathKey(p + '2'))
  assert.ok(!pathKey(p).includes('holiday'))
  assert.equal(pathKey(null), '')
})

test('remembered projects are bounded: the oldest are dropped, a repeat moves to the end', () => {
  const order = Array.from({ length: 205 }, (_, i) => 'k' + i)
  const r = pruneOrder(order, 200)
  assert.equal(r.order.length, 200)
  assert.deepEqual(r.drop, ['k0', 'k1', 'k2', 'k3', 'k4'])
  const again = pruneOrder(['a', 'b', 'a', 'c'], 10)
  assert.deepEqual(again.order, ['b', 'a', 'c'])
  assert.deepEqual(again.drop, [])
})

test('Combined lane names: V5 wording for unnamed panels and the Text group; named panels keep their label', async () => {
  const { combinedPanelName, combinedGroupName, combinedLabelW, LABEL_W_COMBINED_DEFAULT } = await import('../src/shared/timelineView')
  assert.equal(combinedPanelName(0, undefined, 'Panel 1'), 'Main')
  assert.equal(combinedPanelName(1, '', 'Panel 2'), 'B-roll')
  assert.equal(combinedPanelName(2, undefined, 'Panel 3'), 'B-roll 2')
  assert.equal(combinedPanelName(1, 'Drone', 'Panel 2 - Drone'), 'Panel 2 - Drone')
  assert.equal(combinedGroupName('Text'), 'Titles / Captions')
  assert.equal(combinedGroupName('Overlays'), 'Overlays')
  assert.equal(combinedLabelW(LABEL_W_DEFAULT), LABEL_W_COMBINED_DEFAULT)
  assert.equal(combinedLabelW(120), 120)
})
