import { test } from 'node:test'
import assert from 'node:assert/strict'
import { type CommandContext } from '../src/shared/commands'
import { registerCommand, clearCommands } from '../src/renderer/src/store/commands'
import { APP_COMMAND_IDS, LEGACY_MENUS, resolveMenu } from '../src/renderer/src/store/menuItems'
import { menuCommandIds } from '../src/shared/menuModel'
import { isCommandId } from '../src/shared/commands'

const base: CommandContext = {
  locked: false,
  projectLocked: false,
  projectProtected: false,
  projectEncrypted: false,
  windowsOpen: false,
  workspace: 'montage',
  capabilities: { assistant: true, aiModels: true }
}
const bindAll = (): string[] => {
  clearCommands()
  const ran: string[] = []
  for (const id of APP_COMMAND_IDS) registerCommand(id, { run: () => void ran.push(id) })
  return ran
}
const labels = (ctx: Partial<CommandContext> = {}) =>
  resolveMenu(LEGACY_MENUS.project, { ctx: { ...base, ...ctx }, platform: 'win32', dynamic: { recent: [{ label: 'x' }] } }).map((i) => i.label)

test('every app command id and legacy menu id is a registry id', () => {
  for (const id of APP_COMMAND_IDS) assert.ok(isCommandId(id), id)
  const ids = (['project', 'settings', 'view'] as const).flatMap((k) => menuCommandIds([{ id: k, label: k, items: LEGACY_MENUS[k] }]))
  for (const id of ids) assert.ok(APP_COMMAND_IDS.includes(id), id)
})

test('project menu follows the project password state', () => {
  bindAll()
  assert.ok(labels().includes('Protect with password…'))
  assert.ok(!labels().includes('Lock project'))
  assert.ok(!labels().includes('Save unencrypted copy…'))
  const prot = labels({ projectProtected: true })
  assert.ok(prot.includes('Lock project') && prot.includes('Change project password…') && !prot.includes('Protect with password…'))
  assert.ok(prot.includes('Save unencrypted copy…'))
  const locked = labels({ projectLocked: true, projectProtected: true })
  assert.ok(locked.includes('Unlock project…') && !locked.includes('Lock project'))
  const save = resolveMenu(LEGACY_MENUS.project, { ctx: { ...base, projectLocked: true }, platform: 'win32' }).find((i) => i.label === 'Save')
  assert.equal(save?.disabled, true)
})

test('shortcut labels, run, unbound omission and separator tidying', () => {
  const ran = bindAll()
  const items = resolveMenu(LEGACY_MENUS.project, { ctx: base, platform: 'win32' })
  const save = items.find((i) => i.label === 'Save')!
  assert.equal(save.shortcut, 'Ctrl+S')
  save.onSelect!()
  assert.deepEqual(ran, ['file.save'])
  assert.equal(items[0].separator, undefined)
  assert.equal(items.at(-1)!.separator, undefined)
  clearCommands()
  assert.deepEqual(resolveMenu(LEGACY_MENUS.settings, { ctx: base }), [])
})
