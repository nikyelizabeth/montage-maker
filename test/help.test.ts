import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cleanTooltips, DEFAULT_TOOLTIPS, TOOLTIP_DELAYS } from '../src/shared/help'
import { placeCard, placeTip } from '../src/shared/placement'
import { pageTour, TOURS, type TourView } from '../src/shared/tours'
import { HELP_TOPICS, helpTopic, searchHelp } from '../src/shared/helpTopics'
import { DEFAULT_AUTO_LOCK } from '../src/shared/library'
import { DEFAULT_CONVERT } from '../src/shared/convert'
import { DEFAULT_PERFORMANCE } from '../src/shared/perf'
import { DEFAULT_RENDER_SETTINGS, DEFAULT_UI, type AppSettings } from '../src/shared/types'
import { applyDraft, cleanDraft, draftFrom, setupChanges } from '../src/shared/setup'

const view = { width: 1000, height: 700 }
const overlaps = (a: { left: number; top: number; width: number; height: number }, b: { left: number; top: number; width: number; height: number }): boolean =>
  a.left < b.left + b.width && b.left < a.left + a.width && a.top < b.top + b.height && b.top < a.top + a.height

test('tooltips sit below the control, or above near the bottom, never over it, and inside the window', () => {
  const tip = { width: 200, height: 40 }
  const ctl = { left: 400, top: 100, width: 80, height: 30 }
  const below = placeTip({ ...ctl, bottom: ctl.top + ctl.height }, tip, view)
  assert.ok(below.top >= ctl.top + ctl.height)
  const low = { left: 400, top: 660, width: 80, height: 30 }
  const above = placeTip({ ...low, bottom: low.top + low.height }, tip, view)
  assert.ok(above.top + tip.height <= low.top)
  for (const c of [ctl, low, { left: 0, top: 0, width: 20, height: 20 }, { left: 980, top: 300, width: 20, height: 20 }]) {
    const p = placeTip({ ...c, bottom: c.top + c.height }, tip, view)
    assert.ok(!overlaps({ ...p, ...tip }, c), JSON.stringify(c))
    assert.ok(p.left >= 0 && p.left + tip.width <= view.width && p.top >= 0 && p.top + tip.height <= view.height)
  }
})

test('tour cards go beside the highlighted control and stay inside the window', () => {
  const card = { width: 340, height: 180 }
  for (const t of [
    { left: 10, top: 10, width: 300, height: 40 }, // top bar: below
    { left: 300, top: 600, width: 200, height: 60 }, // near the bottom: above
    { left: 10, top: 60, width: 300, height: 620 }, // tall column: to the right
    { left: 650, top: 60, width: 340, height: 620 } // tall column on the right: to the left
  ]) {
    const p = placeCard(t, card, view)
    assert.ok(!overlaps({ ...p, ...card }, t), JSON.stringify(t))
    assert.ok(p.left >= 0 && p.left + card.width <= view.width && p.top >= 0 && p.top + card.height <= view.height)
  }
  // No side has room: a corner that leaves the control uncovered.
  const band = { left: 0, top: 200, width: 1000, height: 310 }
  const corner = placeCard(band, card, view)
  assert.ok(!overlaps({ ...corner, ...card }, band), JSON.stringify(corner))
  // Nothing to point at: centred.
  const c = placeCard(null, card, view)
  assert.deepEqual(c, { left: (view.width - card.width) / 2, top: (view.height - card.height) / 2 })
  // A control as large as the window: still inside it.
  const big = placeCard({ left: 0, top: 0, width: 1000, height: 700 }, card, view)
  assert.ok(big.left + card.width <= view.width && big.top + card.height <= view.height)
})

test('saved tooltip settings are checked and snap to the offered delays', () => {
  assert.equal(cleanTooltips(undefined), undefined)
  assert.equal(cleanTooltips({ show: true }), undefined)
  assert.deepEqual(cleanTooltips({ show: false, delayMs: 480 }), { show: false, delayMs: 500 })
  assert.deepEqual(cleanTooltips({ delayMs: 99999 }), { show: true, delayMs: 2000 })
  assert.ok(TOOLTIP_DELAYS.some((d) => d.ms === DEFAULT_TOOLTIPS.delayMs))
})

