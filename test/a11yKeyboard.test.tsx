// Keyboard walk (Tab / Shift+Tab / Esc / focus return) and axe-core checks over Home, name prompt, unlock and the shared Dialog.
// jsdom has no Tab navigation, so the walk below moves focus in DOM order unless the component's own key handler prevented the default.
import { test, afterEach, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'
import { createElement as h, act, useState } from 'react'

const dom = new JSDOM('<!doctype html><html lang="en"><head><title>Montage Mirage</title></head><body><main id="root"></main></body></html>', {
  url: 'http://localhost/',
  pretendToBeVisual: true,
  runScripts: 'outside-only'
})
const g = globalThis as Record<string, unknown>
for (const k of ['window', 'document', 'HTMLElement', 'Node', 'KeyboardEvent', 'MouseEvent', 'Event', 'getComputedStyle', 'MutationObserver']) {
  Object.defineProperty(g, k, { value: (dom.window as unknown as Record<string, unknown>)[k], configurable: true, writable: true })
}
Object.defineProperty(g, 'navigator', { value: dom.window.navigator, configurable: true })
g.IS_REACT_ACT_ENVIRONMENT = true
// The unlock / profile screens read window.api only on user actions; this stub covers the mount-time calls.
;(dom.window as unknown as Record<string, unknown>).api = { profile: { signOutInfo: async () => ({ available: false, guest: false }) } }

const { createRoot } = await import('react-dom/client')
const axe = (await import('axe-core')).default
const { HomePage, NamePrompt, ProfileDialog } = await import('../src/renderer/src/components/HomePage')
const { LockScreen } = await import('../src/renderer/src/components/LockScreen')
const { themeLabel } = await import('../src/renderer/src/components/LoginParts')
const { markUnlockedOnce, resetLockSession } = await import('../src/renderer/src/store/lockSession')
const { Dialog } = await import('../src/renderer/src/ui/Dialog')
const { Button } = await import('../src/renderer/src/ui/Button')
const { UnsavedDialog } = await import('../src/renderer/src/components/UnsavedDialog')

const doc = dom.window.document
const TABBABLE = 'a[href], button:not(:disabled), input:not(:disabled):not([type=hidden]), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'

let root: ReturnType<typeof createRoot>
let host: HTMLElement
function mount(node: React.ReactElement): void {
  host = doc.createElement('div')
  doc.body.appendChild(host)
  root = createRoot(host)
  act(() => root.render(node))
}
function unmount(): void {
  act(() => root.unmount())
  host.remove()
}
const active = (): Element | null => doc.activeElement
const tabbables = (): HTMLElement[] => [...doc.body.querySelectorAll<HTMLElement>(TABBABLE)]

/** Presses Tab or Shift+Tab: runs the component's handler, then (like a browser) moves focus in DOM order unless prevented. */
function press(key: string, shift = false): boolean {
  const target = (active() ?? doc.body) as HTMLElement
  let prevented = false
  act(() => {
    const ev = new dom.window.KeyboardEvent('keydown', { key, shiftKey: shift, bubbles: true, cancelable: true })
    target.dispatchEvent(ev)
    prevented = ev.defaultPrevented
  })
  if (key === 'Tab' && !prevented) {
    const list = tabbables()
    const i = list.indexOf(active() as HTMLElement)
    const next = shift ? list[(i <= 0 ? list.length : i) - 1] : list[(i + 1) % list.length]
    act(() => next.focus())
  }
  return prevented
}

async function serious(): Promise<string[]> {
  const res = await axe.run(doc.body, {
    resultTypes: ['violations'],
    // jsdom has no layout engine: colour contrast and region checks need a real browser (covered by the harness).
    rules: { 'color-contrast': { enabled: false }, region: { enabled: false } }
  })
  return res.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 80)).join(' | ')}`)
}

const lockState = (mode: 'pin' | 'password') =>
  ({
    mode,
    locked: true,
    needsNewSecret: false,
    hasMaster: true,
    hasRecoveryKey: true,
    questions: [],
    attemptsLeft: null,
    lockedOut: false,
    passwordRequired: false,
    policy: { action: 'wait', maxAttempts: 0 }
  }) as never

afterEach(() => {
  // A failed test must not leak its DOM into the next one.
  if (host?.isConnected) unmount()
})
after(() => dom.window.close())

test('focus ring: a global :focus-visible outline exists and is not removed on buttons or inputs', () => {
  const css = readFileSync(new URL('../src/renderer/src/styles.css', import.meta.url), 'utf8')
  assert.match(css, /:focus-visible\s*\{\s*outline:\s*2px solid var\(--focus\)/)
  assert.doesNotMatch(css, /(?:^|\n)\s*(?:button|input|select|textarea)\s*(?::focus)?\s*\{[^}]*outline:\s*(?:none|0)/)
})

test('Home: first tile has focus, Tab / Shift+Tab walk every control and wrap', async () => {
  mount(h(HomePage, { name: 'Sam', hasLock: false, autoOpen: false, onOpen: () => {}, onAutoOpen: () => {}, addMode: 'signup', onAddAccount: () => {} }))
  const list = tabbables()
  assert.equal(list.length, 3, 'user tile, add account, auto-open checkbox')
  assert.equal(active(), list[0], 'the user tile has focus on open')
  press('Tab')
  assert.equal(active(), list[1])
  press('Tab')
  press('Tab')
  assert.equal(active(), list[0], 'Tab wraps')
  press('Tab', true)
  assert.equal(active(), list[2], 'Shift+Tab goes back')
  assert.deepEqual(await serious(), [])
  unmount()
})

test('NamePrompt: name box focused, invalid state announced, axe clean', async () => {
  mount(h(NamePrompt, { onSave: async () => null }))
  assert.equal((active() as HTMLElement).getAttribute('aria-label'), 'Your name')
  const dlg = doc.querySelector('[role=dialog]')
  assert.ok(dlg?.getAttribute('aria-labelledby') && doc.getElementById(dlg.getAttribute('aria-labelledby') as string))
  assert.deepEqual(await serious(), [])
  unmount()
})

test('Unlock (PIN dots and password): controls reachable by Tab, labelled, errors announced, axe clean', async () => {
  mount(h(LockScreen, { state: lockState('pin'), name: 'Sam', onHome: () => {} }))
  const pin = doc.querySelector('input[aria-label="PIN"]') as HTMLElement | null
  assert.ok(pin && pin.classList.contains('sr-only'), 'the PIN input is visually hidden (dots show the entry)')
  assert.equal(doc.querySelector('button.login-unlock'), null, 'PIN profiles: no separate Unlock button, the keypad tick submits')
  assert.equal(active(), pin, 'the PIN box has focus')
  assert.ok(tabbables().length >= 13, 'PIN input + 12 keys')
  assert.deepEqual(await serious(), [])
  unmount()
  mount(h(LockScreen, { state: lockState('password'), name: 'Sam', onHome: () => {} }))
  assert.equal((active() as HTMLElement).getAttribute('type'), 'password', 'password box has focus')
  const err = doc.querySelector('.lock-error')
  assert.ok(err && (err.getAttribute('role') === 'alert' || err.getAttribute('aria-live')), 'the unlock error is a live region')
  assert.deepEqual(await serious(), [])
  unmount()
})

/** The pad sends secrets as bytes that the IPC layer zeroes afterwards: record the text at call time. */
const seen = (a: unknown[]): unknown[] => a.map((x) => (x instanceof Uint8Array ? new TextDecoder().decode(x) : x))

test('Unlock keypad: PIN profiles only; digits fill the PIN buffer, delete removes one, enter unlocks through the same call', async () => {
  const calls: unknown[][] = []
  const api = (dom.window as unknown as { api: Record<string, unknown> }).api
  api.security = { unlock: async (...a: unknown[]) => (calls.push(seen(a)),{ ok: false, error: 'Wrong PIN.' }) }
  mount(h(LockScreen, { state: lockState('pin'), name: 'Sam', onHome: () => {} }))
  const key = (k: string): HTMLButtonElement => doc.querySelector(`.keypad button[data-key="${k}"]`) as HTMLButtonElement
  const field = doc.querySelector('input[aria-label="PIN"]') as HTMLInputElement
  assert.equal(doc.querySelectorAll('.keypad button').length, 12, '1-9, delete, 0, enter')
  assert.equal(key('1').getAttribute('aria-label'), 'Digit 1')
  assert.equal(key('delete').getAttribute('aria-label'), 'Delete last digit')
  assert.equal(key('enter').getAttribute('aria-label'), 'Unlock')
  assert.equal(key('delete').title, 'Delete the last digit (Backspace)')
  assert.equal(key('enter').title, 'Unlock with this PIN (Enter)')
  assert.ok(doc.querySelector('.login-card-title .login-lock-icon svg.icon'), 'header padlock is the design-system lock icon, not an emoji')
  assert.ok(!doc.querySelector('.login-card-title')!.textContent!.includes('\u{1F512}'))
  const filledDots = (): number => doc.querySelectorAll('.pin-dots span.filled').length
  for (const d of ['1', '2', '3', '4', '5']) act(() => key(d).click())
  assert.equal(filledDots(), 5)
  assert.equal(field.value, '', 'the hidden field never holds the digits')
  act(() => key('delete').click())
  assert.equal(filledDots(), 4)
  await act(async () => key('enter').click())
  assert.deepEqual(calls, [['primary', '1234']], 'enter goes through security.unlock("primary", pin)')
  assert.equal(field.value, '', 'a wrong PIN clears the entry')
  assert.ok(doc.querySelector('.primary-unlock.shake'), 'a wrong PIN shakes the card')
  assert.match(doc.querySelector('.lock-error')?.textContent ?? '', /Wrong PIN/)
  // The message sits between the dots (in the form) and the keypad, where the eye is.
  const msg = doc.querySelector('.lock-error.pin-message') as HTMLElement
  assert.equal(msg.previousElementSibling?.tagName, 'FORM', 'message follows the dots form')
  assert.ok(msg.nextElementSibling?.classList.contains('keypad'), 'message comes before the keypad')
  // Dots focus ring is keyboard-only: off after mount (auto-focus) and after a pointer press, on after Tab.
  const form = doc.querySelector('form.pin-entry') as HTMLFormElement
  assert.equal(form.getAttribute('data-kbd-focus'), null, 'no ring after auto-focus')
  act(() => {
    doc.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Tab', bubbles: true }))
  })
  assert.equal(form.getAttribute('data-kbd-focus'), 'true', 'ring after Tab')
  act(() => {
    doc.dispatchEvent(new dom.window.Event('pointerdown', { bubbles: true }))
  })
  assert.equal(form.getAttribute('data-kbd-focus'), null, 'a pointer press hides the ring')
  assert.deepEqual(await serious(), [])
  unmount()
  mount(h(LockScreen, { state: lockState('password'), name: 'Sam', onHome: () => {} }))
  assert.equal(doc.querySelector('.keypad'), null, 'no keypad for password profiles')
  unmount()
})

test('login footer theme label names the mode when it is not the default dark', () => {
  const ds = doc.documentElement.dataset
  const saved = { skin: ds.skin, theme: ds.theme, contrast: ds.contrast }
  try {
    delete ds.skin
    delete ds.contrast
    ds.theme = 'dark'
    assert.equal(themeLabel(), 'Mirage')
    ds.theme = 'light'
    assert.equal(themeLabel(), 'Mirage · Light')
    ds.theme = 'dark'
    ds.contrast = 'high'
    assert.equal(themeLabel(), 'Mirage · High contrast')
  } finally {
    for (const [k, v] of Object.entries(saved)) if (v === undefined) delete ds[k]
    else ds[k] = v
  }
})

test('PIN dots: each digit fills a dot, delete empties it, live text counts, typing works, no auto-submit without a known length', async () => {
  const calls: unknown[][] = []
  const api = (dom.window as unknown as { api: Record<string, unknown> }).api
  api.security = { unlock: async (...a: unknown[]) => (calls.push(seen(a)),{ ok: false, error: 'Wrong PIN.' }) }
  mount(h(LockScreen, { state: lockState('pin'), name: 'Sam', onHome: () => {} }))
  const key = (k: string): HTMLButtonElement => doc.querySelector(`.keypad button[data-key="${k}"]`) as HTMLButtonElement
  const dots = (): number => doc.querySelectorAll('.pin-dots span').length
  const filled = (): number => doc.querySelectorAll('.pin-dots span.filled').length
  const live = (): string => doc.getElementById('login-pin-progress')?.textContent ?? ''
  assert.equal(dots(), 4, 'four empty dots before typing')
  assert.equal(filled(), 0)
  assert.equal(doc.getElementById('login-pin-progress')?.getAttribute('aria-live'), 'polite')
  assert.equal(doc.querySelector('input[aria-label="PIN"]')?.getAttribute('aria-describedby'), 'login-pin-progress')
  act(() => key('7').click())
  act(() => key('3').click())
  assert.equal(filled(), 2, 'two digits fill two dots')
  assert.equal(live(), '2 of 4 to 8 digits entered')
  act(() => key('delete').click())
  assert.equal(filled(), 1, 'delete empties one dot')
  act(() => key('delete').click())
  assert.equal(filled(), 0)
  // Physical keyboard / paste: digits arrive in the focused (hidden) input and go to the buffer; letters are dropped.
  const field = doc.querySelector('input[aria-label="PIN"]') as HTMLInputElement
  const setter = Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, 'value')!.set!
  act(() => {
    setter.call(field, '7a1234')
    field.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
  })
  assert.equal(field.value, '', 'typed digits go to the byte buffer and the field is emptied again')
  assert.equal(filled(), 5, 'a fifth digit adds a fifth dot')
  assert.equal(dots(), 5)
  await act(async () => {})
  assert.deepEqual(calls, [], 'no automatic submit: the PIN length is not known to the screen')
  // Enter (form submit) unlocks through the same single call.
  await act(async () => field.form!.dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true })))
  assert.deepEqual(calls, [['primary', '71234']])
  unmount()
})

test('Auto-unlock: ON submits once at the known length, OFF waits for ✓/Enter, ✓ always shown, legacy never auto-submits', async () => {
  const calls: unknown[][] = []
  const api = (dom.window as unknown as { api: Record<string, unknown> }).api
  api.security = { unlock: async (...a: unknown[]) => (calls.push(seen(a)),{ ok: false, error: 'Wrong PIN.' }) }
  const key = (k: string): HTMLButtonElement => doc.querySelector(`.keypad button[data-key="${k}"]`) as HTMLButtonElement
  const type = async (digits: string): Promise<void> => {
    for (const d of digits) await act(async () => key(d).click())
  }
  const field = (): HTMLInputElement => doc.querySelector('input[aria-label="PIN"]') as HTMLInputElement
  const state = (extra: object) => ({ ...(lockState('pin') as object), ...extra }) as never
  const record = (a: unknown[]): number => (calls as unknown[][]).push(seen(a))

  // ON (default): the 4th digit of a 4-digit PIN makes exactly one unlock call; wrong -> shake + clear.
  mount(h(LockScreen, { state: state({ pinLength: 4 }), name: 'Sam', onHome: () => {} }))
  assert.ok(key('enter'), '✓ is on screen with auto-unlock on')
  assert.equal(doc.querySelectorAll('.pin-dots span').length, 4, 'dots show the known length')
  await type('123')
  assert.deepEqual(calls, [], 'nothing before the PIN is complete')
  await type('4')
  assert.deepEqual(calls, [['primary', '1234']], 'one call at the 4th digit')
  assert.equal(field().value, '', 'wrong PIN clears')
  assert.ok(doc.querySelector('.primary-unlock.shake'), 'wrong PIN shakes')
  assert.match(doc.querySelector('.lock-error')?.textContent ?? '', /Wrong PIN/)
  // Retyping the same PIN tries again (once); a re-render with a new state object does not resubmit.
  await type('1234')
  assert.equal(calls.length, 2, 'the same PIN typed again is a new try')
  calls.length = 0
  api.security = { unlock: async (...a: unknown[]) => (record(a), { ok: false, lockedOut: true }) }
  act(() => root.render(h(LockScreen, { state: state({ pinLength: 4 }), name: 'Sam', onHome: () => {} })))
  await type('5678')
  assert.equal(calls.length, 1)
  await act(async () => root.render(h(LockScreen, { state: state({ pinLength: 4, attemptsLeft: 0 }), name: 'Sam', onHome: () => {} })))
  assert.equal(calls.length, 1, 're-render with the full entry still there makes no second call')
  unmount()

  // OFF: no call until ✓; Enter works too.
  calls.length = 0
  api.security = { unlock: async (...a: unknown[]) => (record(a), { ok: false, error: 'Wrong PIN.' }) }
  mount(h(LockScreen, { state: state({ pinLength: 4, autoUnlockPin: false }), name: 'Sam', onHome: () => {} }))
  assert.ok(key('enter'), '✓ is on screen with auto-unlock off')
  await type('1234')
  assert.deepEqual(calls, [], 'setting off: no automatic call')
  await act(async () => key('enter').click())
  assert.deepEqual(calls, [['primary', '1234']], '✓ submits')
  await type('4321')
  await act(async () => field().form!.dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true })))
  assert.deepEqual(calls[1], ['primary', '4321'], 'Enter submits')
  unmount()

  // Legacy lock (no stored length): ✓ only even with the setting on.
  calls.length = 0
  mount(h(LockScreen, { state: state({ autoUnlockPin: true }), name: 'Sam', onHome: () => {} }))
  await type('12345678')
  assert.deepEqual(calls, [], 'no length known: never auto-submits')
  assert.ok(key('enter'))
  unmount()
})

test('Unlock after a profile click (first unlock): avatar + name above the dots and round keypad; actions are real buttons', async () => {
  resetLockSession()
  mount(h(LockScreen, { state: lockState('pin'), name: 'Sam', onHome: () => {} }))
  assert.equal(doc.querySelector('[data-login-stage]')?.getAttribute('data-login-stage'), 'pad')
  assert.ok(doc.querySelector('.login-bare .login-who .profile-avatar'), 'the chosen profile avatar sits above the entry')
  assert.match(doc.querySelector('.login-card-title')?.textContent ?? '', /Unlock Sam/, 'screen readers hear "Unlock Sam"')
  assert.equal(doc.querySelectorAll('.keypad button').length, 12)
  assert.equal(doc.querySelectorAll('.pin-dots span').length, 4, 'the PIN dots stay visible')
  for (const a of ['other-way', 'home']) {
    const b = doc.querySelector(`[data-action="${a}"]`)
    assert.equal(b?.tagName, 'BUTTON', `${a} is a <button>`)
    assert.ok(b?.classList.contains('login-pill'), `${a} is a pill button`)
  }
  assert.equal(doc.querySelector('.lock-links button.link'), null, 'no text links left on the unlock screen')
  assert.equal(doc.querySelector('[data-action="home"]')?.textContent, 'Switch user / Home')
  assert.deepEqual(await serious(), [])
  unmount()
})

test('In-session lock: profile tiles only, no keypad until the own tile is clicked; "Other profiles" goes back to the tiles', async () => {
  resetLockSession()
  markUnlockedOnce()
  try {
    mount(h(LockScreen, { state: lockState('pin'), name: 'Sam', onHome: () => {} }))
    assert.equal(doc.querySelector('[data-login-stage]')?.getAttribute('data-login-stage'), 'tiles')
    assert.equal(doc.querySelector('.keypad'), null, 'keypad hidden on the tiles')
    assert.equal(doc.querySelector('.pin-dots'), null)
    assert.equal(doc.querySelector('input[aria-label="PIN"]'), null, 'no PIN field before a profile is chosen')
    const me = doc.querySelector('[data-tile="me"]') as HTMLButtonElement
    assert.ok(me, 'own tile shown')
    assert.deepEqual(await serious(), [])
    act(() => me.click())
    assert.equal(doc.querySelector('[data-login-stage]')?.getAttribute('data-login-stage'), 'pad')
    assert.equal(doc.querySelectorAll('.keypad button').length, 12, 'keypad appears after the click')
    assert.equal(doc.querySelector('.login-choose'), null, 'no tile row next to the keypad')
    const back = doc.querySelector('[data-action="other-profile"]') as HTMLButtonElement
    assert.equal(back?.tagName, 'BUTTON')
    assert.equal(back.textContent, 'Other profiles', 'label differs from "Switch user / Home" (different outcome)')
    assert.equal(doc.querySelector('[data-action="home"]')?.textContent, 'Switch user / Home')
    act(() => back.click())
    assert.equal(doc.querySelector('[data-login-stage]')?.getAttribute('data-login-stage'), 'tiles')
    assert.equal(doc.querySelector('.keypad'), null)
    unmount()
  } finally {
    resetLockSession()
  }
})

test('ProfileDialog: Escape closes', async () => {
  let closed = 0
  mount(h(ProfileDialog, { profile: { displayName: 'Sam', autoOpen: false } as never, hasLock: false, onSave: async () => null, onClose: () => closed++, onSignOut: () => {} }))
  assert.equal((active() as HTMLElement).getAttribute('aria-label'), 'Your name')
  // the handler is on the backdrop; the key event bubbles from the focused input
  press('Escape')
  assert.equal(closed, 1)
  assert.deepEqual(await serious(), [])
  unmount()
})

test('shared Dialog: focus moves in, Tab is trapped both ways, Esc closes, focus returns to the trigger', async () => {
  function Host(): React.JSX.Element {
    const [open, setOpen] = useState(false)
    return h(
      'div',
      null,
      h('button', { id: 'trigger', onClick: () => setOpen(true) }, 'Open'),
      open ? h(Dialog, { title: 'Rename', onClose: () => setOpen(false), actions: h(Button, { onClick: () => setOpen(false) }, 'Done'), children: h('input', { 'aria-label': 'Name' }) }) : null
    )
  }
  mount(h(Host))
  const trigger = doc.getElementById('trigger') as HTMLElement
  act(() => trigger.focus())
  act(() => trigger.click())
  const dlg = doc.querySelector('[role=dialog]') as HTMLElement
  assert.ok(dlg.contains(active()), 'focus moved into the dialog')
  const inside = [...dlg.querySelectorAll<HTMLElement>(TABBABLE)]
  assert.equal(active(), inside[0])
  press('Tab', true)
  assert.equal(active(), inside[inside.length - 1], 'Shift+Tab from the first control wraps to the last')
  press('Tab')
  assert.equal(active(), inside[0], 'Tab from the last control wraps to the first')
  assert.deepEqual(await serious(), [])
  press('Escape')
  assert.equal(doc.querySelector('[role=dialog]'), null, 'Esc closes')
  assert.equal(active(), trigger, 'focus returns to the opener')
  unmount()
})

test('shared Dialog: sizes S/M/L, Enter runs the primary action, danger names the object and ignores Esc/Enter', () => {
  const w = (size?: 'S' | 'M' | 'L'): string => {
    mount(h(Dialog, { title: 'T', size, onClose: () => {}, children: h('input', { 'aria-label': 'Name' }) }))
    const v = (doc.querySelector('.ui-dialog') as HTMLElement).style.maxWidth
    unmount()
    return v
  }
  assert.deepEqual([w('S'), w('M'), w('L'), w()], ['400px', '560px', '760px', '560px'])

  let ok = 0
  let closed = 0
  mount(
    h(Dialog, {
      title: 'Rename',
      onClose: () => closed++,
      actions: [h(Button, { key: 'c', onClick: () => closed++ }, 'Cancel'), h('button', { key: 'p', className: 'primary', onClick: () => ok++ }, 'Save')],
      children: h('input', { 'aria-label': 'Name' })
    })
  )
  assert.equal((active() as HTMLElement).tagName, 'INPUT')
  press('Enter')
  assert.equal(ok, 1, 'Enter in the input runs the primary button')
  unmount()

  let deleted = 0
  mount(
    h(Dialog, {
      title: 'Delete project?',
      danger: { object: 'Summer trip' },
      onClose: () => closed++,
      actions: h('button', { className: 'primary', onClick: () => deleted++ }, 'Delete'),
      children: h('input', { 'aria-label': 'Confirm' })
    })
  )
  const dlg = doc.querySelector('[role=alertdialog]') as HTMLElement
  assert.ok(dlg, 'danger dialogs are alertdialogs')
  assert.equal(dlg.querySelector('.ui-dialog-object')?.textContent, 'Summer trip')
  const before = closed
  press('Enter')
  press('Escape')
  assert.equal(deleted, 0, 'Enter never triggers the destructive action')
  assert.equal(closed, before, 'Esc does not dismiss a danger dialog')
  assert.equal(dlg.querySelector('.ui-dialog-x'), null, 'danger dialogs have no header close button')
  unmount()
})

test('UnsavedDialog: Cancel · Don\'t save · Save (primary right-most), focus starts on Cancel', () => {
  mount(h(UnsavedDialog, { name: 'Trip', action: 'opening another project', onSave: () => {}, onDiscard: () => {}, onCancel: () => {} }))
  const labels = [...doc.querySelectorAll('.ui-dialog-actions button')].map((b) => b.textContent?.trim())
  assert.deepEqual(labels, ['Cancel', "Don't save", 'Save'])
  assert.ok(doc.querySelector('.ui-dialog-actions button:last-child')?.classList.contains('ui-btn-primary'), 'Save is the primary, right-most')
  assert.equal((active() as HTMLElement).textContent?.trim(), 'Cancel')
  unmount()
})

test('shared Dialog: header close button, icon badge and details slot', () => {
  let closed = 0
  mount(h(Dialog, { title: 'Export failed', icon: 'error', details: h('a', { href: '#' }, 'Details'), onClose: () => closed++, children: h('input', { 'aria-label': 'Name' }) }))
  const x = doc.querySelector('.ui-dialog-x') as HTMLButtonElement
  assert.equal(x.getAttribute('aria-label'), 'Close')
  assert.equal((active() as HTMLElement).tagName, 'INPUT', 'initial focus skips the close button')
  assert.ok(doc.querySelector('.ui-dialog-icon-error'))
  assert.ok(doc.querySelector('.ui-dialog-details a'))
  act(() => x.click())
  assert.equal(closed, 1, 'the close button closes')
  unmount()
})

test('Security › Lock: immediate settings are switches; their explanation is a tooltip shown on keyboard focus', async () => {
  const { SecurityDialog } = await import('../src/renderer/src/components/SecurityDialog')
  const saved: Record<string, unknown>[] = []
  const api = (dom.window as unknown as { api: Record<string, unknown> }).api
  api.security = { setOptions: async (s: Record<string, unknown>) => void saved.push(s) }
  const state = { ...(lockState('pin') as object), locked: false, lockOnMinimize: false, idleMinutes: 0, autoUnlockPin: true, shuffleKeypad: false } as never
  mount(h(SecurityDialog, { state, onClose: () => {}, tabs: ['lock'] }))
  const switches = [...doc.querySelectorAll<HTMLElement>('[role=switch]')].map((s) => s.dataset.testid)
  const lockSwitches = ['lock-on-minimize', 'block-protected-copy', 'hide-from-capture', 'hide-protected-from-capture', 'auto-unlock-pin', 'shuffle-keypad']
  assert.deepEqual(switches, lockSwitches, 'Lock tab switches are role=switch')
  assert.equal(doc.querySelector('.security input[type=checkbox]'), null, 'no raw checkbox left on the Lock tab')
  for (const id of lockSwitches) {
    const sw = doc.querySelector<HTMLElement>(`[data-testid=${id}]`)!
    assert.equal(sw.closest('[title]'), null, `${id}: no title= tooltip`)
    act(() => sw.focus())
    const tip = doc.querySelector('[role=tooltip]')
    assert.ok(tip, `${id}: tooltip shown on focus`)
    if (id === 'auto-unlock-pin') assert.match(tip!.textContent ?? '', /A PIN set by an older version needs ✓ once; after that it unlocks automatically\./)
    if (id === 'block-protected-copy') assert.match(tip!.textContent ?? '', /nothing can be copied out of a protected project/)
    if (id === 'shuffle-keypad') assert.match(tip!.textContent ?? '', /random order every time a PIN keypad is shown/)
    act(() => sw.blur())
    assert.equal(doc.querySelector('[role=tooltip]'), null, `${id}: tooltip hides on blur`)
  }
  act(() => doc.querySelector<HTMLElement>('[data-testid=lock-on-minimize]')!.click())
  assert.equal(saved.at(-1)?.lockOnMinimize, true, 'switch saves lockOnMinimize')
  delete api.security
  unmount()
})
