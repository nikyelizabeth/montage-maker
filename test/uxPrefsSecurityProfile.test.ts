/**
 * UX-preferences-add-security-and-profile: Privacy & security and Profiles live inline in
 * Settings (no separate Security/Profile dialogs from Preferences); Security re-auth is inline.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  matchSettingsSections,
  resolveSettingsSectionId,
  SETTINGS_SECTIONS,
  visibleSettingsSections
} from '../src/shared/settingsSections'

const root = process.cwd()
const prefs = readFileSync(join(root, 'src/renderer/src/components/PreferencesDialog.tsx'), 'utf8')
const security = readFileSync(join(root, 'src/renderer/src/components/SecurityDialog.tsx'), 'utf8')
const home = readFileSync(join(root, 'src/renderer/src/components/HomePage.tsx'), 'utf8')
const app = readFileSync(join(root, 'src/renderer/src/App.tsx'), 'utf8')

test('Settings nav keeps Privacy & security and Profiles in board order', () => {
  const ids = visibleSettingsSections({ lightingAvailable: false }).map((s) => s.id)
  assert.ok(ids.includes('privacy-security'))
  assert.ok(ids.includes('profiles'))
  assert.equal(ids.indexOf('privacy-security') < ids.indexOf('profiles'), true)
  assert.equal(resolveSettingsSectionId('security'), 'privacy-security')
  assert.ok(SETTINGS_SECTIONS.some((s) => s.id === 'privacy-security'))
  assert.ok(SETTINGS_SECTIONS.some((s) => s.id === 'profiles'))
  assert.ok(matchSettingsSections('security').includes('privacy-security'))
  assert.ok(matchSettingsSections('profile').includes('profiles'))
})

test('Preferences embeds SecurityPanel and ProfileSettingsPanel (no Open Security/Profile buttons)', () => {
  assert.match(prefs, /SecurityPanel/)
  assert.match(prefs, /ProfileSettingsPanel/)
  assert.match(prefs, /data-setting=["']security-open["']/)
  assert.match(prefs, /data-settings-section=["']privacy-security["']/)
  assert.match(prefs, /data-settings-section=["']profiles["']/)
  assert.doesNotMatch(prefs, /Open Security settings/)
  assert.doesNotMatch(prefs, /Open Profile manager/)
  assert.doesNotMatch(prefs, /onOpenSecurity/)
  assert.doesNotMatch(prefs, /onOpenProfiles/)
})

test('SecurityPanel exports inline re-auth gate; dialog wraps the same panel', () => {
  assert.match(security, /export function SecurityPanel/)
  assert.match(security, /SecurityReauthGate/)
  assert.match(security, /data-testid=["']security-panel["']/)
  assert.match(security, /export function SecurityDialog/)
  assert.match(security, /<SecurityPanel/)
})

test('ProfileSettingsPanel is the shared profile settings source', () => {
  assert.match(home, /export function ProfileSettingsPanel/)
  assert.match(home, /data-testid=["']profile-settings-panel["']/)
  assert.match(home, /export function ProfileDialog/)
  assert.match(home, /ProfileSettingsPanel/)
})

test('App routes Security/Profile entry points into Preferences sections (no standalone dialogs)', () => {
  assert.match(app, /openPrefsAt\(['"]privacy-security['"]\)/)
  assert.match(app, /openPrefsAt\(['"]profiles['"]\)/)
  assert.match(app, /queuePrefsJump/)
  assert.doesNotMatch(app, /setShowSecurity\(true\)/)
  assert.doesNotMatch(app, /setShowProfile\(true\)/)
  assert.doesNotMatch(app, /<SecurityDialog/)
  assert.doesNotMatch(app, /<ProfileDialog/)
})
