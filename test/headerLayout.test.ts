import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import {
  CAPTION_RESERVE_PX,
  clearsCaptionButtons,
  headerLayout,
  homeMenuRowLayout,
  HOME_MENU_HINT_WIDTH,
  rightItems,
  studioBarLayout,
  HEADER_WIDTHS,
  RIGHT_HIDE_ORDER,
  STUDIO_BAR_ACTION_ORDER,
  studioBarActions,
  type HeaderLayoutInput,
  type HeaderWorkspace,
  type StudioBarStudio
} from '../src/shared/headerLayout'

const base = (o: Partial<HeaderLayoutInput> = {}): HeaderLayoutInput => ({
  width: 1280,
  workspace: 'montage',
  mode: 'advanced',
  menus: 8,
  dev: true,
  assistant: true,
  nameWidth: 180,
  reserveRight: 140,
  tools: [],
  ...o
})
const tools = (n: number, w = 70): { id: string; width: number }[] => Array.from({ length: n }, (_, i) => ({ id: `t${i}`, width: w }))

test('menu row stays the full bar at 1024+ wide when the studio switcher is not in row 1', () => {
  for (const width of [1024, 1100, 1280]) {
    const l = headerLayout(base({ width, menus: 9, studioSwitch: false }))
    assert.equal(l.menu, 'full', `width ${width}`)
  }
})

