import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildNativeMenu, nativeCommandIds } from '../src/shared/nativeMenu'
import { commandById, isCommandId } from '../src/shared/commands'
import { menuCommandIds } from '../src/shared/menuModel'
import { chromeOptions, isIntegrated } from '../src/shared/chrome'

test('unlocked native menu: every command id is in the closed list and in the model', () => {
  const ids = nativeCommandIds(buildNativeMenu({ appName: 'Montage Maker', locked: false }))
  assert.ok(ids.length > 10)
  const model = new Set(menuCommandIds())
  for (const id of ids) {
    assert.ok(isCommandId(id), id)
    assert.ok(model.has(id), id)
  }
})

test('accelerators are shown but never registered (the renderer owns the keys)', () => {
  const bar = buildNativeMenu({ appName: 'X', locked: false })
  const walk = (items: readonly unknown[]): void => {
    for (const i of items as Array<{ kind: string; registerAccelerator?: boolean; items?: unknown[]; id?: string; accelerator?: string }>) {
      if (i.kind === 'command') {
        assert.equal(i.registerAccelerator, false)
        if (i.accelerator) assert.ok(commandById(i.id!)?.shortcut)
      } else if (i.kind === 'submenu') walk(i.items!)
    }
  }
  bar.forEach((m) => walk(m.items))
  const save = JSON.stringify(bar).includes('CmdOrCtrl+S')
  assert.ok(save)
})

test('locked native menu: no commands at all, only app and edit roles', () => {
  const bar = buildNativeMenu({ appName: 'Montage Maker', locked: true })
  assert.deepEqual(nativeCommandIds(bar), [])
  assert.deepEqual(bar.map((m) => m.label), ['Montage Maker', 'Edit'])
})

test('no dynamic list text and no separators at the edges', () => {
  const bar = buildNativeMenu({ appName: 'X', locked: false })
  for (const m of bar) {
    assert.notEqual(m.items[0]?.kind, 'separator', m.label)
    assert.notEqual(m.items[m.items.length - 1]?.kind, 'separator', m.label)
  }
})

test('chrome: Linux keeps the native frame unless asked; macOS never overlays; Windows integrated', () => {
  assert.equal(isIntegrated('linux', 'editor', 'auto'), false)
  assert.equal(isIntegrated('linux', 'editor', 'integrated'), true)
  assert.equal(isIntegrated('darwin', 'editor', 'auto'), false)
  assert.deepEqual(chromeOptions('editor', 'linux', 'auto'), {})
  assert.equal(isIntegrated('win32', 'editor', 'native'), false)
  assert.equal(isIntegrated('win32', 'editor', 'auto'), true)
})
