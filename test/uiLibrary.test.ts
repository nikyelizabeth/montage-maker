import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createElement as h } from 'react'
import { renderToStaticMarkup as html } from 'react-dom/server'
import {
  Button, IconButton, Switch, Checkbox, RadioGroup, Tabs, SegmentedControl, Dialog, Badge, ProgressBar, ErrorNotice, Notice, CounterDisplay,
  TextField, SearchField, Select, Slider, Section, InspectorRow, ListRow, Tooltip, ToastStack, Fader, Knob, Combobox, Menu, MenuList, SplitButton, Toolbar, groupBreakBefore, overflowEntries, sliderKey, filterOptions, splitOverflow, rovingIndex, tipText, stepValue,
  applyToolbarPrefs, parseToolbarPrefs, moveToolbarItem, EMPTY_TOOLBAR_PREFS
} from '../src/renderer/src/ui/index'
import { menuStartIndex } from '../src/renderer/src/ui/Controls'

test('Button states: disabled, loading (busy, blocked), selected (pressed), error, kinds', () => {
  assert.match(html(h(Button, { disabled: true }, 'x')), /disabled=""/)
  const loading = html(h(Button, { loading: true }, 'x'))
  assert.match(loading, /aria-busy="true"/)
  assert.match(loading, /disabled=""/)
  assert.match(html(h(Button, { selected: true }, 'x')), /aria-pressed="true"/)
  assert.match(html(h(Button, { error: true }, 'x')), /aria-invalid="true"/)
  assert.match(html(h(Button, { kind: 'danger' }, 'x')), /ui-btn-danger/)
  assert.match(html(h(Button, {}, 'x')), /type="button"/)
})

test('IconButton has an accessible name and a tooltip; shortcut hint is shown in the tooltip', () => {
  const m = html(h(IconButton, { label: 'Play', shortcut: 'Space', children: '>' }))
  assert.match(m, /aria-label="Play"/)
  assert.match(m, /title="Play \(Space\)"/)
  assert.equal(tipText('Play', 'Space'), 'Play (Space)')
})

