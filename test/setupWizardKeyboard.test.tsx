// Keyboard-only walk of the 6-step onboarding: Tab / Shift+Tab / Enter move through all steps, Esc = Finish later.
// jsdom has no Tab navigation, so focus moves in DOM order unless a key handler prevented the default (as in a11yKeyboard.test.tsx).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { createElement as h, act } from 'react'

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
const noop = async (): Promise<unknown> => undefined
;(dom.window as unknown as Record<string, unknown>).api = {
  // Never-resolving reads keep the hardware and folder rows in their "reading" state, which is enough for a focus walk.
  perf: { hardware: () => new Promise(() => undefined), onChanged: () => () => undefined },
  setup: { checkFolder: () => new Promise(() => undefined), info:async () => ({ workDir: 'C:\\Temp\\w', documents: 'C:\\Temp\\d', libraryDir: 'C:\\Temp\\l' }), pickFolder: noop },
  library: { snapshot: async () => null, onChanged: () => () => undefined, onImportProgress: () => () => undefined, setPolicy: noop,create: noop, encrypt: noop, setAutoLock: noop }
}

const { createRoot } = await import('react-dom/client')
const { SetupWizard } = await import('../src/renderer/src/components/SetupWizard')
const { SETUP_STEPS } = await import('../src/shared/setup')
// src/main/settings imports electron, so the few fields draftFrom reads are given by hand.
const SETTINGS = { ui: { startMode: 'hub' }, outputDir: 'C:\\Temp\\o', performance: { mode: 'balanced' }, render: { resolution: '1080p', fps: 30 } } as never

const doc = dom.window.document
const TABBABLE = 'a[href], button:not(:disabled), input:not(:disabled):not([type=hidden]), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'
const tabbables = (): HTMLElement[] => [...doc.body.querySelectorAll<HTMLElement>(TABBABLE)]
const active = (): HTMLElement => (doc.activeElement ?? doc.body) as HTMLElement

function key(k: string, shift = false): void {
  const target = active()
  let prevented = false
  act(() => {
    const ev = new dom.window.KeyboardEvent('keydown', { key: k, shiftKey: shift, bubbles: true, cancelable: true })
    target.dispatchEvent(ev)
    prevented = ev.defaultPrevented
  })
  if (k === 'Tab' && !prevented) {
    const list = tabbables()
    const i = list.indexOf(target)
    const next = shift ? list[(i <= 0 ? list.length : i) - 1] : list[(i + 1) % list.length]
    act(() => next.focus())
  } else if (k === 'Enter' && !prevented && target.tagName === 'BUTTON') {
    // A browser turns Enter on a focused button into a click.
    act(() => target.click())
  }
}
const flush = async (): Promise<void> => {
  await act(async () => {
    await new Promise((r) => setTimeout(r, 0))
  })
}
const byText = (t: string): HTMLElement | undefined => [...doc.body.querySelectorAll<HTMLElement>('button')].find((b) => b.textContent?.trim() === t)
const currentStep = (): string | null => doc.querySelector('.onb-dots li[aria-current="step"]')?.textContent?.trim() ?? null
/** Tabs forward until the wanted button has focus (bounded, so a missing focus path fails instead of hanging). */
function tabTo(label: string): void {
  for (let n = 0; n < 80; n++) {
    if (active().tagName === 'BUTTON' && active().textContent?.trim() === label) return
    key('Tab')
  }
  assert.fail(`never reached "${label}" with Tab`)
}

test('the six onboarding steps can be walked with the keyboard alone, Esc = Finish later', async () => {
  const calls: { patches: unknown[]; closed: number } = { patches: [], closed: 0 }
  const host = doc.createElement('div')
  doc.body.appendChild(host)
  const root = createRoot(host)
  const settings = SETTINGS
  act(() =>
    root.render(
      h(SetupWizard, {
        settings,
        security: { mode: 'off' } as never,
        onPatch: (p: unknown) => void calls.patches.push(p),
        onClose: () => void calls.closed++,
        onNotice: () => undefined,
        profileName: 'Tester',
        onSaveName: async () => null
      } as never)
    )
  )
  await flush()

  const labels = SETUP_STEPS.map((s) => s.label)
  assert.equal(currentStep(), labels[0])

  // Dots are reachable by Tab: every step button is in the tab order and shows a focus target.
  const dotButtons = [...doc.querySelectorAll<HTMLElement>('.onb-dots button')]
  assert.equal(dotButtons.length, 6)
  for (const b of dotButtons) assert.ok(tabbables().includes(b), `dot not tabbable: ${b.textContent}`)

  // Tab to Continue and press Enter, step by step, to the last step.
  const seen = [currentStep()]
  for (let i = 1; i < SETUP_STEPS.length; i++) {
    const next = i === 1 ? 'Get started' : 'Continue'
    tabTo(next)
    assert.equal(doc.activeElement, byText(next), `focus is on ${next}`)
    key('Enter')
    await flush()
    seen.push(currentStep())
  }
  assert.deepEqual(seen, labels)
  assert.ok(byText('Finish → Hub'), 'last step offers Finish')

  // Shift+Tab reaches Back, Enter goes back one step.
  const startBack = active()
  for (let n = 0; n < 80 && !(active().tagName === 'BUTTON' && active().textContent?.trim() === 'Back'); n++) key('Tab', true)
  assert.equal(active().textContent?.trim(), 'Back')
  key('Enter')
  await flush()
  assert.equal(currentStep(), labels[labels.length - 2])
  assert.ok(startBack)

  // A step dot is activated with Enter.
  const firstDot = [...doc.querySelectorAll<HTMLElement>('.onb-dots button')][0]
  act(() => firstDot.focus())
  key('Enter')
  await flush()
  assert.equal(currentStep(), labels[0])

  // Esc = Finish later: setup is saved as started and closed.
  assert.equal(calls.closed, 0)
  key('Escape')
  await flush()
  assert.equal(calls.closed, 1)
  const last = calls.patches[calls.patches.length - 1] as { setup?: { status?: string } }
  assert.equal(last.setup?.status, 'started')

  act(() => root.unmount())
  host.remove()
})
