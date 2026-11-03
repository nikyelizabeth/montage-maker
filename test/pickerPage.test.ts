import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parsePickerUrl, pickerHtml } from '../src/main/pickerPage'
import type { VisibleEntry } from '../src/shared/profiles'

const entry = (n: number, over: Partial<VisibleEntry> = {}): VisibleEntry => ({
  id: String(n).padStart(16, '0'),
  displayName: `P${n}`,
  location: 'C:\\x',
  isAdmin: false,
  visibility: 'always',
  lastUsed: n,
  ...over
})

test('page lists names escaped, never ids or locations, and carries no script', () => {
  const html = pickerHtml([entry(1, { displayName: '<b>"Ann"</b>' }), entry(2)], { offerAuto: false })
  assert.ok(html.includes('&lt;b&gt;&quot;Ann&quot;&lt;/b&gt;'))
  assert.ok(!html.includes('<script'))
  assert.ok(!html.includes('0000000000000001') && !html.includes('C:\\x'))
  assert.ok(html.includes("default-src 'none'"))
  assert.ok(!html.includes('automatically'))
})

test('avatar: only PNG/JPEG base64 is drawn; auto link only when offered', () => {
  const png = pickerHtml([entry(1, { avatar: 'iVBORw0KGgo=' })], { offerAuto: true })
  assert.ok(png.includes('data:image/png;base64,iVBORw0KGgo='))
  assert.ok(png.includes('automatically'))
  const bad = pickerHtml([entry(1, { avatar: 'PHN2Zz4=' })], { offerAuto: false })
  assert.ok(!bad.includes('<img'))
})

test('urls: only indexes inside the drawn list and the auto link are understood', () => {
  assert.deepEqual(parsePickerUrl('mm-pick://1', 2), { kind: 'pick', index: 1 })
  assert.deepEqual(parsePickerUrl('mm-pick://1/', 2), { kind: 'pick', index: 1 })
  assert.equal(parsePickerUrl('mm-pick://2', 2), null)
  assert.equal(parsePickerUrl('mm-pick://-1', 2), null)
  assert.equal(parsePickerUrl('mm-pick://abc', 2), null)
  assert.equal(parsePickerUrl('https://example.com', 2), null)
  assert.deepEqual(parsePickerUrl('mm-auto://on', 1), { kind: 'auto' })
})