test('Switch announces on/off; Checkbox and RadioGroup are labelled', () => {
  assert.match(html(h(Switch, { label: 'Snap', checked: true, onChange: () => {} })), /role="switch"[^>]*aria-checked="true"|aria-checked="true"[^>]*role="switch"/)
  assert.match(html(h(Switch, { label: 'Snap', checked: false, onChange: () => {}, error: true })), /aria-invalid="true"/)
  const tipped = html(h(Switch, { label: 'Snap', checked: false, onChange: () => {}, title: 'Snaps to clips', testId: 'snap-pref' }))
  assert.match(tipped, /title="Snaps to clips"/)
  assert.match(tipped, /data-testid="snap-pref"/)
  assert.match(html(h(Checkbox, { label: 'Loop', checked: true, onChange: () => {} })), /<label[^>]*>Loop<\/label>/)
  const r = html(h(RadioGroup, { label: 'Mode', value: 'a', options: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B', disabled: true }], onChange: () => {} }))
  assert.match(r, /role="radiogroup"/)
  assert.match(r, /disabled=""/)
})

test('Tabs: tablist/tab roles, selected tab is the only tab stop, segmented variant', () => {
  const items = [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }, { id: 'c', label: 'C', disabled: true }]
  const m = html(h(Tabs, { label: 'View', items, value: 'b', onChange: () => {} }))
  assert.match(m, /role="tablist"/)
  assert.equal((m.match(/role="tab"/g) ?? []).length, 3)
  assert.equal((m.match(/tabindex="0"/g) ?? []).length, 1)
  assert.match(m, /aria-selected="true"[^>]*>B|>B</)
  assert.match(html(h(SegmentedControl, { label: 'Mode', items, value: 'a', onChange: () => {} })), /ui-tabs-segmented/)
})

test('Button tone: only applies when selected, keeps aria-pressed', () => {
  const on = html(h(Button, { selected: true, tone: 'warn' }, 'M'))
  assert.match(on, /ui-tone-warn/)
  assert.match(on, /aria-pressed="true"/)
  assert.doesNotMatch(html(h(Button, { selected: false, tone: 'warn' }, 'M')), /ui-tone-/)
})

test('Tabs: testId, controls, trailing slot outside the tablist, null value keeps first tab reachable', () => {
  const items = [{ id: 'a', label: 'A', testId: 't-a', controls: 'panel-a' }, { id: 'b', label: 'B', testId: 't-b' }]
  const m = html(h(Tabs, { label: 'L', items, value: null, onChange: () => {}, trailing: h('button', { id: 'collapse' }, 'x'), className: 'mine' }))
  assert.match(m, /data-testid="t-a"/)
  assert.match(m, /aria-controls="panel-a"/)
  assert.equal((m.match(/aria-selected="true"/g) ?? []).length, 0)
  assert.equal((m.match(/tabindex="0"/g) ?? []).length, 1)
  assert.match(m, /^<div class="ui-tabs-bar mine">/)
  assert.ok(m.indexOf('</div><div class="ui-tabs-trailing"') > m.indexOf('id="ui-tab-b"'))
  assert.equal((m.match(/role="tablist"[^>]*>(?:(?!<\/div>).)*id="collapse"/g) ?? []).length, 0)
})

test('rovingIndex: wraps, skips disabled, Home/End, vertical keys', () => {
  const d = [false, true, false, false]
  assert.equal(rovingIndex('ArrowRight', 0, d), 2)
  assert.equal(rovingIndex('ArrowLeft', 0, d), 3)
  assert.equal(rovingIndex('ArrowRight', 3, d), 0)
  assert.equal(rovingIndex('Home', 3, d), 0)
  assert.equal(rovingIndex('End', 0, [false, false, true]), 1)
  assert.equal(rovingIndex('ArrowDown', 0, d, true), 2)
  assert.equal(rovingIndex('ArrowRight', 0, d, true), 0)
  assert.equal(rovingIndex('ArrowRight', 1, [true, true]), 1)
})

test('stepValue: clamps, snaps, Shift gives fine steps', () => {
  assert.equal(stepValue(0.5, 1, 0, 1, 0.1), 0.6)
  assert.equal(stepValue(0.95, 1, 0, 1, 0.1), 1)
  assert.equal(stepValue(0.5, -1, 0, 1, 0.1, true), 0.49)
  assert.equal(stepValue(0, -1, 0, 1, 0.1), 0)
})

test('Dialog: labelled modal; ProgressBar/ErrorNotice/Counter expose roles', () => {
  const d = html(h(Dialog, { title: 'Delete?', onClose: () => {}, actions: h(Button, {}, 'OK'), children: 'Sure' }))
  assert.match(d, /role="dialog"/)
  assert.match(d, /aria-modal="true"/)
  const id = /aria-labelledby="([^"]+)"/.exec(d)?.[1]
  assert.ok(id && d.includes(`id="${id}"`))
  assert.match(html(h(ProgressBar, { label: 'Export', value: 0.5 })), /aria-valuenow="50"/)
  assert.doesNotMatch(html(h(ProgressBar, { label: 'Export' })), /aria-valuenow/)
  assert.match(html(h(ErrorNotice, { title: 'Failed' })), /role="alert"/)
  assert.match(html(h(ErrorNotice, { title: 'Failed' })), /ui-tone-error/)
  assert.match(html(h(CounterDisplay, { label: 'Time', value: '00:01' })), /aria-label="Time 00:01"/)
  assert.match(html(h(Badge, { tone: 'ok', children: 'Saved' })), /ui-tone-ok/)
})

