import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { COMMANDS } from '../src/shared/commands'
import { MENU_MODEL, type MenuNode } from '../src/shared/menuModel'

// B0 safety net (D7): every command id -> shortcut, extra keys, scope, local flag and menu path. Any change to a key or menu
// location fails here. To change one on purpose, delete the fixture, run this test once (it rewrites it) and review the diff.
const FIXTURE = join(process.cwd(), 'test', 'fixtures', 'shortcut-snapshot.json')

function menuPaths(): Record<string, string[]> {
  const out: Record<string, string[]> = {}
  const walk = (nodes: MenuNode[], path: string[]): void => {
    for (const n of nodes) {
      if ('command' in n) (out[n.command] ??= []).push(path.join(' > '))
      else if ('submenu' in n) walk(n.items, [...path, n.submenu])
    }
  }
  for (const m of MENU_MODEL) walk(m.items, [m.label])
  return out
}

function snapshot(): Record<string, unknown> {
  const paths = menuPaths()
  const rows: Record<string, unknown> = {}
  for (const c of COMMANDS) {
    rows[c.id] = {
      shortcut: c.shortcut ?? null,
      also: c.also ?? [],
      scope: c.scope ?? 'global',
      local: c.local ?? false,
      menu: paths[c.id] ?? []
    }
  }
  return rows
}

test('shortcut + menu path snapshot matches the committed fixture', () => {
  const now = snapshot()
  if (!existsSync(FIXTURE)) {
    writeFileSync(FIXTURE, JSON.stringify(now, null, 2) + '\n')
    assert.fail('fixture was missing and has been written: review and commit ' + FIXTURE)
  }
  const saved = JSON.parse(readFileSync(FIXTURE, 'utf8')) as Record<string, unknown>
  assert.deepEqual(Object.keys(now).sort(), Object.keys(saved).sort(), 'command id set changed')
  for (const id of Object.keys(saved)) assert.deepEqual(now[id], saved[id], `shortcut/menu changed for ${id}`)
})
