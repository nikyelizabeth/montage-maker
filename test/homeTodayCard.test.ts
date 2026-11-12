import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import {
  HOME_BOX_LABEL,
  HOME_SIDE_BOXES,
  defaultHomeLayout,
  homeTodayOrder,
  isBoxHidden,
  repairHomeLayout,
  toggleBoxHidden,
  visibleSideBoxes
} from '../src/shared/homeLayout'
import { todayRowsFor, type TodayStepEntry } from '../src/renderer/src/store/todaySteps'

const hub = readFileSync('src/renderer/src/components/HubView.tsx', 'utf8')
const layoutSrc = readFileSync('src/shared/homeLayout.ts', 'utf8')

test('registry: Today + Storage + Week are hideable Home boxes', () => {
  assert.ok(HOME_SIDE_BOXES.includes('side:storage'))
  assert.equal(HOME_BOX_LABEL.today, 'Today card')
  assert.equal(HOME_BOX_LABEL.week, 'This week summary')
  assert.equal(HOME_BOX_LABEL['side:storage'], 'Storage (sidebar)')
  assert.ok(layoutSrc.includes("'today'"))
  assert.ok(layoutSrc.includes("'week'"))
  let l = defaultHomeLayout()
  assert.ok(visibleSideBoxes(l).includes('side:storage'))
  assert.equal(isBoxHidden(l, 'today'), false)
  assert.equal(isBoxHidden(l, 'week'), false)
  l = toggleBoxHidden(l, 'today')
  assert.equal(isBoxHidden(l, 'today'), true)
  l = toggleBoxHidden(l, 'week')
  assert.equal(isBoxHidden(l, 'week'), true)
  l = repairHomeLayout(l)
  assert.ok(l.hiddenBoxes.includes('today'))
  assert.ok(l.hiddenBoxes.includes('week'))
})

test('HubView: Today + week + resume + health + pinned tools surfaces', () => {
  assert.match(hub, /data-hub="today"/)
  assert.match(hub, /data-hub="today-empty"/)
  assert.match(hub, /data-hub="today-row"/)
  assert.match(hub, /data-hub="side-storage"/)
  assert.match(hub, /data-hub="week"/)
  assert.match(hub, /data-hub="continue-at"/)
  assert.match(hub, /data-hub="health-badge"/)
  // Round 4 fix: no separate pinned strip (pinned tools sort first in the one grid); help text sits behind an InfoTip.
  assert.doesNotMatch(hub, /data-hub="pinned-tools"/)
  assert.match(hub, /pinsFirst\(visibleToolsBoxes\(layout\), toolPins\)/)
  assert.match(hub, /<InfoTip topic="Tools">/)
  assert.doesNotMatch(hub, /<p className="muted small">(These work without a project|Clean-up never deletes)/)
  assert.match(hub, /data-hub="tool-pin"/)
  assert.doesNotMatch(hub, /data-hub="mode-badge"/)
  // One safe clean-up action: a single confirm listing the categories, then the existing clear per kind.
  assert.match(hub, /data-hub="storage-cleanup"/)
  assert.doesNotMatch(hub, /data-hub=\{`storage-clear-/)
  assert.equal((hub.match(/window\.confirm\(`Clean up/g) ?? []).length, 1)
  assert.match(hub, /for \(const p of kinds\) await clearHomeStorage\(p\.kind\)/)
  assert.match(hub, /data-hub="storage-bar"/)
  assert.match(hub, /disabled=\{busy \|\| !cleanable\}/)
  assert.doesNotMatch(hub, /clearHomeStorage\('backups'\)/)
  assert.match(hub, /Never deletes source media|never deletes source media/i)
  const store = readFileSync('src/renderer/src/store/homeStorage.ts', 'utf8')
  assert.match(store, /window\.api\.storage\.clear/)
  assert.match(store, /window\.api\.storage\.info/)
  assert.match(hub, /data-hub-box="today"/)
  assert.match(hub, /data-hub-box="week"/)
  // Rows are real <button> elements (keyboard reachable).
  assert.match(hub, /className="hub-today-row"/)
  assert.match(hub, /type="button"/)
})

test('Today card sits directly after Recent projects in the default and in saved layouts', () => {
  const def = defaultHomeLayout()
  const rank = (l: { order: readonly string[] }): string[] => {
    const items: [number, string][] = l.order.map((s, i) => [i * 2, s])
    items.push([homeTodayOrder(l), 'today'])
    return items.sort((a, b) => a[0] - b[0]).map((x) => x[1])
  }
  const r = rank(def)
  assert.equal(r[r.indexOf('recent') + 1], 'today')
  assert.ok(r.indexOf('today') < r.indexOf('tools'))
  const saved = repairHomeLayout({ order: ['tools', 'recent', 'create', 'continue', 'bookmarks'] })
  const rs = rank(saved)
  assert.equal(rs[rs.indexOf('recent') + 1], 'today')
  assert.deepEqual(rs.filter((x) => x !== 'today'), saved.order)
})

test('todayRowsFor: never invents steps for unread recent files', () => {
  const profile = `__today_test_${Date.now()}`
  const live: TodayStepEntry = {
    file: 'C:/a.montage.json',
    name: 'Sunset',
    label: 'finish Vox comp',
    kind: 'comp',
    at: 1
  }
  // Fresh profile key — recent B is omitted (never invent Up to date).
  assert.deepEqual(
    todayRowsFor(profile, ['C:/a.montage.json', 'C:/b.montage.json'], live).map((r) => r.file),
    ['C:/a.montage.json']
  )
})
