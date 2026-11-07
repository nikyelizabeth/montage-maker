/**
 * UX-extensible-ui-architecture cp5: every entry of the frozen feature inventory (test/fixtures/ui-feature-inventory.json)
 * still resolves to a registered command that is reachable (menu, native menu or Ctrl K) with the same shortcut as before.
 * If a command is changed on purpose, regenerate the fixture with `npm run ui:inventory` in the same commit.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { COMMANDS, commandById, type CommandContext } from '../src/shared/commands'
import { searchCommands } from '../src/shared/commandSearch'
import { MENU_MODEL, type MenuNode } from '../src/shared/menuModel'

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
  base,
  { ...base, projectProtected: true, projectEncrypted: true },
  { ...base, projectLocked: true },
  { ...base, studio: 'music' },
  { ...base, studio: 'combined' }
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

test('inventory: no registered command is missing from the fixture', () => {
  const known = new Set(inv.commands.map((r) => r.id))
  const fresh = COMMANDS.filter((c) => !known.has(c.id)).map((c) => c.id)
  assert.deepEqual(fresh, [], 'new commands: run `npm run ui:inventory` and commit the fixture')
})
