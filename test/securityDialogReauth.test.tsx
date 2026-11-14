// UX-security-dialog-reauth-first: Security opens to the re-auth card only (no tab bar);
// after unlockSettings succeeds the tabs appear; mode off skips the gate; close+reopen asks again.
import { test, after } from 'node:test'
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

type Api = Record<string, Record<string, unknown>>
const api: Api = {}
;(dom.window as unknown as Record<string, unknown>).api = api

const { createRoot } = await import('react-dom/client')
const { SecurityDialog } = await import('../src/renderer/src/components/SecurityDialog')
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

function baseState(over: Partial<SecurityState> = {}): SecurityState {
  return {
    mode: 'pin',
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

test('PIN profile: open shows re-auth only — no tab bar, no Overview/Lock labels', async () => {
  api.security = { unlockSettings: async () => ({ ok: false, error: 'wrong' }) }
  await mount(h(SecurityDialog, { state: baseState({ mode: 'pin', pinLength: 4 }), onClose: () => {} }))
  assert.ok(doc.querySelector('[data-testid="security-reauth"] .lock-box.login-card'), 're-auth card')
  assert.equal(doc.querySelectorAll('.keypad button').length, 12, 'classic PIN keypad')
  assert.ok(doc.querySelector('.keypad button[data-key="enter"]'), '✓ always visible')
  assert.equal(doc.querySelector('[data-testid="security-tabs"]'), null, 'no tab bar before verify')
  assert.equal(doc.querySelector('[data-security-unlocked]'), null)
  for (const label of ['Overview', 'Lock', 'Access', 'Browser', 'Recovery']) {
    assert.equal(
      [...doc.querySelectorAll('.tabs button')].some((b) => b.textContent === label),
      false,
      `${label} tab not shown`
    )
  }
  unmount()
})

test('wrong PIN: one unlockSettings call, shake/error, still no tabs; right PIN shows tabs', async () => {
  const tries: string[] = []
  let answer: { ok: boolean; error?: string } = { ok: false, error: 'That is not right.' }
  api.security = {
    // The pad sends bytes that are zeroed after the call: record the text now.
    unlockSettings: async (s: Uint8Array) => {
      tries.push(new TextDecoder().decode(s))
      return answer
    }
  }
  await mount(h(SecurityDialog, { state: baseState({ mode: 'pin', pinLength: 4, autoUnlockPin: false }), onClose: () => {} }))
  const key = (k: string): HTMLButtonElement => doc.querySelector(`.keypad button[data-key="${k}"]`) as HTMLButtonElement
  for (const d of ['9', '9', '9', '9']) act(() => key(d).click())
  await act(async () => key('enter').click())
  assert.deepEqual(tries, ['9999'])
  assert.match(doc.querySelector('.lock-error')?.textContent ?? '', /not right|Wrong/)
  assert.ok(doc.querySelector('.primary-unlock.shake, .shake'), 'shake on wrong try')
  assert.equal(doc.querySelector('[data-testid="security-tabs"]'), null, 'still gated')

  answer = { ok: true }
  for (const d of ['1', '2', '3', '4']) act(() => key(d).click())
  await act(async () => key('enter').click())
  assert.deepEqual(tries, ['9999', '1234'])
  assert.ok(doc.querySelector('[data-testid="security-tabs"]'), 'tabs after verify')
  assert.ok(doc.querySelector('[data-security-unlocked="true"]'))
  assert.equal(doc.querySelector('[data-testid="security-reauth"]'), null)
  assert.ok([...doc.querySelectorAll('.tabs button')].some((b) => b.textContent === 'Overview'))
  unmount()
})

test('no password/PIN (mode off): opens straight to tabs', async () => {
  api.security = {}
  await mount(h(SecurityDialog, { state: baseState({ mode: 'off' }), onClose: () => {} }))
  assert.equal(doc.querySelector('[data-testid="security-reauth"]'), null)
  assert.ok(doc.querySelector('[data-testid="security-tabs"]'))
  assert.ok([...doc.querySelectorAll('.tabs button')].some((b) => b.textContent === 'Overview'))
  unmount()
})

test('close and reopen asks again (component remount clears the in-dialog unlock)', async () => {
  api.security = { unlockSettings: async () => ({ ok: true }) }
  await mount(h(SecurityDialog, { state: baseState({ mode: 'password' }), onClose: () => {} }))
  assert.ok(doc.querySelector('[data-testid="security-reauth"]'))
  assert.equal(doc.querySelector('.keypad'), null, 'password profile: no keypad')
  assert.ok(doc.querySelector('input[aria-label="Password"]'))
  unmount()

  await mount(h(SecurityDialog, { state: baseState({ mode: 'pin', pinLength: 4, autoUnlockPin: false }), onClose: () => {} }))
  const key = (k: string): HTMLButtonElement => doc.querySelector(`.keypad button[data-key="${k}"]`) as HTMLButtonElement
  for (const d of ['1', '2', '3', '4']) act(() => key(d).click())
  await act(async () => key('enter').click())
  assert.ok(doc.querySelector('[data-testid="security-tabs"]'), 'unlocked once')
  unmount()
  await mount(h(SecurityDialog, { state: baseState({ mode: 'pin', pinLength: 4, autoUnlockPin: false }), onClose: () => {} }))
  assert.ok(doc.querySelector('[data-testid="security-reauth"]'), 'reopen asks again')
  assert.equal(doc.querySelector('[data-testid="security-tabs"]'), null)
  unmount()
})

test('PIN auto-unlock setting is passed to SecretPad (✓ still present)', async () => {
  api.security = { unlockSettings: async () => ({ ok: false, error: 'no' }) }
  await mount(
    h(SecurityDialog, {
      state: baseState({ mode: 'pin', pinLength: 4, autoUnlockPin: true }),
      onClose: () => {}
    })
  )
  assert.ok(doc.querySelector('.keypad button[data-key="enter"]'), '✓ always visible')
  // auto-submit at full length when setting is on
  const tries: string[] = []
  api.security = {
    unlockSettings: async (s: Uint8Array) => {
      tries.push(new TextDecoder().decode(s))
      return { ok: false, error: 'no' }
    }
  }
  // remount with live unlock spy
  unmount()
  await mount(
    h(SecurityDialog, {
      state: baseState({ mode: 'pin', pinLength: 4, autoUnlockPin: true }),
      onClose: () => {}
    })
  )
  const key = (k: string): HTMLButtonElement => doc.querySelector(`.keypad button[data-key="${k}"]`) as HTMLButtonElement
  for (const d of ['5', '6', '7', '8']) await act(async () => key(d).click())
  await act(async () => new Promise((r) => setTimeout(r, 20)))
  assert.deepEqual(tries, ['5678'], 'auto-unlock submits at full length')
  unmount()
})

test('setup (no overview tab): still shows its tab bar without the re-auth gate', async () => {
  api.security = {}
  await mount(
    h(SecurityDialog, {
      state: baseState({ mode: 'pin' }),
      tabs: ['lock', 'recovery', 'encryption'],
      onClose: () => {}
    })
  )
  assert.equal(doc.querySelector('[data-testid="security-reauth"]'), null)
  assert.ok(doc.querySelector('[data-testid="security-tabs"]'))
  assert.ok(doc.querySelector('.auth-field'), 'inline confirm field for setup')
  unmount()
})

test('Lock tab: Shuffle keypad digits switch present, default off (PIN mode)', async () => {
  const sets: unknown[] = []
  api.security = {
    setOptions: async (o: unknown) => {
      sets.push(o)
    }
  }
  await mount(
    h(SecurityDialog, {
      state: baseState({ mode: 'pin', shuffleKeypad: false }),
      tabs: ['lock', 'recovery'],
      initialTab: 'lock',
      onClose: () => {}
    })
  )
  const sw = doc.querySelector('[data-testid="shuffle-keypad"]') as HTMLButtonElement | null
  assert.ok(sw, 'Shuffle keypad digits switch')
  assert.equal(sw!.getAttribute('aria-checked'), 'false', 'default off')
  await act(async () => {
    sw!.click()
  })
  assert.ok(sets.length >= 1, 'setOptions called')
  const last = sets[sets.length - 1] as { shuffleKeypad?: boolean }
  assert.equal(last.shuffleKeypad, true)
  unmount()
})
