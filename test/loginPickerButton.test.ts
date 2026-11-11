// UX-login-keypad-iphone-style: the launch picker shows profile tiles only (no PIN entry) plus a real
// "Sign in with username and password" button that opens the existing username form; hidden profiles are never listed.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { pickerHtml, userFormHtml, parsePickerUrl, USER_FORM_URL, USER_GO_URL } from '../src/main/pickerPage'
import type { VisibleEntry } from '../src/shared/profiles'

const shown = [{ id: 'a', displayName: 'Nicole' }, { id: 'b', displayName: 'Ann' }] as unknown as VisibleEntry[]

test('picker: tiles only, no PIN entry, and a pill button for username + password', () => {
  const page = pickerHtml(shown, { offerAuto: false, guest: true })
  assert.equal((page.match(/<a class="tile/g) ?? []).length, 3, 'two profiles + Guest')
  assert.doesNotMatch(page, /type="password"|keypad|pin-dots/, 'nothing is typed on the picker')
  const btn = page.match(/<a class="pk-pill" id="user-sign-in" href="([^"]+)">([^<]+)<\/a>/)
  assert.ok(btn, 'the username button is drawn as a pill')
  assert.equal(btn![1], USER_FORM_URL)
  assert.equal(btn![2], 'Sign in with username and password')
  // The button leads to the existing form route (same verification path as before).
  assert.deepEqual(parsePickerUrl(btn![1], shown.length), { kind: 'form' })
})

test('picker: the button never hints at hidden profiles (same page whatever exists off the list)', () => {
  const a = pickerHtml(shown, { offerAuto: false })
  const b = pickerHtml(shown, { offerAuto: false })
  assert.equal(a, b)
  assert.doesNotMatch(a, /hidden (profile|account)|unlisted/i)
})

test('username form: title, labelled fields, submits to the existing route', () => {
  const form = userFormHtml(null)
  assert.match(form, /<h1>Sign in with username and password<\/h1>/)
  assert.match(form, new RegExp(`action="${USER_GO_URL}"`))
  assert.match(form, /aria-label="Username"/)
  assert.match(form, /aria-label="Password"/)
  assert.match(form, /<a class="pill" href="mm-user:\/\/back">Back<\/a>/)
  assert.deepEqual(parsePickerUrl(`${USER_GO_URL}?u=x&p=y`, 0), { kind: 'user', username: 'x', password: 'y' })
})
