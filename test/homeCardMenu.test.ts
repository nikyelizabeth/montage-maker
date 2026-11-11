/**
 * UX-home-card-menu-password-and-rename: Home card ⋯ / context menu items by protect state;
 * App open-path uses ProjectProtection dialogs (no direct project:protect from the card).
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { homeCardMenuItems, homeCardProtectState } from '../src/renderer/src/components/homeCardMenu'

const handlers = {
  onReveal: () => {},
  onRemove: () => {},
  onRename: () => {},
  onAddPassword: () => {},
  onChangePassword: () => {},
  onRemovePassword: () => {},
  onLockNow: () => {}
}

test('unprotected menu: Rename, Add password, Reveal, Remove — no Lock now / Change / Remove password', () => {
  const labels = homeCardMenuItems('unprotected', handlers).map((i) => i.label)
  assert.deepEqual(
    labels.filter((l) => l),
    ['Rename…', 'Add password…', 'Reveal in folder', 'Remove from Home']
  )
  assert.ok(!labels.includes('Lock now'))
  assert.ok(!labels.includes('Change password…'))
})

test('no menu row has a tooltip (it would cover the rows below)', () => {
  for (const p of ['unprotected', 'unlocked', 'locked'] as const) {
    for (const it of homeCardMenuItems(p, handlers)) assert.equal(it.title, undefined, `${p}: ${it.label}`)
  }
})

test('unlocked protected menu: Change / Remove password + Lock now', () => {
  const items = homeCardMenuItems('unlocked', handlers)
  const labels = items.map((i) => i.label)
  assert.ok(labels.includes('Change password…'))
  assert.ok(labels.includes('Remove password…'))
  assert.ok(labels.includes('Lock now'))
  assert.ok(!labels.includes('Add password…'))
  assert.equal(items.find((i) => i.label === 'Lock now')?.disabled, undefined)
})

test('locked protected menu: Change / Remove disabled; no Lock now; Rename disabled', () => {
  const items = homeCardMenuItems('locked', handlers)
  assert.equal(items.find((i) => i.label === 'Rename…')?.disabled, true)
  assert.equal(items.find((i) => i.label === 'Change password…')?.disabled, true)
  assert.equal(items.find((i) => i.label === 'Remove password…')?.disabled, true)
  assert.ok(!items.some((i) => i.label === 'Lock now'))
})

test('homeCardProtectState: locked preview wins; else open protected+unlocked; else unprotected', () => {
  assert.equal(homeCardProtectState({ locked: true, file: 'C:\\a.montage.json', openFile: 'C:\\a.montage.json', openProtected: true, openLocked: false }), 'locked')
  assert.equal(
    homeCardProtectState({ locked: false, file: 'C:\\a.montage.json', openFile: 'C:\\a.montage.json', openProtected: true, openLocked: false }),
    'unlocked'
  )
  assert.equal(
    homeCardProtectState({ locked: false, file: 'C:\\a.montage.json', openFile: 'C:\\a.montage.json', openProtected: true, openLocked: true }),
    'unprotected'
  )
  assert.equal(homeCardProtectState({ locked: false, file: 'C:\\b.montage.json', openFile: 'C:\\a.montage.json', openProtected: true, openLocked: false }), 'unprotected')
})

test('HubRecentCard wires menu helper and does not call project.protect directly', () => {
  const card = readFileSync('src/renderer/src/components/HubRecentCard.tsx', 'utf8')
  assert.match(card, /homeCardMenuItems/)
  assert.match(card, /onAddPassword/)
  assert.match(card, /onLockNow/)
  assert.match(card, /ContextMenu/)
  assert.doesNotMatch(card, /api\.project\.protect/)
  assert.doesNotMatch(card, /project:protect/)
})

test('App open-path: Home password actions use ProjectProtection dialogs / project.lock; rename uses project.rename', () => {
  const app = readFileSync('src/renderer/src/App.tsx', 'utf8')
  assert.match(app, /homePasswordDialog/)
  assert.match(app, /onAddPassword=\{\(f\) => homePasswordDialog\(f, 'protect'\)\}/)
  assert.match(app, /onChangePassword=\{\(f\) => homePasswordDialog\(f, 'change'\)\}/)
  assert.match(app, /onRemovePassword=\{\(f\) => homePasswordDialog\(f, 'remove'\)\}/)
  assert.match(app, /onLockNow=\{homeLockNow\}/)
  assert.match(app, /onRenameRecent=\{homeRenameRecent\}/)
  assert.match(app, /setProjectDialog\('protect'\)/)
  assert.match(app, /window\.api\.project\.lock/)
  assert.match(app, /window\.api\.project\.rename/)
  // Card path must not invoke protect IPC itself — only the dialog does.
  assert.match(app, /ProtectProjectDialog/)
  assert.match(app, /ProjectPasswordDialog/)
  assert.match(app, /RemoveProjectPasswordDialog/)
})