test('every workspace has a tour; steps are complete and only reveal known sections', () => {
  const ids = new Set(TOURS.map((t) => t.id))
  assert.equal(ids.size, TOURS.length)
  for (const v of ['montage', 'library', 'convert', 'split', 'jobs'] as TourView[]) {
    assert.equal(pageTour(v, 'quick').view, v)
    assert.equal(pageTour(v, 'advanced').view, v)
  }
  assert.equal(pageTour('montage', 'advanced').id, 'advanced')
  const sections = new Set(['media', 'layout', 'lengths', 'music', 'overview', 'clips', 'layers', 'text', 'effects', 'sound', 'output', 'batch', 'quickAdvanced'])
  for (const t of TOURS) {
    assert.ok(t.steps.length >= 2, t.id)
    assert.ok(t.steps.some((s) => !s.optional) || t.view === 'split' || t.view === 'library', `${t.id} needs a step that always shows`)
    for (const s of t.steps) {
      assert.ok(s.target && s.title && s.body.length > 20, `${t.id}: ${s.title}`)
      // Show-me callout (NotifyHelpV2): one short sentence per step.
      assert.ok(s.body.length <= 80 && /^[^.!?]+[.!?]$/.test(s.body), `${t.id}: ${s.title} must be one short sentence`)
      assert.ok(!s.reveal || sections.has(s.reveal), String(s.reveal))
      assert.doesNotThrow(() => s.target.split(',').forEach((x) => assert.ok(x.trim())))
    }
  }
})

const settings = (): AppSettings => ({
  outputDir: 'D:\\Videos\\Montage Maker',
  ui: { ...DEFAULT_UI },
  render: { ...DEFAULT_RENDER_SETTINGS },
  taskConcurrency: 2,
  convertPresets: [],
  convert: { ...DEFAULT_CONVERT },
  performance: { ...DEFAULT_PERFORMANCE }
})

test('setup can turn tooltips off or change their delay, and offers the Tutorial without saving that as a setting', () => {
  const s = settings()
  const d = draftFrom(s, DEFAULT_AUTO_LOCK)
  assert.equal(d.tips, DEFAULT_TOOLTIPS.delayMs)
  assert.equal(d.openTutorial, false)
  const off = applyDraft(s, { ...d, tips: 'off', openTutorial: true })
  assert.deepEqual(off.ui.tips, { show: false, delayMs: DEFAULT_TOOLTIPS.delayMs })
  assert.equal('openTutorial' in off, false)
  assert.equal(draftFrom(off, DEFAULT_AUTO_LOCK).tips, 'off')
  const long = applyDraft(s, { ...d, tips: 1000 })
  assert.deepEqual(long.ui.tips, { show: true, delayMs: 1000 })
  assert.ok(setupChanges(d, { ...d, tips: 'off' }).some((c) => c.startsWith('Tooltips: Off')))
  // A saved draft with an unknown delay falls back to the current choice.
  assert.equal(cleanDraft({ ...d, tips: 333 }, d).tips, d.tips)
  assert.equal(cleanDraft({ ...d, tips: 'off' }, d).tips, 'off')
})

test('the Tutorial has every topic the spec lists, with valid links and tours, and search finds them', () => {
  const ids = HELP_TOPICS.map((t) => t.id)
  assert.equal(new Set(ids).size, 19)
  assert.equal(searchHelp('new chat rename delete chats')[0]?.id, 'assistant')
  assert.equal(searchHelp('search by meaning')[0]?.id, 'media-search')
  assert.equal(searchHelp('background video')[0]?.id, 'backgrounds')
  assert.equal(searchHelp('outro')[0]?.id, 'scenes')
  const tours = new Set(TOURS.map((t) => t.id))
  for (const t of HELP_TOPICS) {
    assert.ok(t.title && t.summary && t.sections.length >= 2, t.id)
    for (const s of t.sections) assert.ok((s.text?.length ?? 0) + (s.steps?.length ?? 0) + (s.points?.length ?? 0) > 0, `${t.id}: empty section`)
    assert.ok(!t.tour || tours.has(t.tour), `${t.id}: tour ${t.tour}`)
    for (const r of t.related ?? []) assert.ok(ids.includes(r) && r !== t.id, `${t.id} → ${r}`)
    assert.equal(helpTopic(t.id), t)
  }
  assert.deepEqual(searchHelp('  ').map((t) => t.id), ids)
  assert.equal(searchHelp('recovery key')[0].id, 'protection')
  assert.equal(searchHelp('keyframe')[0]?.id, 'split-trim')
  assert.deepEqual(searchHelp('zzzz-nothing'), [])
  // Things that aren't built are not taught as working.
  const all = JSON.stringify(HELP_TOPICS).toLowerCase()
  assert.ok(!/ai organi[sz]/.test(all) || /not (yet )?(built|available)/.test(all))
})
