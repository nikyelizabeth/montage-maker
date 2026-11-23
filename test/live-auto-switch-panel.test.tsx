// FIX-LP-auto-switch-review M1 / M2: SwitchRulesPanel locked notice + disabled Focused-app kind.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { createElement as h, act } from 'react'
import type { LiveScene, LiveSource } from '../src/shared/live/scene'
import type { LiveSwitchConfig } from '../src/shared/live/switchRules'

const dom = new JSDOM('<!doctype html><html lang="en"><head><title>t</title></head><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true })
const g = globalThis as Record<string, unknown>
for (const k of ['window', 'document', 'HTMLElement', 'Node', 'KeyboardEvent', 'MouseEvent', 'Event', 'CustomEvent', 'getComputedStyle', 'MutationObserver']) {
  Object.defineProperty(g, k, { value: (dom.window as unknown as Record<string, unknown>)[k], configurable: true, writable: true })
}
Object.defineProperty(g, 'navigator', { value: dom.window.navigator, configurable: true })
g.IS_REACT_ACT_ENVIRONMENT = true
const RO = class { observe(): void {} disconnect(): void {} }
;(dom.window as unknown as Record<string, unknown>).ResizeObserver = RO
Object.defineProperty(g, 'ResizeObserver', { value: RO, configurable: true, writable: true })

const { createRoot } = await import('react-dom/client')
const { SwitchRulesPanel } = await import('../src/renderer/src/components/live/SwitchRulesPanel')
const { defaultSwitchConfig, upsertSwitchRule } = await import('../src/shared/live/switchRules')
const doc = dom.window.document
const host = doc.createElement('div')
doc.body.appendChild(host)
const root = createRoot(host)
after(() => {
  act(() => root.unmount())
  dom.window.close()
})

const scenes: LiveScene[] = [{ id: 'a', name: 'Cam A', sources: [], layout: { id: 'single' } }]
const sources: LiveSource[] = [{ id: 'cam1', kind: 'camera', label: 'Cam 1' }]
const cfgWithRule = upsertSwitchRule(defaultSwitchConfig(), {
  id: 'r1', kind: 'speaker', enabled: true, priority: 10, sceneId: 'a', sourceId: 'cam1', thresholdDb: -40, holdMs: 500
})
// Saved app rule must still appear in the list (additive; no migration).
const cfgWithApp = upsertSwitchRule(cfgWithRule, {
  id: 'r-app', kind: 'app', enabled: true, priority: 20, sceneId: 'a', appMatch: 'Code', holdMs: 500
})

const flush = async (): Promise<void> => { for (let i = 0; i < 5; i++) await act(async () => { await new Promise((r) => setTimeout(r, 0)) }) }

const mount = async (over: { locked?: boolean; cfg?: LiveSwitchConfig; armed?: boolean }): Promise<void> => {
  await act(async () => {
    root.render(h(SwitchRulesPanel, {
      cfg: over.cfg ?? cfgWithRule,
      scenes,
      sources,
      armed: over.armed ?? false,
      locked: over.locked,
      onChange: () => {},
      onRearm: () => {},
      onDisarm: () => {}
    }))
  })
  await flush()
}

test('M1: locked shows curtain pause notice and disables Re-arm', async () => {
  await mount({ locked: true, cfg: cfgWithRule, armed: false })
  const note = doc.querySelector('[data-testid="live-switch-locked"]')
  assert.ok(note, 'locked Notice present')
  assert.match(note!.textContent ?? '', /Automation paused - privacy curtain is on/)
  const rearm = doc.querySelector('[data-testid="live-switch-rearm"]') as HTMLButtonElement | null
  assert.ok(rearm)
  assert.equal(rearm!.disabled, true)
})

test('M1: unlocked with rules allows Re-arm when not armed', async () => {
  await mount({ locked: false, cfg: cfgWithRule, armed: false })
  assert.equal(doc.querySelector('[data-testid="live-switch-locked"]'), null)
  const rearm = doc.querySelector('[data-testid="live-switch-rearm"]') as HTMLButtonElement | null
  assert.ok(rearm)
  assert.equal(rearm!.disabled, false)
})

test('M2: Focused app / window option is disabled with coming-later hint; saved app rules still list', async () => {
  await mount({ locked: false, cfg: cfgWithApp, armed: false })
  const sel = doc.querySelector('[data-testid="live-switch-kind"]') as HTMLSelectElement | null
  assert.ok(sel)
  const appOpt = [...sel!.options].find((o) => o.value === 'app')
  assert.ok(appOpt)
  assert.equal(appOpt!.disabled, true)
  assert.match(appOpt!.textContent ?? '', /coming later/i)
  const row = doc.querySelector('[data-testid="live-switch-row-r-app"]')
  assert.ok(row, 'existing app rule still listed')
  assert.match(row!.textContent ?? '', /app/)
})
