// FIX-browser-bar-panels-lock-previews CP3: a locked Browser shows the standard unlock card (PIN pad / password, the same
// SecretPad as the lock screen) and nothing else; a try is one call to the existing Browser unlock; Settings > Security >
// Browser holds the lock and privacy settings and reads nothing while the Browser is locked.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { createElement as h, act } from 'react'
import { readSource } from './helpers/source'

const dom = new JSDOM('<!doctype html><html lang="en"><head><title>t</title></head><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true })
const g = globalThis as Record<string, unknown>
for (const k of ['window', 'document', 'HTMLElement', 'Node', 'KeyboardEvent', 'MouseEvent', 'Event', 'CustomEvent', 'getComputedStyle', 'MutationObserver']) {
  Object.defineProperty(g, k, { value: (dom.window as unknown as Record<string, unknown>)[k], configurable: true, writable: true })
}
Object.defineProperty(g, 'navigator', { value: dom.window.navigator, configurable: true })
g.IS_REACT_ACT_ENVIRONMENT = true
;(dom.window as unknown as Record<string, unknown>).ResizeObserver = class { observe(): void {} disconnect(): void {} }

type Api = Record<string, Record<string, unknown>>
const api: Api = {}
;(dom.window as unknown as Record<string, unknown>).api = api

const { createRoot } = await import('react-dom/client')
const { BrowserView, BrowserUnlock } = await import('../src/renderer/src/components/BrowserView')
const { BrowserSecurityTab } = await import('../src/renderer/src/components/BrowserSecurity')
const doc = dom.window.document

let root: ReturnType<typeof createRoot> | null = null
let host: HTMLElement | null = null
async function mount(node: React.ReactElement): Promise<void> {
  host = doc.createElement('div')
  doc.body.appendChild(host)
  root = createRoot(host)
  await act(async () => root!.render(node))
  await act(async () => new Promise((r) => setTimeout(r, 10)))
}
function unmount(): void {
  act(() => root?.unmount())
  host?.remove()
}
after(() => dom.window.close())

const LOCKED = { state: { locked: true, canProtect: true, tabs: [], active: null, windowId: 1, windows: [], private: false }, data: null }

test('a locked Browser shows the unlock card only: no tabs, address, bookmarks, history or media in the DOM', async () => {
  const calls: string[] = []
  api.security = { get: async () => ({ mode: 'pin' }) }
  api.jobs = { list: async () => [], onChanged: () => () => {} }
  api.browser = {
    get: async () => LOCKED,
    onState: () => () => {},
    onMenu: () => () => {},
    bounds: async (...a: unknown[]) => void calls.push(`bounds:${JSON.stringify(a[1])}`),
    do: async (a: string) => (calls.push(a), { ok: false, error: 'The Browser is locked.' })
  }
  await mount(h(BrowserView))
  assert.ok(doc.querySelector('[data-testid="browser-locked"] .lock-box.login-card'), 'the standard unlock card')
  assert.equal(doc.querySelectorAll('.keypad button').length, 12, 'PIN profile: the classic keypad')
  for (const sel of ['.browser-tab', '.browser-address', '.browser-bookmarks', '.browser-sidewrap', '.media-item', '[data-testid="browser-history"]', '.browser-page']) {
    assert.equal(doc.querySelector(sel), null, `${sel} is not rendered while locked`)
  }
  assert.ok(!calls.some((c) => c !== 'bounds:false' && !c.startsWith('bounds')), 'nothing is asked of the Browser while locked')
  assert.ok(calls.filter((c) => c.startsWith('bounds')).every((c) => c === 'bounds:false'), 'the page view is never shown')
  unmount()
})

test('wrong PIN = one call to the existing Browser unlock, entry cleared and the error shown; the right one unlocks', async () => {
  const tries: unknown[] = []
  // No stored pinLength: legacy ✓/Enter path (auto-submit stays off until length is known).
  api.security = { get: async () => ({ mode: 'pin' }) }
  let answer = { ok: false, error: 'That PIN or password is not right.' }
  await mount(h(BrowserUnlock, { onUnlock: async (s: string) => (tries.push(s), answer) }))
  const key = (k: string): HTMLButtonElement => doc.querySelector(`.keypad button[data-key="${k}"]`) as HTMLButtonElement
  const field = doc.querySelector('#browser-unlock-secret') as HTMLInputElement
  for (const d of ['4', '3', '2', '1']) act(() => key(d).click())
  await act(async () => key('enter').click())
  assert.deepEqual(tries, ['4321'], 'one try, one call')
  assert.equal(field.value, '')
  assert.match(doc.querySelector('.lock-error')?.textContent ?? '', /not right/)
  answer = { ok: true } as typeof answer
  for (const d of ['1', '2', '3', '4']) act(() => key(d).click())
  await act(async () => key('enter').click())
  assert.deepEqual(tries, ['4321', '1234'])
  unmount()
  api.security = { get: async () => ({ mode: 'password' }) }
  await mount(h(BrowserUnlock, { onUnlock: async () => ({ ok: true }) }))
  assert.equal(doc.querySelector('.keypad'), null, 'password profiles: password field, no keypad')
  assert.ok(doc.querySelector('input[aria-label="Password"]'))
  assert.match(doc.querySelector('button.login-unlock')?.textContent ?? '', /Unlock Browser/)
  unmount()
})

test('Browser PIN pad: auto-unlock ON submits at full length; OFF waits for ✓/Enter; ✓ always present; legacy never auto-submits', async () => {
  const tries: unknown[] = []
  const key = (k: string): HTMLButtonElement => doc.querySelector(`.keypad button[data-key="${k}"]`) as HTMLButtonElement
  const type = async (digits: string): Promise<void> => {
    for (const d of digits) await act(async () => key(d).click())
  }
  const field = (): HTMLInputElement => doc.querySelector('#browser-unlock-secret') as HTMLInputElement
  let answer: { ok: boolean; error?: string } = { ok: false, error: 'That PIN or password is not right.' }

  // ON (default): known length 4 → one Browser unlock call on the 4th digit; wrong → shake + clear (same verify path).
  api.security = { get: async () => ({ mode: 'pin', pinLength: 4, autoUnlockPin: true }) }
  await mount(h(BrowserUnlock, { onUnlock: async (s: string) => (tries.push(s), answer) }))
  assert.ok(key('enter'), '✓ stays on screen with auto-unlock on')
  assert.equal(doc.querySelectorAll('.pin-dots span').length, 4, 'dots show the known length')
  await type('123')
  assert.equal(tries.length, 0, 'nothing before the PIN is complete')
  await type('4')
  assert.deepEqual(tries, ['1234'], 'one call at the 4th digit through existing unlock')
  assert.equal(field().value, '', 'wrong PIN clears')
  assert.ok(doc.querySelector('.primary-unlock.shake'), 'wrong PIN shakes')
  assert.match(doc.querySelector('.lock-error')?.textContent ?? '', /not right/)
  answer = { ok: true }
  await type('5678')
  assert.deepEqual(tries, ['1234', '5678'], 'correct PIN auto-unlocks with one more call')
  unmount()

  // OFF: full length does not submit until ✓; Enter still works; ✓ always present.
  tries.length = 0
  answer = { ok: false, error: 'That PIN or password is not right.' }
  api.security = { get: async () => ({ mode: 'pin', pinLength: 4, autoUnlockPin: false }) }
  await mount(h(BrowserUnlock, { onUnlock: async (s: string) => (tries.push(s), answer) }))
  assert.ok(key('enter'), '✓ stays on screen with auto-unlock off')
  await type('1234')
  assert.equal(tries.length, 0, 'setting off: no automatic call')
  await act(async () => key('enter').click())
  assert.deepEqual(tries, ['1234'], '✓ submits')
  await type('4321')
  await act(async () => field().form!.dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true })))
  assert.deepEqual(tries, ['1234', '4321'], 'Enter submits')
  unmount()

  // Legacy (no stored length): never auto-submits even with the setting on — ✓ only (limiter never sees intermediate tries).
  tries.length = 0
  api.security = { get: async () => ({ mode: 'pin', autoUnlockPin: true }) }
  await mount(h(BrowserUnlock, { onUnlock: async (s: string) => (tries.push(s), answer) }))
  await type('12345678')
  assert.equal(tries.length, 0, 'no length known: never auto-submits')
  assert.ok(key('enter'), '✓ still present for legacy PINs')
  await act(async () => key('enter').click())
  assert.deepEqual(tries, ['12345678'], '✓ still submits the legacy PIN')
  unmount()
})

