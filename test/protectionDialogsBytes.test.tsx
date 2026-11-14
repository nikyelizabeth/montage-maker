// SEC-secrets-as-bytes-renderer-fields cp1: the project and Library-folder password dialogs keep typed passwords out of
// React state: fields are uncontrolled, read once as raw UTF-8 bytes on submit, and empty afterwards.
import { test, after, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { createElement as h, act } from 'react'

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

type Calls = Record<string, unknown[][]>
const calls: Calls = {}
/** Records each call with every Uint8Array argument decoded at call time (the renderer wipes its bytes afterwards). */
function rec(name: string, result: unknown): (...a: unknown[]) => Promise<unknown> {
  return async (...a: unknown[]) => {
    ;(calls[name] ??= []).push(a.map((x) => (x instanceof Uint8Array ? { bytes: true, text: new TextDecoder().decode(x) } : x)))
    return result
  }
}
const record = { id: 'r1' }
const api = {
  project: {
    protect: rec('protect', { record }),
    unprotect: rec('unprotect', { ok: true }),
    changePassword: rec('changePassword', { record })
  },
  library: {
    protectSetup: rec('protectSetup', {}),
    protectUnlock: rec('protectUnlock', true),
    protectRecover: rec('protectRecover', true),
    protectChangePassword: rec('protectChangePassword', true),
    newSeparateFolder: rec('newSeparateFolder', { id: 'f1' })
  }
}
;(dom.window as unknown as Record<string, unknown>).api = api

const { createRoot } = await import('react-dom/client')
const PP = await import('../src/renderer/src/components/ProjectProtection')
const PD = await import('../src/renderer/src/components/ProtectionDialogs')
const doc = dom.window.document

let root: ReturnType<typeof createRoot> | null = null
let host: HTMLElement | null = null
async function mount(node: React.ReactElement): Promise<void> {
  host = doc.createElement('div')
  doc.body.appendChild(host)
  root = createRoot(host)
  await act(async () => root!.render(node))
}
afterEach(() => {
  act(() => root?.unmount())
  host?.remove()
  for (const k of Object.keys(calls)) delete calls[k]
})
after(() => dom.window.close())

/** Types into the n-th password input (nth among `input[type=password]`). */
async function type(n: number, value: string): Promise<void> {
  const el = doc.querySelectorAll<HTMLInputElement>('input[type="password"]')[n]
  assert.ok(el, `password field ${n}`)
  const set = Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, 'value')!.set!
  await act(async () => {
    set.call(el, value)
    el.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
  })
}
async function submit(formId: string): Promise<void> {
  const form = doc.getElementById(formId)!
  await act(async () => {
    form.dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }))
    await new Promise((r) => setTimeout(r, 5))
  })
}
async function clickPrimary(): Promise<void> {
  const b = doc.querySelector<HTMLButtonElement>('button.primary')!
  assert.equal(b.disabled, false, 'primary enabled')
  await act(async () => {
    b.click()
    await new Promise((r) => setTimeout(r, 5))
  })
}
const emptyFields = (): boolean => [...doc.querySelectorAll<HTMLInputElement>('input[type="password"]')].every((e) => e.value === '')
const pw = (text: string): { bytes: true; text: string } => ({ bytes: true, text })

test('ProtectProjectDialog: password goes as bytes, fields empty afterwards, mismatch is not sent', async () => {
  await mount(h(PP.ProtectProjectDialog, { filePath: null, external: 0, onProtected: async () => {}, onClose: () => {} }))
  await type(0, 'correct horse ü')
  await type(1, 'correct horse x')
  assert.equal(doc.querySelector<HTMLButtonElement>('button.primary')!.disabled, true, 'mismatch blocks the button')
  await type(1, 'correct horse ü')
  await clickPrimary()
  assert.deepEqual(calls.protect, [[pw('correct horse ü'), true, null]])
  assert.ok(emptyFields())
})

