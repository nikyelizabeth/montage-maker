// SEC-secrets-as-bytes-renderer-fields cp2: new PIN/password/master fields in the Security Lock/Recovery tabs and the
// LockScreen (new-secret screen, master backup form) are uncontrolled and cross the preload as bytes.
import { test, after, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { createElement as h, act } from 'react'
import type { SecurityState } from '../src/shared/types'
import { DEFAULT_RETRY_POLICY } from '../src/shared/types'

const dom = new JSDOM('<!doctype html><html lang="en"><head><title>t</title></head><body></body></html>', {
  url: 'http://localhost/',
  pretendToBeVisual: true
})
const g = globalThis as Record<string, unknown>
for (const k of ['window', 'document', 'HTMLElement', 'Node', 'KeyboardEvent', 'MouseEvent', 'Event', 'CustomEvent', 'getComputedStyle', 'MutationObserver']) {
  Object.defineProperty(g, k, { value: (dom.window as unknown as Record<string, unknown>)[k], configurable: true, writable: true })
}
Object.defineProperty(g, 'navigator', { value: dom.window.navigator, configurable: true })
g.IS_REACT_ACT_ENVIRONMENT = true
;(dom.window as unknown as Record<string, unknown>).ResizeObserver = class {
  observe(): void {}
  disconnect(): void {}
}

const seen: unknown[][] = []
const dec = (a: unknown[]): unknown[] => a.map((x) => (x instanceof Uint8Array ? { bytes: true, text: new TextDecoder().decode(x) } : x))
const api = {
  security: {
    setPrimary: async (...a: unknown[]) => (seen.push(['setPrimary', ...dec(a)]), { ok: true }),
    setMaster: async (...a: unknown[]) => (seen.push(['setMaster', ...dec(a)]), { ok: true }),
    unlock: async (...a: unknown[]) => (seen.push(['unlock', ...dec(a)]), { ok: true }),
    onState: () => () => {}
  }
}
;(dom.window as unknown as Record<string, unknown>).api = api

const { createRoot } = await import('react-dom/client')
const { SecurityDialog } = await import('../src/renderer/src/components/SecurityDialog')
const { LockScreen } = await import('../src/renderer/src/components/LockScreen')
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
afterEach(() => {
  act(() => root?.unmount())
  host?.remove()
  seen.length = 0
})
after(() => dom.window.close())

const setter = Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, 'value')!.set!
async function type(n: number, value: string): Promise<void> {
  const el = doc.querySelectorAll<HTMLInputElement>('input[type="password"]')[n]
  assert.ok(el, `password field ${n}`)
  await act(async () => {
    setter.call(el, value)
    el.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
  })
}
async function submitForm(sel: string): Promise<void> {
  const form = doc.querySelector(sel)!
  assert.ok(form, sel)
  await act(async () => {
    form.dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }))
    await new Promise((r) => setTimeout(r, 5))
  })
}
const emptyFields = (): boolean => [...doc.querySelectorAll<HTMLInputElement>('input[type="password"]')].every((e) => e.value === '')

function baseState(over: Partial<SecurityState> = {}): SecurityState {
  return {
    mode: 'off',
    pinLength: 4,
    locked: false,
    needsNewSecret: false,
    hasMaster: false,
    hasRecoveryKey: false,
    questions: [],
    attemptsLeft: null,
    lockedOut: false,
    encrypted: false,
    policy: { ...DEFAULT_RETRY_POLICY },
    pinDisabled: false,
    passwordRequired: false,
    passwordAfter: 'never',
    projectClose: { mode: 'never', minutes: 30 },
    sections: { library: { on: false, open: false }, jobs: { on: false, open: false } },
    alert: null,
    closeProject: false,
    decoy: false,
    hasDecoy: { primary: false, password: false },
    kdf: {},
    lockOnMinimize: false,
    idleMinutes: 0,
    autoUnlockPin: true,
    shuffleKeypad: false,
    ...over
  } as SecurityState
}

test('Security > Lock: a new PIN keeps digits only, goes as bytes, fields empty afterwards', async () => {
  await mount(h(SecurityDialog, { state: baseState(), onClose: () => {}, initialTab: 'lock' }))
  await act(async () => [...doc.querySelectorAll<HTMLButtonElement>('.segmented button')].find((b) => b.textContent === 'PIN')!.click())
  await type(0, '48x29')
  assert.equal(doc.querySelectorAll<HTMLInputElement>('input[type="password"]')[0].value, '4829', 'non-digits are dropped as typed')
  await type(1, '4829')
  await submitForm('form.security-form')
  const call = seen.find((c) => c[0] === 'setPrimary')!
  assert.equal(call[2], 'pin')
  assert.deepEqual(call[3], { bytes: true, text: '4829' })
  assert.ok(emptyFields())
})

test('Security > Lock: mismatching entries are not sent', async () => {
  await mount(h(SecurityDialog, { state: baseState(), onClose: () => {}, initialTab: 'lock' }))
  await act(async () => [...doc.querySelectorAll<HTMLButtonElement>('.segmented button')].find((b) => b.textContent === 'Password')!.click())
  await type(0, 'first password')
  await type(1, 'other password')
  await submitForm('form.security-form')
  assert.equal(seen.filter((c) => c[0] === 'setPrimary').length, 0)
  assert.ok(doc.body.textContent!.includes("The two entries don't match."))
})

test('LockScreen new-secret screen: the new password goes as bytes', async () => {
  await mount(h(LockScreen, { state: baseState({ mode: 'pin', locked: true, needsNewSecret: true }), name: 'me', onHome: () => {} }))
  await act(async () => [...doc.querySelectorAll<HTMLButtonElement>('.segmented button')].find((b) => b.textContent === 'Password')!.click())
  await type(0, 'a long new password')
  await type(1, 'a long new password')
  await submitForm('form.security-form')
  const call = seen.find((c) => c[0] === 'setPrimary')!
  assert.deepEqual(call.slice(1), ['', 'password', { bytes: true, text: 'a long new password' }])
  assert.ok(emptyFields())
})
