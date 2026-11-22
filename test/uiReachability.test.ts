/**
 * UX-extensible-ui-architecture cp5: every entry of the frozen feature inventory (test/fixtures/ui-feature-inventory.json)
 * still resolves to a registered command that is reachable (menu, native menu or Ctrl K) with the same shortcut as before.
 * If a command is changed on purpose, regenerate the fixture with `npm run ui:inventory` in the same commit.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { COMMANDS, commandById, commandState, type CommandContext } from '../src/shared/commands'
import { searchCommands } from '../src/shared/commandSearch'
import { MENU_MODEL, type MenuNode } from '../src/shared/menuModel'
import { commandOrganisation, organisationProblems, ownerOf, tierIn } from '../src/shared/commandOrganisation'

interface Row {
  id: string
  label: string
  menus: string[]
  shortcut: string | null
  also: string[]
  scope: string
  local: boolean
}
const inv = JSON.parse(readFileSync('test/fixtures/ui-feature-inventory.json', 'utf8')) as { commands: Row[] }

const inMenu = new Set<string>()
const walk = (nodes: MenuNode[]): void => {
  for (const n of nodes) {
    if ('command' in n) inMenu.add(n.command)
    else if ('submenu' in n) walk(n.items)
  }
}
for (const m of MENU_MODEL) walk(m.items)

// Some commands only exist in one state (locked project, unprotected project, a studio), so reachability is the union of these.
// UX-music-commands-studio-scope (F8): music editing needs studio music|combined; video Media needs not-music — include every studio.
const base: CommandContext = {
  locked: false,
  projectLocked: false,
  projectProtected: false,
  projectEncrypted: false,
  windowsOpen: true,
  workspace: 'montage',
  musicStudio: true,
  capabilities: { assistant: true, aiModels: true }
}
const contexts: CommandContext[] = [
  { ...base, studio: 'video' },
  { ...base, studio: 'video', projectProtected: true, projectEncrypted: true },
  { ...base, studio: 'video', projectLocked: true, liveStudio: true, imageStudio: true }, // the Live and Image pages is hidden while the dev flag is off
  { ...base, studio: 'music', inputPresets: true }, // Band setup is hidden while Labs input presets is off
  { ...base, studio: 'combined', pictureModulation: true } // Modulate picture is hidden while Labs picture modulation is off
]

test('inventory: every entry is still a registered command with the same shortcut and scope', () => {
  assert.ok(inv.commands.length > 100)
  for (const row of inv.commands) {
    const c = commandById(row.id)
    assert.ok(c, `command removed: ${row.id}`)
    assert.equal(c.shortcut ?? null, row.shortcut, `shortcut changed: ${row.id}`)
    assert.deepEqual(c.also ?? [], row.also, `extra shortcuts changed: ${row.id}`)
    assert.equal(c.scope ?? 'global', row.scope, `scope changed: ${row.id}`)
    assert.equal(!!c.local, row.local, `local flag changed: ${row.id}`)
  }
})

test('inventory: entries that had a menu entry still have one', () => {
  for (const row of inv.commands) if (row.menus.length) assert.ok(inMenu.has(row.id), `left the menus: ${row.id}`)
})

test('inventory: every entry is reachable from Ctrl K by its label', () => {
  const unreachable: string[] = []
  for (const row of inv.commands) {
    if (row.id === 'search.open') continue // Ctrl K itself: reached by its key, excluded from its own list
    const hit = contexts.some((ctx) => searchCommands(row.label, ctx, 'win32', { limit: 1000 }).some((h) => h.id === row.id))
    if (!hit) unreachable.push(row.id)
  }
  assert.ok(inv.commands.some((r) => r.id === 'search.open' && r.shortcut), 'Ctrl K keeps its shortcut')
  assert.deepEqual(unreachable, [])
})

test('organisation map: the tier/surface table names only registered commands', () => {
  assert.deepEqual(organisationProblems(), [])
})

test('organisation map: every command has an owner, and a tier wherever it is available', () => {
  const rows = (inv as unknown as { commands: (Row & { owner?: string; tiers?: Record<string, string>; availableIn?: string[] })[] }).commands
  for (const row of rows) {
    assert.equal(row.owner, ownerOf(row.id), `fixture owner stale: ${row.id} (run npm run ui:inventory)`)
    assert.ok(row.availableIn && row.tiers, `fixture lacks organisation columns: ${row.id}`)
    for (const ctx of row.availableIn) assert.ok(['primary', 'secondary', 'advanced', 'rare'].includes(row.tiers[ctx]), `${row.id} has no tier in ${ctx}`)
  }
  // Spot checks of the table itself.
  assert.equal(commandOrganisation('timeline.split').owner, 'video')
  assert.equal(commandOrganisation('music.playStop').owner, 'music')
  assert.equal(tierIn(commandOrganisation('file.new'), 'home'), 'primary')
  assert.equal(tierIn(commandOrganisation('file.new'), 'video'), 'secondary')
  assert.equal(tierIn(commandOrganisation('storage.open'), 'video'), 'rare')
})

test('inventory: no registered command is missing from the fixture', () => {
  const known = new Set(inv.commands.map((r) => r.id))
  const fresh = COMMANDS.filter((c) => !known.has(c.id)).map((c) => c.id)
  assert.deepEqual(fresh, [], 'new commands: run `npm run ui:inventory` and commit the fixture')
})

test('U2: the Music File menu has no two top-level rows that read just "Export"', () => {
  const music = contexts[3]
  const file = MENU_MODEL.find((m) => m.id === 'file')!
  const visible = (n: MenuNode): boolean =>
    'command' in n ? commandState(commandById(n.command)!, music).visible : 'submenu' in n ? n.items.some(visible) : false
  const rows = file.items.filter(visible).map((n) => ('command' in n ? commandById(n.command)!.label : 'submenu' in n ? n.submenu : ''))
  const exportRows = rows.filter((l) => /\bExport\b/.test(l))
  assert.ok(exportRows.length >= 2, `Music File menu export rows: ${exportRows.join(' | ')}`)
  const bare = exportRows.filter((l) => l.replace(/[…▸.\s]/g, '') === 'Export')
  assert.ok(bare.length <= 1, `look-alike Export rows: ${exportRows.join(' | ')}`)
  assert.equal(commandById('file.export')!.label, 'Export video…')
})

test('F8: music editing commands stay in Music / Music Video Ctrl K; Video hides them', () => {
  const video = contexts[0]
  const music = { ...base, studio: 'music' as const }
  const combined = { ...base, studio: 'combined' as const }
  for (const id of ['music.clipGain', 'music.panLaw', 'music.exportWav'] as const) {
    const c = commandById(id)!
    assert.equal(commandState(c, video).visible, false, `${id} in Video`)
    assert.equal(commandState(c, music).visible, true, `${id} in Music`)
    assert.equal(commandState(c, combined).visible, true, `${id} in Music Video`)
    assert.ok(!searchCommands(c.label, video, 'win32', { limit: 200 }).some((h) => h.id === id), `Ctrl K Video lists ${id}`)
    assert.ok(searchCommands(c.label, music, 'win32', { limit: 200 }).some((h) => h.id === id), `Ctrl K Music misses ${id}`)
  }
  assert.equal(commandState(commandById('workspace.montage')!, music).visible, false)
  assert.equal(commandState(commandById('media.importFiles')!, music).visible, false)
  assert.equal(commandState(commandById('media.importFiles')!, video).visible, true)
  assert.equal(commandState(commandById('studio.music')!, video).visible, true, 'switch to Music stays global')
})
