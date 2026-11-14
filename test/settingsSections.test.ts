import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  audioEnumerationStatus,
  compareSettingsSectionLabels,
  matchSettingsControls,
  matchSettingsSections,
  orderedSettingsSections,
  resolveSettingsSectionId,
  settingsSectionLabel,
  SETTINGS_CONTROLS,
  SETTINGS_SECTIONS,
  visibleSettingsSections
} from '../src/shared/settingsSections'

const dialog = readFileSync(join(process.cwd(), 'src/renderer/src/components/PreferencesDialog.tsx'), 'utf8')

test('empty search shows every visible section in SettingsV1 board order', () => {
  const expected = visibleSettingsSections({ lightingAvailable: false }).map((s) => s.id)
  assert.deepEqual(matchSettingsSections('  '), expected)
  assert.deepEqual(expected, [
    'general',
    'appearance',
    'audio-midi',
    'video-gpu',
    'cameras',
    'storage',
    'maintenance',
    'shortcuts',
    'privacy-security',
    'profiles',
    'updates',
    'advanced'
  ])
  assert.ok(!expected.includes('lighting-dmx'))
  assert.ok(orderedSettingsSections().some((s) => s.id === 'lighting-dmx'))
})

test('Lighting & DMX appears only when Lighting is available', () => {
  const withLighting = matchSettingsSections('', { lightingAvailable: true })
  assert.ok(withLighting.includes('lighting-dmx'))
  assert.equal(withLighting.indexOf('video-gpu') < withLighting.indexOf('lighting-dmx'), true)
})

test('category labels sort with localeCompare case-insensitive', () => {
  assert.ok(compareSettingsSectionLabels('Accessibility', 'appearance') < 0)
  assert.equal(compareSettingsSectionLabels('Labs', 'labs'), 0)
  assert.equal(settingsSectionLabel(SETTINGS_SECTIONS[0]!), 'General')
})

test('search finds settings by title, keyword and several words (board order among matches)', () => {
  assert.deepEqual(matchSettingsSections('theme'), ['appearance'])
  assert.ok(matchSettingsSections('backup').includes('general'))
  assert.ok(matchSettingsSections('tooltip').includes('general'))
  assert.ok(matchSettingsSections('locked').includes('general'))
  assert.ok(matchSettingsSections('lock open projects').includes('privacy-security'))
  assert.deepEqual(matchSettingsSections('keep awake'), ['general'])
  assert.deepEqual(matchSettingsSections('zzzz'), [])
  assert.ok(matchSettingsSections('online').includes('advanced'))
  assert.ok(matchSettingsSections('midi').includes('audio-midi'))
  assert.ok(matchSettingsSections('camera').includes('cameras'))
  assert.ok(matchSettingsSections('maintenance').includes('maintenance'))
  assert.ok(matchSettingsSections('repair').includes('maintenance'))
})

test('legacy section ids resolve to SettingsV1 sections', () => {
  assert.equal(resolveSettingsSectionId('security'), 'privacy-security')
  assert.equal(resolveSettingsSectionId('startup'), 'general')
  assert.equal(resolveSettingsSectionId('labs'), 'advanced')
  assert.equal(resolveSettingsSectionId('appearance'), 'appearance')
})

test('every catalog control is stamped in the Settings window source', () => {
  const cameras = readFileSync(join(process.cwd(), 'src/renderer/src/components/SettingsCamerasPanel.tsx'), 'utf8')
  const storage = readFileSync(join(process.cwd(), 'src/renderer/src/components/StorageDialog.tsx'), 'utf8')
  const maintenance = readFileSync(join(process.cwd(), 'src/renderer/src/components/MaintenancePanel.tsx'), 'utf8')
  const wizard = readFileSync(join(process.cwd(), 'src/renderer/src/components/HardwareSetupWizard.tsx'), 'utf8')
  const audio = readFileSync(join(process.cwd(), 'src/renderer/src/components/music/AudioDeviceSetup.tsx'), 'utf8')
  const hay = `${dialog}\n${cameras}\n${storage}\n${maintenance}\n${wizard}\n${audio}`
  for (const c of SETTINGS_CONTROLS) {
    const stamped =
      hay.includes(`data-setting="${c.dataSetting}"`) ||
      hay.includes(`data-testid="${c.dataSetting}"`) ||
      hay.includes(`data-pref="${c.dataSetting}"`)
    assert.ok(stamped, `${c.id} missing data-setting/testid/pref "${c.dataSetting}"`)
  }
  assert.ok(SETTINGS_CONTROLS.length >= 30, 'catalog should list the remapped Preferences controls')
})

test('Settings window uses sidebar nav (not A→Z collapsible Group list)', () => {
  assert.match(dialog, /settings-nav/)
  assert.match(dialog, /settings-shell/)
  assert.match(dialog, /HardwareSetupWizard/)
  assert.doesNotMatch(dialog, /<Group id=/)
  for (const s of visibleSettingsSections({ lightingAvailable: false })) {
    assert.ok(dialog.includes(`data-settings-section="${s.id}"`) || dialog.includes(`'${s.id}'`), `section ${s.id}`)
  }
})

test('matchSettingsControls finds individual settings', () => {
  const hits = matchSettingsControls('autosave')
  assert.ok(hits.some((c) => c.id === 'autosave-seconds'))
  assert.deepEqual(matchSettingsControls('zzzz'), [])
})

test('audio enumeration status distinguishes searching, populated, empty and failed enumeration', () => {
  assert.equal(audioEnumerationStatus(true, null, 'Closed'), 'Looking for audio devices\u2026')
  assert.equal(audioEnumerationStatus(false, { inputs: 1, outputs: 2 }, 'Open: 48000 Hz, 256 frames'), 'Open: 48000 Hz, 256 frames')
  assert.equal(audioEnumerationStatus(false, { inputs: 0, outputs: 0 }, 'Closed'), 'No devices found')
  assert.equal(audioEnumerationStatus(false, null, 'Closed'), 'Closed')
})
