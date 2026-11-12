import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readSource } from './helpers/source'
import { studioWindowPlan, switchStudioLayouts } from '../src/shared/workspaceMode'
import { DEFAULT_UI } from '../src/shared/types'

const src = (p: string): string => readSource(new URL(`../src/${p}`, import.meta.url))

test('R1: a private extraction job has a neutral title and no saved provenance', () => {
  const x = src('main/extract.ts')
  assert.ok(x.includes("if (isPrivate) return 'Private download'"))
  assert.ok(/sel\.private \? out\.library : withSource\(/.test(x), 'no source (page address/title) is attached for a private job')
  const m = /export function privateJobTitle[\s\S]*?\n}/.exec(x)
  assert.ok(m && !m[0].includes('pageUrl') && !m[0].includes('pageTitle'))
})

test('R2: lock settles pending player actions and take refuses while locked', () => {
  const w = src('main/playerWindow.ts')
  assert.ok(/takePlayerQueue = .*isLocked\(\) \? null : pending/.test(w))
  assert.ok(/onViewsClosed\(\(\) => \{[\s\S]*?settleAll\(/.test(w))
  const g = src('main/ipcGuard.ts')
  assert.ok(/export function closeViews\(\)[\s\S]*?viewsClosedHooks/.test(g))
})

test('R3: the player probe only accepts queued paths', () => {
  const w = src('main/playerWindow.ts')
  assert.ok(/!isQueuedPlayerPath\(file\)\) return null/.test(w))
  assert.ok(/pending\.items\.some\(\(i\) => i\.path === file\)/.test(w), 'exact match against the queue: UNC, relative and traversal paths are not in it')
})

test('R4: history deletion is refused from private windows', () => {
  const b = src('main/browser.ts')
  for (const a of ['historyDelete', 'historyClear']) {
    const m = new RegExp(
      `action === '${a}'[\\s\\S]{0,200}if \\(isPrivateWin\\(win\\)\\) return \\{ ok: false`
    ).exec(b)
    assert.ok(m, a)
  }
})

test('R5: the history setting says plainly when it is not encrypted', () => {
  // The history setting moved to Settings > Security > Browser (FIX-browser-bar-panels-lock-previews CP3).
  const v = src('renderer/src/components/BrowserSecurity.tsx')
  assert.ok(v.includes('saved as plain text'))
  const doc = readSource(new URL('../docs/SECURITY.md', import.meta.url))
  assert.ok(/Browser history/i.test(doc) && /plaintext|not encrypted/i.test(doc))
})

test('R6: a studio switch never docks or opens the Browser window', () => {
  const ui = switchStudioLayouts({ ...DEFAULT_UI }, 'video', 'music', ['browser', 'jobs'])
  const withMusic = { ...ui, studios: { ...ui.studios, music: { mode: 'advanced' as const, quick: DEFAULT_UI.quick, advanced: DEFAULT_UI.advanced, detached: ['browser'] } } }
  const plan = studioWindowPlan(withMusic, 'music', ['browser', 'jobs'])
  assert.ok(!plan.dock.includes('browser') && !plan.open.includes('browser'))
  assert.deepEqual(plan.dock, ['jobs'])
  const other = studioWindowPlan({ ...withMusic, studios: { ...withMusic.studios, music: { ...withMusic.studios!.music!, detached: ['browser', 'jobs'] } } }, 'music', [])
  assert.deepEqual(other.open, ['jobs'])
})
