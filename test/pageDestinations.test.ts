import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { PAGE_DESTINATIONS, currentPage, pageDestinationsFor, pillDotColour, studioTabStates } from '../src/shared/pageDestinations'
import { commandById, commandState } from '../src/shared/commands'
import { navFor } from '../src/shared/navModel'

const PAGES = ['home', 'library', 'player', 'browser', 'split', 'convert', 'jobs', 'documents']

test('Live page (LIVE-scenes-sources-ui-finish): hidden while liveStudio is dark, one more page + nav tab + visible command when flagged', () => {
  assert.deepEqual(pageDestinationsFor({}), PAGE_DESTINATIONS)
  assert.deepEqual(pageDestinationsFor({ liveStudio: false }).map((d) => d.id), PAGES)
  const on = pageDestinationsFor({ liveStudio: true })
  assert.deepEqual(on.map((d) => d.id), [...PAGES, 'live'])
  assert.ok(commandById(on[on.length - 1]!.command), 'Ctrl K command exists')
  assert.equal(currentPage('live'), 'live')
  for (const studio of ['video', 'music', 'combined'] as const) {
    assert.ok(!navFor({ studio, flags: { musicStudio: true } }).tabs.includes('live'), `${studio}: dark`)
    assert.ok(navFor({ studio, flags: { musicStudio: true, liveStudio: true } }).tabs.includes('live'), `${studio}: flagged`)
  }
  const c = commandById('workspace.live')!
  const base = { locked: false, projectLocked: false, projectProtected: false, projectEncrypted: false, windowsOpen: false, workspace: 'jobs', capabilities: { assistant: true, aiModels: true } }
  assert.equal(commandState(c, base).visible, false, 'dark: no palette entry')
  assert.equal(commandState(c, { ...base, liveStudio: true }).visible, true)
  assert.equal(commandState(c, { ...base, liveStudio: true, locked: true }).visible, false)
})

test('every page appears exactly once in the shared page list, each opened by a registry command', () => {
  assert.deepEqual(PAGE_DESTINATIONS.map((d) => d.id), PAGES)
  assert.equal(new Set(PAGE_DESTINATIONS.map((d) => d.label)).size, PAGES.length)
  for (const d of PAGE_DESTINATIONS) assert.ok(commandById(d.command), `${d.id}: command ${d.command} is in the registry (Ctrl K)`)
})

test('page pill labels settle on one name from the registry (F14)', () => {
  const byId = Object.fromEntries(PAGE_DESTINATIONS.map((d) => [d.id, d.label]))
  assert.equal(byId.player, 'Player', 'OP-2: the pill says "Player"; menus and Ctrl K keep "Media Player"')
  assert.equal(byId.split, 'Split / Trim')
  assert.equal(byId.jobs, 'Jobs')
  for (const d of PAGE_DESTINATIONS) {
    const c = commandById(d.command)!
    assert.equal(d.label, c.shortLabel ?? c.label, d.id)
  }
})

test('currentPage names the page, or null for a studio', () => {
  assert.equal(currentPage('browser'), 'browser')
  assert.equal(currentPage('library'), 'library')
  assert.equal(currentPage('player'), 'player')
  assert.equal(currentPage('montage'), null)
})

const MODES = ['video', 'music', 'combined'] as const

test('on a page no studio tab is checked; the project studio keeps the tab stop with a hint', () => {
  for (const page of ['library', 'browser', 'split', 'convert', 'jobs', 'player'] as const) {
    const tabs = studioTabStates(MODES, 'video', page)
    assert.equal(tabs.filter((t) => t.checked).length, 0, page)
    assert.deepEqual(tabs.filter((t) => t.tabStop).map((t) => t.id), ['video'])
    assert.deepEqual(tabs.filter((t) => t.projectStudio).map((t) => t.id), ['video'])
  }
})

test('in Music Video Studio the three tabs show, Music Video checked', () => {
  const tabs = studioTabStates(MODES, 'combined', null)
  assert.deepEqual(tabs.map((t) => t.id), ['video', 'music', 'combined'])
  assert.deepEqual(tabs.filter((t) => t.checked).map((t) => t.id), ['combined'])
  assert.equal(tabs.filter((t) => t.projectStudio).length, 0)
  const bars = readFileSync('src/renderer/src/components/HeaderStudioBars.tsx', 'utf8')
  const fn = bars.slice(bars.indexOf('export function HeaderStudioTabs'), bars.indexOf('export function HeaderModeSwitch'))
  assert.doesNotMatch(fn, /studio === 'combined'/, 'studio tabs no longer hide themselves in Music Video Studio')
})

test('pill dot uses existing tokens: studio colour in a studio, neutral on a page, green for Browser', () => {
  assert.equal(pillDotColour('video', null), 'var(--track-5)')
  assert.equal(pillDotColour('music', null), 'var(--mirage-pink)')
  assert.equal(pillDotColour('combined', null), 'var(--mirage-violet)')
  assert.equal(pillDotColour('video', 'library'), 'var(--muted)')
  assert.equal(pillDotColour('music', 'browser'), 'var(--ok)')
  assert.equal(pillDotColour('video', 'player'), 'var(--accent)')
})

test('the studio bar has one page selector: the left pill (studios + every page once), no centred page menu', () => {
  const header = readFileSync('src/renderer/src/components/Header.tsx', 'utf8')
  const bars = readFileSync('src/renderer/src/components/HeaderStudioBars.tsx', 'utf8')
  const src = header + '\n' + bars
  assert.doesNotMatch(src, /studio-bar-title/)
  assert.doesNotMatch(src, /title="Switch page"/)
  // The pill menu: the studios, a separator, then every page of the shared list (each once).
  const items = bars.slice(bars.indexOf('function pagePillItems'), bars.indexOf('export function HeaderPagePill'))
  assert.equal(items.match(/pages\.map/g)?.length, 1)
  assert.match(items, /modes\.map/)
  // Every non-Home bar gets a pill instance from Header (null = studio, page = every page incl. the Player page, OP-2).
  assert.equal(header.match(/<HeaderPagePill /g)?.length, 2)
  assert.match(bars, /export function HeaderPlayerStudioBar/)
  assert.match(bars, /export function HeaderMontageStudioBar/)
  assert.match(bars, /export function HeaderMusicStudioBar/)
  assert.match(bars, /export function HeaderWorkspaceStudioBar/)
  // Only one Menu carries the studio-pill class (built once in HeaderPagePill).
  assert.equal(bars.match(/className="studio-pill"/g)?.length, 1)
})
