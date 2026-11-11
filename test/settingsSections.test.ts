import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { matchSettingsSections, SETTINGS_SECTIONS } from '../src/shared/settingsSections'

const dialog = readFileSync(join(process.cwd(), 'src/renderer/src/components/PreferencesDialog.tsx'), 'utf8')

test('empty search shows every section in order', () => {
  assert.deepEqual(matchSettingsSections('  '), SETTINGS_SECTIONS.map((s) => s.id))
})

test('search finds settings by title, keyword and several words', () => {
  assert.deepEqual(matchSettingsSections('theme'), ['appearance'])
  assert.ok(matchSettingsSections('backup').includes('projects'))
  assert.ok(matchSettingsSections('tooltip').includes('help'))
  assert.ok(matchSettingsSections('locked').includes('browser'))
  assert.ok(matchSettingsSections('lock open projects').includes('security'))
  assert.deepEqual(matchSettingsSections('keep awake'), ['background'])
  assert.deepEqual(matchSettingsSections('zzzz'), [])
})

test('every section is drawn by the Preferences window exactly once', () => {
  for (const s of SETTINGS_SECTIONS) {
    const n = dialog.split(`<Group id="${s.id}"`).length - 1
    assert.equal(n, 1, `${s.id} appears ${n} times`)
  }
  assert.equal(dialog.split('<Group id=').length - 1, SETTINGS_SECTIONS.length)
})
