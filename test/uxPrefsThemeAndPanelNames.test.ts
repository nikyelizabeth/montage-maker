/**
 * UX-prefs-theme-and-panel-names (F21 + F23): one Theme control (tiles), a11y Checkbox rows,
 * short Preferences search placeholder; timeline row labels from timelinePanelLabel.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { timelinePanelLabel } from '../src/shared/montage/panelName'

const prefs = readFileSync('src/renderer/src/components/PreferencesDialog.tsx', 'utf8')
const appearance = readFileSync('src/renderer/src/components/AppearanceSettings.tsx', 'utf8')
const a11y = readFileSync('src/renderer/src/components/AccessibilitySettings.tsx', 'utf8')
const timeline = readFileSync('src/renderer/src/components/TimelineView.tsx', 'utf8')

test('F21 Preferences search placeholder is short', () => {
  assert.match(prefs, /placeholder=["']Search settings["']/)
  assert.doesNotMatch(prefs, /Search settings \(theme/)
})

test('F21 Appearance keeps theme tiles and drops the Theme dropdown', () => {
  assert.match(appearance, /data-testid=["']theme-previews["']/)
  assert.match(appearance, /id=["']theme-preview-label["']>Theme</)
  assert.doesNotMatch(appearance, /data-testid=["']theme-pref["']/)
  assert.doesNotMatch(appearance, /<select[\s\S]*THEME_MODES/)
})

test('F21 Accessibility uses PrefsBooleanRow (label left / switch right) for a11y flags', () => {
  // Superseded Checkbox layout by UX-preferences-cleanup-collapsible-switch-alignment.
  assert.match(a11y, /PrefsBooleanRow/)
  assert.match(a11y, /testId=["']color-blind-pref["']/)
  assert.match(a11y, /testId=["']high-contrast-pref["']/)
  assert.match(a11y, /testId=["']plain-counter-pref["']/)
  assert.doesNotMatch(a11y, /Checkbox/)
})

test('F23 TimelineView uses timelinePanelLabel for every studio', () => {
  assert.match(timeline, /timelinePanelLabel\(/)
  assert.doesNotMatch(timeline, /combinedPanelName/)
})

test('F23 timelinePanelLabel role names match Music Video wording', () => {
  assert.equal(timelinePanelLabel(0), 'Main')
  assert.equal(timelinePanelLabel(1), 'B-roll')
  assert.equal(timelinePanelLabel(2), 'B-roll 2')
})
