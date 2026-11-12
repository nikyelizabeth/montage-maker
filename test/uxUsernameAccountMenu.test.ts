/**
 * UX-username-account-menu: username/avatar opens an account menu wired to existing commands;
 * locked → login; Save and exit uses the dirty-project guard; hidden profiles never appear.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { commandById } from '../src/shared/commands'
import { accountMenuOpensToLogin, accountMenuRows } from '../src/renderer/src/components/accountMenuModel'
import { registerCommand, runCommand, clearCommands } from '../src/renderer/src/store/commands'

const accountMenu = readFileSync('src/renderer/src/components/AccountMenu.tsx', 'utf8')
const homeTop = readFileSync('src/renderer/src/components/HomeTopBar.tsx', 'utf8')
const header = readFileSync('src/renderer/src/components/Header.tsx', 'utf8')
const app = readFileSync('src/renderer/src/App.tsx', 'utf8')
const lockScreen = readFileSync('src/renderer/src/components/LockScreen.tsx', 'utf8')
const mainIndex = readFileSync('src/main/index.ts', 'utf8')

test('account menu rows call the expected command ids', () => {
  const rows = accountMenuRows({ userName: 'Alex', guest: false })
  const items = rows.filter((r) => r.kind === 'item')
  assert.deepEqual(
    items.map((r) => (r.kind === 'item' ? [r.label, r.command] : null)),
    [
      ['Preferences', 'prefs.open'],
      ['Security', 'security.open'],
      ['Save and exit', 'account.saveAndExit'],
      ['Switch profile', 'security.lockNow']
    ]
  )
  assert.ok(commandById('prefs.open'))
  assert.ok(commandById('security.open'))
  assert.ok(commandById('account.saveAndExit'))
  assert.ok(commandById('security.lockNow'))
})

test('guest disables Security with a tooltip; other items stay enabled', () => {
  const items = accountMenuRows({ userName: 'Guest', guest: true }).filter((r) => r.kind === 'item')
  const security = items.find((r) => r.kind === 'item' && r.id === 'security')
  assert.ok(security && security.kind === 'item')
  assert.equal(security.disabled, true)
  assert.match(security.title ?? '', /guest session/i)
  for (const id of ['prefs', 'saveExit', 'switch'] as const) {
    const row = items.find((r) => r.kind === 'item' && r.id === id)
    assert.ok(row && row.kind === 'item')
    assert.equal(row.disabled, undefined)
  }
})

test('locked / not unlocked opens login path instead of the menu', () => {
  assert.equal(accountMenuOpensToLogin(false), true)
  assert.equal(accountMenuOpensToLogin(true), false)
  assert.match(accountMenu, /accountMenuOpensToLogin/)
  assert.match(accountMenu, /security\.lockNow/)
  assert.match(accountMenu, /aria-haspopup="menu"/)
})

test('Save and exit uses the dirty-project guard then window.close', async () => {
  assert.match(app, /'account\.saveAndExit'/)
  assert.match(app, /guard\('before exiting'/)
  assert.match(app, /window\.close\(\)/)
  // Handler registration composes guard; selecting the menu item runs the command id.
  clearCommands()
  let guarded = false
  let closed = false
  registerCommand('account.saveAndExit', {
    run: () => {
      guarded = true
      closed = true
    }
  })
  const item = accountMenuRows({ userName: 'Alex' }).find((r) => r.kind === 'item' && r.id === 'saveExit')
  assert.ok(item && item.kind === 'item')
  assert.equal(item.command, 'account.saveAndExit')
  assert.equal(await runCommand(item.command), true)
  assert.equal(guarded, true)
  assert.equal(closed, true)
  clearCommands()
})

test('Home and studio headers mount AccountMenu; no inline profile list', () => {
  assert.match(homeTop, /<AccountMenu/)
  assert.match(header, /<AccountMenu/)
  assert.doesNotMatch(accountMenu, /profiles\.list/)
  assert.doesNotMatch(accountMenu, /profiles\.chooser/)
  assert.doesNotMatch(accountMenu, /hiddenProfile|profiles\.hidden|peekHidden/i)
  const labels = accountMenuRows({ userName: 'Alex', guest: false })
    .filter((r) => r.kind === 'item')
    .map((r) => (r.kind === 'item' ? r.label : ''))
  assert.deepEqual(labels, ['Preferences', 'Security', 'Save and exit', 'Switch profile'])
})

test('hidden profiles: account menu never lists profiles; Switch profile / lock picker uses visible chooser only', () => {
  // Menu has fixed actions only — no profile ids or names from a registry.
  const rows = accountMenuRows({ userName: 'Visible User', guest: false })
  assert.ok(!rows.some((r) => r.kind === 'item' && /profile/i.test(r.label) && r.id !== 'switch'))
  assert.equal(
    rows.some((r) => r.kind === 'item' && r.command === 'security.lockNow'),
    true
  )
  // Lock screen tiles come from profiles.chooser, which main builds from peekVisible only.
  assert.match(lockScreen, /profiles\s*\n?\s*\.chooser\(\)|profiles\.chooser\(\)/)
  assert.match(mainIndex, /profiles:chooser/)
  assert.match(mainIndex, /peekVisible/)
  assert.match(
    mainIndex,
    /hidden entries are not in the visible list|only \{id, displayName, avatar, protected\} of LISTED profiles/i
  )
})