test('ProjectUnlockDialog: password and recovery new-password go as bytes; recovery key stays text', async () => {
  const got: unknown[] = []
  await mount(
    h(PP.ProjectUnlockDialog, {
      name: 'p',
      recovery: true,
      unlock: async (b: Uint8Array) => (got.push(['unlock', b instanceof Uint8Array, new TextDecoder().decode(b)]), null),
      recover: async (rk: string, b: Uint8Array) => (got.push(['recover', rk, b instanceof Uint8Array, new TextDecoder().decode(b)]), null),
      onCancel: () => {}
    })
  )
  await type(0, 'open sesame')
  await submit('proj-unlock-form')
  assert.deepEqual(got, [['unlock', true, 'open sesame']])
  assert.ok(emptyFields())
  await act(async () => doc.querySelector<HTMLButtonElement>('button.link')!.click())
  const rk = doc.querySelector<HTMLInputElement>('input:not([type="password"])')!
  const set = Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, 'value')!.set!
  await act(async () => {
    set.call(rk, 'KEY-1')
    rk.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
  })
  await type(0, 'brand new pass')
  await type(1, 'brand new pass')
  await submit('proj-unlock-form')
  assert.deepEqual(got[1], ['recover', 'KEY-1', true, 'brand new pass'])
  assert.ok(emptyFields())
})

test('ProjectPasswordDialog: current and new go as bytes', async () => {
  await mount(h(PP.ProjectPasswordDialog, { record: record as never, filePath: 'f', onChanged: () => {}, onCancel: () => {} }))
  await type(0, 'old password')
  await type(1, 'new password')
  await type(2, 'new password')
  await submit('proj-change-form')
  assert.deepEqual(calls.changePassword, [[record, pw('old password'), pw('new password'), 'f']])
  assert.ok(emptyFields())
})

test('RemoveProjectPasswordDialog: password goes as bytes', async () => {
  await mount(h(PP.RemoveProjectPasswordDialog, { record: record as never, filePath: null, appEncrypted: false, onRemoved: async () => {}, onCancel: () => {} }))
  await type(0, 'remove me')
  await submit('proj-remove-form')
  assert.deepEqual(calls.unprotect, [[record, pw('remove me'), null]])
  assert.ok(emptyFields())
})

test('ProtectSetupDialog: shared password goes as bytes', async () => {
  await mount(h(PD.ProtectSetupDialog, { onDone: () => {}, onCancel: () => {} }))
  await type(0, 'shared secret')
  await type(1, 'shared secret')
  await clickPrimary()
  assert.deepEqual(calls.protectSetup, [[pw('shared secret'), true]])
  assert.ok(emptyFields())
})

test('ProtectUnlockDialog: password goes as bytes', async () => {
  const area = { id: 'a1', kind: 'shared', recovery: false, unlocked: false } as never
  await mount(h(PD.ProtectUnlockDialog, { area, onDone: () => {}, onCancel: () => {} }))
  await type(0, 'let me in')
  await submit('prot-unlock-form')
  assert.deepEqual(calls.protectUnlock, [[pw('let me in'), 'a1']])
  assert.ok(emptyFields())
})

test('ChangePasswordDialog: current and new go as bytes', async () => {
  const area = { id: 'a1', kind: 'shared', recovery: false, unlocked: true } as never
  await mount(h(PD.ChangePasswordDialog, { area, onDone: () => {}, onCancel: () => {} }))
  await type(0, 'before pass')
  await type(1, 'after passw')
  await type(2, 'after passw')
  await submit('prot-change-form')
  assert.deepEqual(calls.protectChangePassword, [[pw('before pass'), pw('after passw'), 'a1']])
  assert.ok(emptyFields())
})

test('NewProtectedFolderDialog (own password): password goes as bytes', async () => {
  const lib = { protection: { shared: 'none' }, mode: 'plain' } as never
  await mount(h(PD.NewProtectedFolderDialog, { lib, parent: null, onDone: () => {}, onCancel: () => {} }))
  const name = doc.querySelector<HTMLInputElement>('input:not([type="password"]):not([type="radio"])')!
  const set = Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, 'value')!.set!
  await act(async () => {
    set.call(name, 'Vault')
    name.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
  })
  await type(0, 'folder secret')
  await type(1, 'folder secret')
  await submit('prot-new-form')
  assert.deepEqual(calls.newSeparateFolder, [['Vault', null, pw('folder secret'), true]])
  assert.ok(emptyFields())
})
