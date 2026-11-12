import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { lockOpenProjectsWhenAppLocks } from '../src/shared/lockOpenProjectsWhenAppLocks'
import { matchSettingsSections, SETTINGS_SECTIONS } from '../src/shared/settingsSections'
import { COMMANDS } from '../src/shared/commands'

const root = process.cwd()
const appSrc = readFileSync(join(root, 'src/renderer/src/App.tsx'), 'utf8')
const headerSrc = readFileSync(join(root, 'src/renderer/src/components/Header.tsx'), 'utf8')
const prefsSrc = readFileSync(join(root, 'src/renderer/src/components/PreferencesDialog.tsx'), 'utf8')
const settingsSrc = readFileSync(join(root, 'src/main/settings.ts'), 'utf8')

test('default ON: absent / undefined / true → lock; only explicit false is off', () => {
  assert.equal(lockOpenProjectsWhenAppLocks(undefined), true)
  assert.equal(lockOpenProjectsWhenAppLocks(true), true)
  assert.equal(lockOpenProjectsWhenAppLocks(false), false)
})

test('Settings has Privacy & security with the switch-row setting', () => {
  assert.ok(SETTINGS_SECTIONS.some((s) => s.id === 'privacy-security'))
  assert.ok(matchSettingsSections('lock open projects').includes('privacy-security'))
  assert.match(prefsSrc, /lock-open-projects-when-app-locks-pref/)
  assert.match(prefsSrc, /Lock open projects when the app locks/)
  assert.match(prefsSrc, /PrefsBooleanRow/)
})

test('settings load migrates absent → ON (defaultSettings + loadSettings normalize)', () => {
  assert.match(settingsSrc, /lockOpenProjectsWhenAppLocks:\s*true/)
  assert.match(settingsSrc, /lockOpenProjectsWhenAppLocks:\s*lockProjectsOnAppLock/)
})

test('App Lock calls project.lock before security.lock when the setting is ON', () => {
  assert.match(appSrc, /lockProjectsOnAppLockPref\(settingsRef\.current\?\.lockOpenProjectsWhenAppLocks\)/)
  assert.match(appSrc, /window\.api\.project\.lock/)
  assert.match(appSrc, /window\.api\.security\.lock\(\)/)
  // Explicit go-home path for the tiny button / project.lock command.
  assert.match(appSrc, /lockProjectAndGoHome/)
  assert.match(appSrc, /setAtHome\(true\)/)
})

test('tiny project-lock button: left of title, Lock this project, protected-only wiring', () => {
  assert.match(headerSrc, /project-lock-btn/)
  assert.match(headerSrc, /Lock this project/)
  assert.match(headerSrc, /data-testid="project-lock-btn"/)
  assert.match(headerSrc, /showProjectLock/)
  assert.match(appSrc, /showProjectLock=\{\!\!doc\.protection && !projectLock\}/)
})

test('project.lock has Ctrl+Alt+L (Mod+Alt+L) and goes Home', () => {
  const def = COMMANDS.find((c) => c.id === 'project.lock')
  assert.ok(def)
  assert.equal(def!.shortcut, 'Mod+Alt+L')
  assert.match(appSrc, /'project\.lock':\s*\{\s*run:\s*\(\)\s*=>\s*void lockProjectAndGoHome\(\)/)
})
