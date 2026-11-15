// The command-bindings subscription lives in MenuBarBindings, not App: a binding change re-renders only the menu row. A studio
// whose effect re-registers commands on every render must not loop (React #185 "Maximum update depth exceeded"), and a
// handler registered late (MediaPlayer's player.* rows, REACH-22) still shows up in the menu.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { createElement as h, act, useEffect, useSyncExternalStore } from 'react'

const dom = new JSDOM('<!doctype html><html lang="en"><head><title>t</title></head><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true })
const g = globalThis as Record<string, unknown>
for (const k of ['window', 'document', 'HTMLElement', 'Node', 'KeyboardEvent', 'MouseEvent', 'Event', 'CustomEvent', 'getComputedStyle', 'MutationObserver']) {
  Object.defineProperty(g, k, { value: (dom.window as unknown as Record<string, unknown>)[k], configurable: true, writable: true })
}
Object.defineProperty(g, 'navigator', { value: dom.window.navigator, configurable: true })
g.IS_REACT_ACT_ENVIRONMENT = true
;(dom.window as unknown as Record<string, unknown>).ResizeObserver = class { observe(): void {} disconnect(): void {} }

const { createRoot } = await import('react-dom/client')
const { MenuBar } = await import('../src/renderer/src/components/MenuBar')
const { MenuBarBindings } = await import('../src/renderer/src/components/MenuBarBindings')
const { clearCommands, getBindingsVersion, registerCommands, subscribeBindings } = await import('../src/renderer/src/store/commands')
const { resolveMenu } = await import('../src/renderer/src/store/menuItems')
type CommandContext = import('../src/shared/commands').CommandContext
type BarMenu = import('../src/renderer/src/components/MenuBar').BarMenu
const doc = dom.window.document
after(() => dom.window.close())

const ctx: CommandContext = {
  locked: false,
  projectLocked: false,
  projectProtected: false,
  projectEncrypted: false,
  windowsOpen: false,
  workspace: 'player',
  capabilities: { assistant: false, aiModels: false }
}
const NODES = [{ command: 'player.open' }, { submenu: 'Compare', items: [{ command: 'player.compare' }, { command: 'player.compareLayout' }] }]
const resolve = (): BarMenu[] => [{ id: 'media', label: '&Media', items: resolveMenu(NODES, { ctx }) }]

/** Like Arrangement before the fix: an effect with no deps, so it unregisters + re-registers on every render. */
function EveryRenderRegistrar({ renders }: { renders: { n: number } }): null {
  renders.n += 1
  useEffect(() => registerCommands({ 'player.open': { run: () => undefined } }))
  return null
}

async function mount(node: React.ReactElement): Promise<{ unmount: () => void }> {
  const host = doc.createElement('div')
  doc.body.appendChild(host)
  const root = createRoot(host)
  await act(async () => root.render(node))
  return {
    unmount: () => {
      act(() => root.unmount())
      host.remove()
    }
  }
}

test('bindings subscription in MenuBarBindings: per-render registrar does not loop, App-level parent renders once', async () => {
  clearCommands()
  const shell = { n: 0 }
  const studio = { n: 0 }
  function Shell(): React.JSX.Element {
    shell.n += 1
    return h('div', null, h(MenuBarBindings, { resolve, children: (menus: BarMenu[]) => h(MenuBar, { menus }) }), h(EveryRenderRegistrar, { renders: studio }))
  }
  const errors: unknown[] = []
  const origError = console.error
  console.error = (...a: unknown[]) => void errors.push(a)
  try {
    const m = await mount(h(Shell))
    assert.equal(shell.n, 1, 'a binding change must not re-render the App-level parent')
    assert.equal(studio.n, 1, 'the studio is not re-rendered by binding changes')
    assert.equal(errors.length, 0, String(errors[0]))
    const btn = doc.querySelector<HTMLButtonElement>('[role="menubar"] button')
    assert.ok(btn, 'menu bar shows the Media menu once player.open is bound')

    // Late mount (MediaPlayer): the Compare submenu appears without re-rendering Shell.
    const before = getBindingsVersion()
    let off: (() => void) | undefined
    await act(async () => {
      off = registerCommands({ 'player.compare': { run: () => undefined }, 'player.compareLayout': { run: () => undefined } })
    })
    assert.ok(getBindingsVersion() > before)
    assert.equal(shell.n, 1)
    await act(async () => btn!.click())
    assert.match(doc.body.textContent ?? '', /Compare/, 'late-registered row is in the open menu')
    await act(async () => off?.())
    m.unmount()
  } finally {
    console.error = origError
    clearCommands()
  }
})

test('control: the same registrar under a parent that subscribes to bindings (the old App) loops', async () => {
  clearCommands()
  function OldShell(): React.JSX.Element {
    useSyncExternalStore(subscribeBindings, getBindingsVersion)
    return h(EveryRenderRegistrar, { renders: { n: 0 } })
  }
  const origError = console.error
  console.error = () => undefined
  let threw: unknown = null
  const onUncaught = (e: unknown): void => {
    threw = e
  }
  process.on('uncaughtException', onUncaught)
  try {
    const host = doc.createElement('div')
    doc.body.appendChild(host)
    const root = createRoot(host, { onUncaughtError: (e) => (threw = e) })
    try {
      await act(async () => root.render(h(OldShell)))
    } catch (e) {
      threw = e
    }
    assert.match(String((threw as Error | null)?.message ?? threw), /Maximum update depth|#185/)
    act(() => root.unmount())
    host.remove()
  } finally {
    process.off('uncaughtException', onUncaught)
    console.error = origError
    clearCommands()
  }
})
