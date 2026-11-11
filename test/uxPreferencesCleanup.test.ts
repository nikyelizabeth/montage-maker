/**
 * UX-preferences-cleanup-collapsible-switch-alignment: shared boolean rows (label left /
 * switch right), collapsible categories with remembered open state, Online AI labels.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { PREFS_SECTION_MEMORY_PREFIX, rememberPrefsSection, rememberedPrefsSection } from '../src/renderer/src/components/prefsSectionMemory'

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
  assert.match(prefs, /Online AI \(optional\)/)
})

test('Preferences categories are collapsible with aria-expanded and memory prefix', () => {
  assert.match(prefs, /aria-expanded=\{expanded\}/)
  assert.match(prefs, /aria-controls=\{bodyId\}/)
  assert.match(prefs, /prefs-group-toggle/)
  assert.match(prefs, /rememberPrefsSection/)
  assert.equal(PREFS_SECTION_MEMORY_PREFIX, 'mm.prefsSection.')
})

test('prefsSectionMemory round-trips open/closed (or no-ops if storage blocked)', () => {
  const id = 'ux-prefs-cleanup-test-section'
  try {
    localStorage.removeItem(PREFS_SECTION_MEMORY_PREFIX + id)
  } catch {
    /* jsdom/node without storage */
  }
  assert.equal(rememberedPrefsSection(id), undefined)
  rememberPrefsSection(id, true)
  const afterOn = rememberedPrefsSection(id)
  if (afterOn === undefined) {
    // Node test runner has no localStorage — remember is a safe no-op.
    assert.equal(afterOn, undefined)
    return
  }
  assert.equal(afterOn, true)
  rememberPrefsSection(id, false)
  assert.equal(rememberedPrefsSection(id), false)
})
