import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createElement as h } from 'react'
import { renderToStaticMarkup as html } from 'react-dom/server'
import {
  Button, IconButton, Switch, Checkbox, RadioGroup, Tabs, SegmentedControl, Dialog, Badge, ProgressBar, ErrorNotice, CounterDisplay,
  TextField, SearchField, Select, Slider, Section, InspectorRow, ListRow, Tooltip, ToastStack, rovingIndex, tipText, stepValue
} from '../src/renderer/src/ui/index'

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
  assert.match(html(h(CounterDisplay, { label: 'Time', value: '00:01' })), /aria-label="Time 00:01"/)
  assert.match(html(h(Badge, { tone: 'ok', children: 'Saved' })), /ui-tone-ok/)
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

test('raw-value lint: ui.css uses tokens only (no colour literals, no px except 0)', () => {
  const css = readFileSync('src/renderer/src/ui/ui.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
  assert.deepEqual(css.match(/#[0-9a-fA-F]{3,8}\b/g) ?? [], [])
  assert.deepEqual(css.match(/\brgba?\(/g) ?? [], [])
  assert.deepEqual(css.match(/[1-9]\d*px/g) ?? [], [])
})