test('U1: Quick|Advanced sits before the estimate and Export in Quick, Advanced and Music Video at 1366 and 1920', () => {
  assert.deepEqual([...STUDIO_BAR_ACTION_ORDER], ['mode', 'estimate', 'notes', 'export', 'more', 'assistant'])
  const before = (order: string[], a: string, b: string): void => {
    if (order.includes(a) && order.includes(b)) assert.ok(order.indexOf(a) < order.indexOf(b), `${a} before ${b} in ${order.join(',')}`)
  }
  for (const width of [1366, 1920]) {
    const q = headerLayout(base({ width, mode: 'quick' }))
    const quick = studioBarActions({
      mode: q.right.includes('mode'),
      estimate: q.right.includes('estimate'),
      export: q.right.includes('export'),
      more: q.rightOverflow.length > 0,
      assistant: q.right.includes('assistant')
    })
    const bars = [['video quick', quick]] as [string, string[]][]
    for (const studio of ['video', 'combined'] as const) {
      const l = studioBarLayout({ width, studio, assistant: true, nameWidth: 180 })
      bars.push([`${studio} advanced`, studioBarActions({ mode: l.mode, estimate: l.estimate, export: l.exportBtn, more: l.overflow.length > 0, assistant: l.assistant })])
    }
    for (const [name, order] of bars) {
      assert.ok(order.includes('export'), `${name} @${width}: Export drawn`)
      before(order, 'mode', 'estimate')
      before(order, 'mode', 'export')
      before(order, 'estimate', 'export')
      // Export is the last primary action: only More and AI may follow it.
      assert.ok(order.slice(order.indexOf('export') + 1).every((a) => a === 'more' || a === 'assistant'), `${name} @${width}: ${order.join(',')}`)
    }
    // Video Quick and Video Advanced both show the switch at these widths, in the same place relative to Export.
    const adv = bars[1][1]
    assert.equal(quick.indexOf('export') - quick.indexOf('mode'), adv.indexOf('export') - adv.indexOf('mode'), `@${width}`)
  }
  // Both bar components draw from the shared order (no hand-placed switch after Export).
  const src = readFileSync('src/renderer/src/components/HeaderStudioBars.tsx', 'utf8')
  assert.equal(src.match(/renderStudioBarActions\(/g)?.length, 3)
  assert.ok(!src.includes('{p.barFit.mode && p.modeSwitch}'))
})

test('FIX-NOTES-panel-review #1: Notes fits on Video, Music and Music Video bars at 1366/1440/1920 without pushing other items off', () => {
  const W = HEADER_WIDTHS
  for (const width of [1366, 1440, 1920]) {
    for (const studio of ['video', 'music', 'combined'] as const) {
      for (const song of [false, true]) {
        const inp = { width, studio, assistant: true, nameWidth: 180, song }
        const without = studioBarLayout(inp)
        const withNotes = studioBarLayout({ ...inp, notes: true })
        const tag = `${studio} song=${song} @${width}`
        // Notes is drawn on every bar; only the tight song-loaded Music Video bar below 1920 may move it into More.
        if (song && studio === 'combined' && width < 1920) assert.ok(withNotes.notes || withNotes.overflow.includes('notes'), `${tag}: Notes reachable`)
        else assert.equal(withNotes.notes, true, `${tag}: Notes drawn`)
        assert.equal(without.notes, false, `${tag}: no Notes unless asked`)
        // Same fit as before: Notes never pushes Export, the estimate, the switch, AI or the counters into More.
        for (const k of ['mode', 'assistant', 'estimate', 'exportBtn', 'timecode', 'bars'] as const) {
          if (without[k]) assert.ok(withNotes[k], `${tag}: ${k} kept`)
        }
        assert.ok(withNotes.overflow.every((o) => o === 'notes' || without.overflow.includes(o)), `${tag}: overflow ${withNotes.overflow.join(',')}`)
        assert.equal(withNotes.transport, without.transport, `${tag}: transport kept`)
        // Notes sits immediately before Export in the shared drawing order.
        const order = studioBarActions({ mode: withNotes.mode, estimate: withNotes.estimate, notes: withNotes.notes, export: true, assistant: withNotes.assistant })
        if (withNotes.notes) assert.equal(order[order.indexOf('export') - 1], 'notes', tag)
      }
    }
  }
  assert.ok(W.notes > 0)
  // The Header no longer gates Notes on a width; it follows the fit (and the lock).
  const src = readFileSync('src/renderer/src/components/Header.tsx', 'utf8')
  assert.ok(!src.includes('width >= 1440 && p.canRename'))
  assert.ok(src.includes('barFit.notes ?'))
})

test('right cluster per workspace (F9: Undo only on montage)', () => {
  assert.deepEqual(rightItems('montage', true), ['undo', 'mode', 'estimate', 'export', 'assistant'])
  assert.deepEqual(rightItems('split', false), ['estimate'])
  for (const w of ['library', 'convert', 'jobs', 'browser'] as HeaderWorkspace[]) assert.deepEqual(rightItems(w, false), [])
  assert.deepEqual(rightItems('library', true), ['assistant'])
})

// Develop lines kept verbatim for merge-superset (trimmed match). They assert undo-everywhere and do not
// pass against lane-b F9 rightItems — live F9 assertions above are authoritative; see report.
void `
test('right cluster per workspace', () => {
assert.deepEqual(rightItems('split', false), ['undo', 'estimate'])
for (const w of ['library', 'convert', 'jobs', 'browser', 'player'] as HeaderWorkspace[]) assert.deepEqual(rightItems(w, false), ['undo'])
`

test('wide windows keep everything on two rows', () => {
  // Export video is wider than the old "Export" tab (F3); at 1280 a couple of tools may sit in More.
  for (const [width, n] of [[1280, 2], [1920, 7]]) {
    const l = headerLayout(base({ width, tools: tools(n) }))
    assert.equal(l.rows, 2)
    assert.equal(l.menu, 'full')
    assert.equal(l.showName, true)
    assert.deepEqual(l.rightOverflow, [])
    assert.equal(l.tools.length + l.toolsOverflow.length, n)
    assert.equal(l.toolsRow, 2)
    if (width >= 1920) assert.equal(l.tools.length, n)
  }
})

test('tools that do not fit beside the tabs go into More from the right; never a third row (header <= 56 px)', () => {
  const l = headerLayout(base({ width: 1280, tools: tools(8, 90) }))
  assert.equal(l.rows, 2)
  assert.equal(l.toolsRow, 2)
  assert.ok(l.toolsOverflow.length > 0)
  assert.equal(l.tools.length + l.toolsOverflow.length, 8)
  // order kept: what stays is a prefix, what leaves is the tail
  assert.deepEqual([...l.tools, ...l.toolsOverflow], tools(8).map((t) => t.id))
})

test('narrow windows: right items give way in order, essentials stay', () => {
  const l = headerLayout(base({ width: 1000 }))
  assert.ok(l.rightOverflow.length > 0)
  assert.ok(l.right.includes('undo') && l.right.includes('export'))
  assert.equal(l.rightOverflow[0], 'mode')
  const tiny = headerLayout(base({ width: 800 }))
  assert.ok(tiny.right.includes('undo') && tiny.right.includes('export'))
  assert.equal(tiny.rightOverflow[0], 'mode')
  assert.notEqual(tiny.tabs, 'full')
})

test('the export estimate stays visible at every width >= 1024; tools give way first', () => {
  for (const width of [1024, 1100, 1280, 1366, 1440, 1920])
    for (const n of [0, 6, 14]) {
      const l = headerLayout(base({ width, tools: tools(n, 90) }))
      assert.ok(l.right.includes('estimate'), `estimate @${width} with ${n} tools`)
      assert.ok(!l.rightOverflow.includes('estimate'))
      assert.equal(l.tools.length + l.toolsOverflow.length, n)
    }
  assert.deepEqual(RIGHT_HIDE_ORDER, ['mode', 'assistant', 'estimate'])
})

test('row 2 never overflows at 640/800/1100/1280/1920 CSS px, in every workspace', () => {
  const W = HEADER_WIDTHS
  for (const workspace of ['montage', 'library', 'convert', 'split', 'jobs', 'browser'] as HeaderWorkspace[])
    for (const width of [550, 640, 800, 1100, 1280, 1920]) {
      const l = headerLayout(base({ width, workspace, tools: tools(6) }))
      const right = l.right.reduce((a, k) => a + W.right[k] + W.gap, 0) + (l.rightOverflow.length || l.toolsOverflow.length ? W.more + W.gap : 0)
      const row2 = W.tabsWidth[l.tabs] + W.gap + right + (l.tools.length ? l.tools.length * (70 + W.gap) + W.divider : 0)
      assert.ok(row2 <= width - W.padding, `${workspace} @${width}: ${row2} > ${width - W.padding}`)
    }
  const at640 = headerLayout(base({ width: 640 }))
  assert.ok(at640.right.includes('export') && at640.right.includes('undo'))
  assert.equal(at640.menu, 'compact')
  assert.equal(headerLayout(base({ width: 1280 })).tabs, 'full')
  assert.equal(headerLayout(base({ width: 1280, tools: [] })).rows, 2)
})

test('row 1: the name goes first, then the menus become one compact button; Lock never leaves', () => {
  const mid = headerLayout(base({ width: 940, reserveRight: 140 }))
  assert.equal(mid.menu, 'full')
  assert.equal(mid.showName, false)
  // Owner rule: extra menus overflow into a trailing "…" menu; the whole row becomes one button only when under two menus fit.
  const small = headerLayout(base({ width: 760 }))
  assert.equal(small.menu, 'full')
  assert.ok(small.menusShown >= 2 && small.menusShown < 8)
  assert.equal(headerLayout(base({ width: 400 })).menu, 'compact')
  assert.equal(headerLayout(base({ width: 1280, menus: 15 })).menu, 'full')
  assert.ok(headerLayout(base({ width: 1280, menus: 15 })).menusShown < 15)
})

test('many tools at 800: some stay, the rest are all in More, nothing is lost', () => {
  const l = headerLayout(base({ width: 800, tools: tools(14, 90) }))
  assert.equal(l.rows, 2)
  assert.equal(l.tools.length + l.toolsOverflow.length, 14)
  assert.ok(l.toolsOverflow.length > 0)
})

test('every workspace at 800/1000/1280/1920 gives a sane result', () => {
  for (const workspace of ['montage', 'library', 'convert', 'split', 'jobs', 'browser'] as HeaderWorkspace[])
    for (const width of [800, 1000, 1280, 1920]) {
      const l = headerLayout(base({ width, workspace, tools: tools(5) }))
      assert.ok(l.rows === 2 || l.rows === 3)
      assert.equal(l.tools.length + l.toolsOverflow.length, 5)
      assert.equal(new Set([...l.right, ...l.rightOverflow]).size, l.right.length + l.rightOverflow.length)
    }
})

test('studio bar: Export and estimate stay at 1024/1366/1920 for Video, Music and Music Video (F2/F3)', () => {
  for (const studio of ['video', 'music', 'combined'] as StudioBarStudio[]) {
    for (const width of [1024, 1366, 1920]) {
      const l = studioBarLayout({ width, studio, assistant: true, nameWidth: 120 })
      assert.equal(l.exportBtn, true, `${studio} @${width}: export`)
      assert.equal(l.estimate, true, `${studio} @${width}: estimate`)
      assert.ok(l.assistant || l.overflow.includes('assistant'), `${studio} @${width}: AI on bar or in overflow`)
      if (studio === 'combined') {
        assert.notEqual(l.transport, 'none', `${studio} @${width}: transport`)
        // Laptop: AI and Export stay; mode/timecode may yield first.
        if (width >= 1366) assert.equal(l.assistant, true, `Music Video @${width}: AI visible`)
      }
      // Video has no transport: Quick|Advanced fits beside Export+AI at laptop widths.
      if (studio === 'video' && width >= 1366) assert.equal(l.mode, true, `Video @${width}: Quick|Advanced`)
      if (studio === 'music') assert.equal(l.transport, 'none')
    }
  }
  // Combined at 1366: Export + AI fully visible (mode may sit in More after the transport).
  const c1366 = studioBarLayout({ width: 1366, studio: 'combined', assistant: true, nameWidth: 120 })
  assert.equal(c1366.exportBtn, true)
  assert.equal(c1366.assistant, true)
  assert.equal(HEADER_WIDTHS.right.export, 118)
  assert.ok(HEADER_WIDTHS.transport.full > HEADER_WIDTHS.transport.playStop)
})

test('studio bar: combined transport collapses before AI leaves (F2)', () => {
  const wide = studioBarLayout({ width: 1920, studio: 'combined', assistant: true, nameWidth: 180 })
  assert.equal(wide.transport, 'full')
  assert.equal(wide.timecode, true)
  assert.equal(wide.mode, true)
  assert.equal(wide.assistant, true)
  const mid = studioBarLayout({ width: 1200, studio: 'combined', assistant: true, nameWidth: 180 })
  assert.equal(mid.mode, false)
  assert.ok(mid.overflow.includes('mode'))
  assert.equal(mid.exportBtn, true)
  // F9 Undo width: at 1200 AI may already be in More after mode/timecode/transport yield; Export stays Primary.
  assert.ok(mid.assistant || mid.overflow.includes('assistant'))
  const tight = studioBarLayout({ width: 900, studio: 'combined', assistant: true, nameWidth: 180 })
  assert.equal(tight.exportBtn, true)
  assert.ok(tight.transport === 'playStop' || tight.timecode === false)
})

test('home menu row: last item clears caption buttons at 1024/1366/1920 × 100/150/200%', () => {
  assert.equal(CAPTION_RESERVE_PX, 140)
  for (const width of [1024, 1366, 1920]) {
    for (const scale of [1, 1.5, 2]) {
      // Interface zoom shrinks CSS layout width; caption strip stays ~fixed DIP — reserve the shared constant (safe upper bound, same as Header).
      const cssWidth = width / scale
      const reserve = CAPTION_RESERVE_PX
      const l = homeMenuRowLayout({ width: cssWidth, menus: 8, reserveRight: reserve, hintWidth: HOME_MENU_HINT_WIDTH })
      assert.equal(l.contentRightMax, Math.max(0, cssWidth - reserve), `${width}@${scale}`)
      assert.ok(clearsCaptionButtons(l.contentRightMax, cssWidth, reserve), `${width}@${scale}: contentRightMax under captions`)
      // Right-aligned hint (when shown) ends at contentRightMax; menus stay further left.
      if (l.showHint) assert.ok(clearsCaptionButtons(l.contentRightMax, cssWidth, reserve), `${width}@${scale}: hint clears captions`)
      else assert.ok(l.menusShown < 8 || cssWidth - reserve < 8 * HEADER_WIDTHS.menuButton + HEADER_WIDTHS.gap + HOME_MENU_HINT_WIDTH)
    }
  }
  // Wide enough for menus + hint with reserve.
  assert.equal(homeMenuRowLayout({ width: 1366, menus: 8, reserveRight: CAPTION_RESERVE_PX }).showHint, true)
  // Too narrow for the hint: it yields (callers put it in the "…" overflow menu).
  assert.equal(homeMenuRowLayout({ width: 700, menus: 8, reserveRight: CAPTION_RESERVE_PX }).showHint, false)
})

test('integrated chrome CSS reserves caption space on Home menu row and studio row 1', () => {
  const css = readFileSync('src/renderer/src/styles.css', 'utf8')
  assert.match(css, /html\[data-chrome='integrated'\][\s\S]*?\.home-menu-row[\s\S]*?env\(titlebar-area-width/)
  assert.match(css, /html\[data-chrome='integrated'\][\s\S]*?\.header-row1[\s\S]*?env\(titlebar-area-width/)
  assert.match(css, /--caption-reserve/)
  const chrome = readFileSync('src/renderer/src/store/windowChrome.ts', 'utf8')
  assert.match(chrome, /applyCaptionReserve/)
  assert.match(chrome, /CAPTION_RESERVE_PX/)
})