test('Settings > Security > Browser: says the Browser is locked and shows none of its data while it is', async () => {
  const asked: string[] = []
  api.browser = { do: async (a: string) => (asked.push(a), { ok: false, error: 'The Browser is locked.' }) }
  await mount(h(BrowserSecurityTab))
  assert.ok(doc.querySelector('[data-testid="browser-security-locked"]'))
  assert.equal(doc.querySelector('.browser-passwords'), null)
  assert.deepEqual(asked, ['prefsGet'])
  unmount()
  api.browser = {
    do: async (a: string) => {
      asked.push(a)
      if (a === 'prefsGet') return { ok: true, prefs: { protect: false, rememberSignIns: true, saveHistory: true, historyDays: 90, offerPasswords: true }, historyCount: 3, canProtect: true }
      if (a === 'signins') return { ok: true, sites: [] }
      return { ok: true, available: true, logins: [], never: [] }
    }
  }
  await mount(h(BrowserSecurityTab))
  const text = doc.querySelector('[data-testid="browser-security"]')?.textContent ?? ''
  for (const s of ['Lock the Browser', 'Stay signed in to websites', 'Keep browsing history', 'Saved passwords', 'Clear browsing history']) assert.ok(text.includes(s), s)
  unmount()
})

test('the Browser settings box keeps browsing preferences only and links to Security settings', () => {
  const view = readSource(new URL('../src/renderer/src/components/BrowserView.tsx', import.meta.url))
  const box = view.slice(view.indexOf('function Settings('), view.indexOf('export function BrowserView('))
  for (const gone of ['rememberSignIns', 'saveHistory', 'protect:', '<Passwords', '<SignIns', "clear('clearHistory'"]) assert.ok(!box.includes(gone), `${gone} moved to Security`)
  for (const kept of ['Homepage', 'Search engine', 'Show bookmarks bar', 'Block popups', 'Media extraction']) assert.ok(box.includes(kept), kept)
  assert.match(box, /data-testid="browser-security-link" onClick=\{openBrowserSecurity\}/)
  const dlg = readSource(new URL('../src/renderer/src/components/SecurityDialog.tsx', import.meta.url))
  assert.match(dlg, /browser: 'Browser'/)
})

test('main: only unlock/lock pass while locked; Security-page data actions never start pages but a protected Browser starts locked first', () => {
  const src = readSource(new URL('../src/main/browser.ts', import.meta.url))
  assert.match(src, /if \(action === 'unlock'\) return unlockBrowser\(p\['auth'\]\)\s*\n\s*if \(action === 'lock'\) return lockBrowser\(\)\s*\n\s*if \(locked\) return \{ ok: false, error: 'The Browser is locked\.' \}/)
  assert.match(src, /DATA_ACTIONS\.has\(name\) && !started\)[\s\S]{0,400}if \(d\.prefs\.protect && hooks\?\.lockConfigured\(\)\) await start\(\)/)
  // the unlock checks through the app's own verification (its attempt counter), not a second password
  assert.match(src, /hooks\.verify\(auth\)/)
  const shared = readSource(new URL('../src/renderer/src/components/LockScreen.tsx', import.meta.url))
  assert.match(shared, /<SecretPad mode=\{state\.mode\} submit=\{submit\}>/)
  const unlock = readSource(new URL('../src/renderer/src/components/BrowserView.tsx', import.meta.url))
  assert.match(unlock, /<SecretPad mode=\{mode\} submit=\{submit\} security=\{padSec\}/)
})
