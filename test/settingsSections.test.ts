import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  compareSettingsSectionLabels,
  matchSettingsSections,
  orderedSettingsSections,
  settingsSectionLabel,
  SETTINGS_SECTIONS
} from '../src/shared/settingsSections'

const dialog = readFileSync(join(process.cwd(), 'src/renderer/src/components/PreferencesDialog.tsx'), 'utf8')

test('empty search shows every section in A→Z label order', () => {
  const expected = orderedSettingsSections().map((s) => s.id)
  assert.deepEqual(matchSettingsSections('  '), expected)
  assert.deepEqual(expected, [
    'accessibility',
    'appearance',
    'background',
    'browser',
    'help',
    'home',
    'labs',
    'assistant',
    'projects',
    'security',
    'startup',
    'updates',
    'finish',
    'workspace'
  ])
})

test('category labels sort with localeCompare case-insensitive', () => {
  const labels = orderedSettingsSections().map(settingsSectionLabel)
  const resorted = [...labels].sort(compareSettingsSectionLabels)
  assert.deepEqual(labels, resorted)
  assert.ok(compareSettingsSectionLabels('Accessibility', 'appearance') < 0)
  assert.equal(compareSettingsSectionLabels('Labs', 'labs'), 0)
})

test('search finds settings by title, keyword and several words (still A→Z among matches)', () => {
  assert.deepEqual(matchSettingsSections('theme'), ['appearance'])
  assert.ok(matchSettingsSections('backup').includes('projects'))
  assert.ok(matchSettingsSections('tooltip').includes('help'))
  assert.ok(matchSettingsSections('locked').includes('browser'))
  assert.ok(matchSettingsSections('lock open projects').includes('security'))
  assert.deepEqual(matchSettingsSections('keep awake'), ['background'])
  assert.deepEqual(matchSettingsSections('zzzz'), [])
  assert.deepEqual(matchSettingsSections('online'), ['assistant'])
})

test('every section is drawn by the Preferences window exactly once in A→Z order', () => {
  for (const s of SETTINGS_SECTIONS) {
    const n = dialog.split(`<Group id="${s.id}"`).length - 1
    assert.equal(n, 1, `${s.id} appears ${n} times`)
  }
  assert.equal(dialog.split('<Group id=').length - 1, SETTINGS_SECTIONS.length)
  const ids = [...dialog.matchAll(/<Group id="([^"]+)"/g)].map((m) => m[1])
  assert.deepEqual(ids, orderedSettingsSections().map((s) => s.id))
})