test('error body text uses --state-error-text; fills/borders keep --state-error', () => {
  const css = readFileSync('src/renderer/src/ui/ui.css', 'utf8')
  assert.match(css, /\.ui-tone-error\s*\{\s*color:\s*var\(--state-error-text\);/)
  assert.match(css, /\.ui-btn-danger\s*\{[^}]*color:\s*var\(--state-error-text\);/s)
  assert.match(css, /\.ui-dialog-object\s*\{[^}]*color:\s*var\(--state-error-text\);/s)
  assert.match(css, /\.ui-dialog-icon-error\s*\{[^}]*color:\s*var\(--state-error-text\);/s)
  assert.match(css, /\.ui-btn-danger:hover:not\(:disabled\)\s*\{[^}]*background:\s*var\(--state-error\);/s)
  assert.match(css, /\.ui-input\.is-error\s*\{[^}]*border-color:\s*var\(--state-error\);/s)
  assert.match(css, /\.ui-toast-error\s*\{[^}]*border-left-color:\s*var\(--state-error\);/s)
  const strip = readFileSync('src/renderer/src/components/music/insertStrip.css', 'utf8')
  assert.match(strip, /\.fx-conv-ir \.fx-notice\[role="alert"\]\s*\{\s*color:\s*var\(--state-error-text\);/)
  assert.doesNotMatch(strip, /color-mix\(in srgb, var\(--danger\)/)
})

test('Notice: one-row warning with icon; dismiss button only with onDismiss, labelled', () => {
  const n = html(h(Notice, { testId: 'n', onDismiss: () => {}, children: 'Some effects are not played.' }))
  assert.match(n, /role="status"/)
  assert.match(n, /ui-notice is-inline ui-tone-warn/)
  assert.match(n, /ui-notice-icon/)
  assert.match(n, /aria-label="Dismiss this notice"/)
  assert.match(n, /data-testid="n-dismiss"/)
  assert.doesNotMatch(html(h(Notice, { children: 'x' })), /<button/)
})

test('fields: labels are linked, errors set aria-invalid and are described, slider exposes valuetext', () => {
  const t = html(h(TextField, { label: 'Name', value: 'a', onChange: () => {}, error: 'Required' }))
  const id = /<input[^>]*?\sid="([^"]+)"/.exec(t)?.[1]
  assert.ok(id, t)
  assert.ok(t.includes(`for="${id}"`), t)
  assert.ok(t.includes(`aria-describedby="${id}-note"`), t)
  assert.match(t, /aria-invalid="true"/)
  assert.match(html(h(SearchField, { label: 'Search clips', value: '', onChange: () => {} })), /type="search"[^>]*aria-label="Search clips"|aria-label="Search clips"[^>]*type="search"/)
  const s = html(h(Select, { label: 'Quality', value: 'hi', options: [{ value: 'hi', label: 'High' }, { value: 'lo', label: 'Low', disabled: true }], onChange: () => {} }))
  assert.match(s, /<select[^>]*>/)
  assert.match(s, /<option value="lo" disabled="">/)
  const sl = html(h(Slider, { label: 'Volume', value: -6, min: -60, max: 12, format: (v: number) => `${v.toFixed(1)} dB`, onChange: () => {} }))
  assert.match(sl, /aria-valuetext="-6.0 dB"/)
  assert.match(sl, /<output[^>]*>-6.0 dB<\/output>/)
})

test('layout and popups: Section toggles expose aria-expanded, ListRow is a button only when clickable, toasts announce', () => {
  assert.match(html(h(Section, { title: 'Audio', children: 'x' })), /aria-expanded="true"/)
  assert.doesNotMatch(html(h(Section, { title: 'Audio', defaultOpen: false, children: 'x' })), /ui-section-body/)
  assert.match(html(h(ListRow, { onClick: () => {}, selected: true, children: 'a' })), /<button[^>]*aria-pressed="true"/)
  assert.match(html(h(ListRow, { children: 'a' })), /^<div/)
  assert.match(html(h(InspectorRow, { label: 'Gain', children: 'c' })), /Gain/)
  const toasts = html(h(ToastStack, { items: [{ id: '1', text: 'Failed', tone: 'error' }, { id: '2', text: 'Saved', tone: 'ok' }], onDismiss: () => {} }))
  assert.match(toasts, /role="alert"/)
  assert.match(toasts, /role="status"/)
  assert.match(html(h(Tooltip, { text: 'Play', shortcut: 'Space', children: h('span', {}, 'x') })), /ui-tooltip-anchor/)
})

test('Fader and Knob: role=slider, aria-valuetext, unity at 0.75 of travel, keys via sliderKey', () => {
  const f = html(h(Fader, { label: 'Master', db: 0, onChange: () => {} }))
  assert.match(f, /role="slider"/)
  assert.match(f, /aria-orientation="vertical"/)
  assert.match(f, /aria-valuenow="75"/)
  assert.match(f, /aria-valuetext="\+?0\.0 dB"/)
  assert.match(html(h(Fader, { label: 'M', db: 6, onChange: () => {} })), /aria-valuenow="100"/)
  assert.match(html(h(Fader, { label: 'M', db: -Infinity, onChange: () => {} })), /aria-valuetext="-inf dB"/)
  assert.match(html(h(Fader, { label: 'M', db: 0, disabled: true, onChange: () => {} })), /aria-disabled="true"/)
  const k = html(h(Knob, { label: 'Pan', value: 0, min: -1, max: 1, step: 0.1, format: (v: number) => `P${v}`, onChange: () => {} }))
  assert.match(k, /role="slider"/)
  assert.match(k, /aria-valuetext="P0"/)
  assert.equal(sliderKey('ArrowUp', false, 0.5, 0, 1, 0.01), 0.51)
  assert.equal(sliderKey('ArrowUp', true, 0.5, 0, 1, 0.01), 0.501)
  assert.equal(sliderKey('PageDown', false, 0.5, 0, 1, 0.01), 0.4)
  assert.equal(sliderKey('Home', false, 0.5, 0, 1, 0.01), 0)
  assert.equal(sliderKey('End', false, 0.5, 0, 1, 0.01), 1)
  assert.equal(sliderKey('Enter', false, 0.5, 0, 1, 0.01, 0.75), 0.75)
  assert.equal(sliderKey('a', false, 0.5, 0, 1, 0.01), null)
})

test('Combobox, Menu and Toolbar: roles, aria, filtering, overflow split', () => {
  const c = html(h(Combobox, { label: 'Font', value: 'b', options: [{ value: 'a', label: 'Alpha' }, { value: 'b', label: 'Beta' }], onChange: () => {} }))
  assert.match(c, /role="combobox"/)
  assert.match(c, /aria-expanded="false"/)
  assert.match(c, /value="Beta"/)
  assert.deepEqual(filterOptions([{ label: 'Alpha' }, { label: 'Beta' }], ' AL '), [{ label: 'Alpha' }])
  assert.equal(filterOptions([{ label: 'x' }], '').length, 1)
  const m = html(h(MenuList, { label: 'Clip', onClose: () => {}, entries: [{ id: 'a', label: 'Split', shortcut: 'S' }, { id: 's', separator: true }, { id: 'b', label: 'Delete', disabled: true, danger: true }, { id: 'c', label: 'Loop', checked: true }] }))
  assert.match(m, /role="menu"/)
  assert.match(m, /role="separator"/)
  assert.match(m, /role="menuitemcheckbox"/)
  assert.match(m, /aria-checked="true"/)
  assert.match(m, /aria-disabled="true"/)
  assert.equal((m.match(/tabindex="0"/g) ?? []).length, 1)
  // FIX-DAW-E7d-review: a choice menu opens on its one checked item; several checked toggles keep the first enabled item.
  const choice = html(h(MenuList, { label: 'Mode', onClose: () => {}, entries: [{ id: 'off', label: 'Off', checked: false }, { id: 'read', label: 'Read', checked: false }, { id: 'touch', label: 'Touch', checked: true }] }))
  assert.match(choice, /tabindex="0"[^>]*>(<[^>]*>)*Touch|aria-checked="true"[^>]*tabindex="0"/)
  assert.equal(menuStartIndex([{ checked: false }, { checked: true }]), 1)
  assert.equal(menuStartIndex([{ disabled: true, checked: false }, { checked: true }, { checked: true }]), 1)
  assert.equal(menuStartIndex([{ disabled: true, checked: false }, { checked: false }, { checked: true, disabled: true }]), 1)
  assert.equal(menuStartIndex([{}, { checked: true }]), 0, 'action menu with one checked toggle starts on the first item')
  assert.match(readFileSync('src/renderer/src/ui/ui.css', 'utf8'), /\.ui-menu-item\[aria-checked='true'\]::before\s*\{[^}]*content:/)
  assert.match(html(h(Menu, { label: 'More', trigger: 'x', entries: [] })), /aria-haspopup="menu"/)
  const t = html(h(Toolbar, { label: 'Edit', items: [{ id: 'a', label: 'Cut', shortcut: 'X', pressed: true }, { id: 'b', label: 'Copy' }] }))
  assert.match(t, /role="toolbar"/)
  assert.match(t, /aria-label="Cut"/)
  assert.match(t, /title="Cut \(X\)"/)
  assert.equal((t.match(/tabindex="0"/g) ?? []).length, 1)
  assert.equal(splitOverflow([30, 30, 30], 100, 40), 3)
  assert.equal(splitOverflow([30, 30, 30], 80, 40), 1)
  assert.equal(splitOverflow([30, 30], 20, 40), 0)
})

test('toolbar groups: separator between groups only, hint goes into the tooltip', () => {
  const items = [
    { id: 'a', label: 'A', group: 'g1' },
    { id: 'b', label: 'B', group: 'g1' },
    { id: 'c', label: 'C', group: 'g2', shortcut: 'X', hint: 'does c' }
  ]
  assert.deepEqual(items.map((_, i) => groupBreakBefore(items, i)), [false, false, true])
  const out = html(h(Toolbar, { label: 'T', items }))
  assert.equal((out.match(/role="separator"/g) ?? []).length, 1)
  assert.ok(out.includes('title="C (X): does c"'))
})

test('toolbar menu and popover items render as buttons; overflow lists menu entries inline', () => {
  const items = [
    { id: 'sel', label: 'Select matching', menu: [{ id: 'file', label: 'Same file' }, { id: 'kind', label: 'Same type' }] },
    { id: 'rows', label: 'Rows', popover: () => h('b', null, 'x') },
    { id: 'plain', label: 'Plain', disabled: true }
  ]
  const out = html(h(Toolbar, { label: 'T', items }))
  assert.match(out, /aria-haspopup="menu"/)
  assert.match(out, /aria-haspopup="dialog"/)
  assert.equal((out.match(/data-tb=""/g) ?? []).length, 3)
  const opened: string[] = []
  const e = overflowEntries(items, (id) => opened.push(id))
  assert.deepEqual(e.map((x) => x.id), ['sel:file', 'sel:kind', 'rows', 'plain'])
  assert.equal((e[0] as { label: string }).label, 'Select matching: Same file')
  ;(e[2] as { run: () => void }).run()
  assert.deepEqual(opened, ['rows'])
  assert.equal((e[3] as { disabled?: boolean }).disabled, true)
  const dis = overflowEntries([{ id: 'm', label: 'M', disabled: true, menu: [{ id: 'a', label: 'A' }] }], () => {})
  assert.equal((dis[0] as { disabled?: boolean }).disabled, true)
})

test('SplitButton: main action with shortcut tooltip plus a named caret menu', () => {
  const s = html(h(SplitButton, { label: 'Add transition', shortcut: 'T', onClick: () => {}, menuLabel: 'More transitions', entries: [{ id: 'x', label: 'Fade' }], children: 'Add' }))
  assert.match(s, /role="group"/)
  assert.match(s, /title="Add transition \(T\)"/)
  assert.match(s, /aria-haspopup="menu"/)
  assert.match(s, /aria-label="More transitions"/)
})

test('toolbar prefs: order and hide per profile, unknown ids ignored, new items stay visible, bad storage = defaults', () => {
  const items = ['a', 'b', 'c', 'd'].map((id) => ({ id }))
  assert.deepEqual(applyToolbarPrefs(items, EMPTY_TOOLBAR_PREFS).map((i) => i.id), ['a', 'b', 'c', 'd'])
  assert.deepEqual(applyToolbarPrefs(items, { order: ['c', 'zzz', 'a'], hidden: ['b', 'nope'] }).map((i) => i.id), ['c', 'a', 'd'])
  assert.deepEqual(parseToolbarPrefs('{not json'), EMPTY_TOOLBAR_PREFS)
  assert.deepEqual(parseToolbarPrefs('{"hidden":[1,"x"],"order":"bad"}'), { hidden: ['x'], order: [] })
  assert.deepEqual(parseToolbarPrefs(null), EMPTY_TOOLBAR_PREFS)
  assert.deepEqual(moveToolbarItem(['a', 'b', 'c'], 'b', -1), ['b', 'a', 'c'])
  assert.deepEqual(moveToolbarItem(['a', 'b', 'c'], 'a', -1), ['a', 'b', 'c'])
  assert.deepEqual(moveToolbarItem(['a', 'b', 'c'], 'c', 1), ['a', 'b', 'c'])
})

test('raw-value lint: ui.css uses tokens only (no colour literals, no px except 0)', () => {
  const css = readFileSync('src/renderer/src/ui/ui.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
  assert.deepEqual(css.match(/#[0-9a-fA-F]{3,8}\b/g) ?? [], [])
  assert.deepEqual(css.match(/\brgba?\(/g) ?? [], [])
  assert.deepEqual(css.match(/[1-9]\d*px/g) ?? [], [])
})
