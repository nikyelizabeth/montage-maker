/**
 * UX-preferences-cleanup + UX-preferences-collapsed-and-alphabetical: shared boolean rows,
 * collapsible categories that start collapsed (A→Z), jump-to-setting expands one category,
 * search expands matches then collapses again when cleared.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { consumePrefsJump, queuePrefsJump, PREFS_SECTION_MEMORY_PREFIX } from '../src/renderer/src/components/prefsSectionMemory'

const prefs = readFileSync('src/renderer/src/components/PreferencesDialog.tsx', 'utf8')
const a11y = readFileSync('src/renderer/src/components/AccessibilitySettings.tsx', 'utf8')
const updates = readFileSync('src/renderer/src/components/UpdateSettingsSection.tsx', 'utf8')
const labs = readFileSync('src/renderer/src/components/LabsSettingsSection.tsx', 'utf8')
const online = readFileSync('src/renderer/src/components/OnlineAssistantSettings.tsx', 'utf8')
const boolRow = readFileSync('src/renderer/src/components/PrefsBooleanRow.tsx', 'utf8')
const css = readFileSync('src/renderer/src/styles.css', 'utf8')

test('PrefsBooleanRow wraps Switch with prefs-bool-row class', () => {
  assert.match(boolRow, /prefs-bool-row/)
  assert.match(boolRow, /from ['"]\.\.\/ui['"]/)
  assert.match(boolRow, /Switch/)
})

test('Preferences CSS puts label left and switch right', () => {
  assert.match(css, /\.prefs-bool-row\.ui-field\s*\{[\s\S]*?justify-content:\s*space-between/)
  assert.match(css, /\.prefs-bool-row-text/)
  assert.match(css, /\.prefs-group-toggle/)
  assert.doesNotMatch(css.slice(css.lastIndexOf('/* Preferences: collapsible')), /#[0-9a-fA-F]{3,8}\b/)
})

test('PrefsBooleanRow DOM has visible label before the Switch', () => {
  assert.match(boolRow, /prefs-bool-row-text/)
  assert.match(boolRow, /hideLabel/)
  assert.match(boolRow, /data-testid=\{testId\}/)
})

test('Accessibility UI-scale options use PrefsBooleanRow (not Checkbox)', () => {
  assert.match(a11y, /PrefsBooleanRow/)
  assert.match(a11y, /testId=["']color-blind-pref["']/)
  assert.match(a11y, /testId=["']high-contrast-pref["']/)
  assert.match(a11y, /testId=["']plain-counter-pref["']/)
  assert.doesNotMatch(a11y, /Checkbox/)
})

test('Startup / workspace / background / updates / labs / online use PrefsBooleanRow', () => {
  assert.match(prefs, /PrefsBooleanRow[\s\S]*restore-fullscreen-pref/)
  assert.match(prefs, /PrefsBooleanRow[\s\S]*autoplace-pref/)
  assert.match(prefs, /May keep running while the app is hidden/)
  assert.match(updates, /PrefsBooleanRow/)
  assert.doesNotMatch(updates, /Switch className=["']field["']/)
  assert.match(labs, /PrefsBooleanRow/)
  assert.match(online, /label=["']Use online AI["']/)
  assert.match(prefs, /Online AI \(optional\)|assistant/)
})

test('Preferences categories are collapsible with aria-expanded; open starts collapsed except jump', () => {
  assert.match(prefs, /aria-expanded=\{expanded\}/)
  assert.match(prefs, /aria-controls=\{bodyId\}/)
  assert.match(prefs, /prefs-group-toggle/)
  assert.match(prefs, /startOpen/)
  assert.match(prefs, /useState\(startOpen\)/)
  assert.match(prefs, /consumePrefsJump/)
  assert.match(prefs, /expanded = searching \|\| open/)
  assert.doesNotMatch(prefs, /rememberedPrefsSection|rememberPrefsSection/)
  assert.doesNotMatch(prefs, /id === 'appearance' \|\| id === 'accessibility'/)
  assert.equal(PREFS_SECTION_MEMORY_PREFIX, 'mm.prefsSection.')
})

test('queuePrefsJump is consumed once for jump-to-setting', () => {
  // Clear any leftover from a prior test in this process.
  consumePrefsJump()
  queuePrefsJump('security', 'lock-open-projects-when-app-locks-pref')
  assert.deepEqual(consumePrefsJump(), { sectionId: 'security', pref: 'lock-open-projects-when-app-locks-pref' })
  assert.equal(consumePrefsJump(), null)
  queuePrefsJump('startup')
  assert.deepEqual(consumePrefsJump(), { sectionId: 'startup' })
  assert.equal(consumePrefsJump(), null)
})

test('jump expands only its category via startOpen={expandId === id}', () => {
  assert.match(prefs, /startOpen=\{expandId === 'security'\}/)
  assert.match(prefs, /jumpSectionId/)
  const startOpenCount = prefs.split('startOpen={expandId ===').length - 1
  assert.equal(startOpenCount, 14)
})
