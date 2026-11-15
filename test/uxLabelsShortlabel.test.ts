/**
 * UX-labels-shortlabel (F10 + F14 + F16 + F19 + F20): shortLabel contract, Music Editor tab,
 * no Music bar Search, Quick studio tabs at 700 px, timeline hint behind "?".
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { COMMANDS, commandById, commandCompactLabel } from '../src/shared/commands'
import { studioBarLayout } from '../src/shared/headerLayout'

test('CommandDef shortLabel: compact surfaces use shortLabel ?? label', () => {
  assert.equal(commandCompactLabel('security.lockNow'), 'Lock')
  assert.equal(commandCompactLabel('timeline.delete'), 'Lift')
  assert.equal(commandCompactLabel('timeline.rippleDelete'), 'Extract')
  assert.equal(commandById('timeline.delete')!.label, 'Lift')
  assert.equal(commandById('timeline.rippleDelete')!.label, 'Extract')
  assert.equal(commandCompactLabel('file.export'), 'Export video')
  assert.equal(commandCompactLabel('studio.video'), 'Video')
  assert.equal(commandCompactLabel('workspace.jobs'), 'Jobs')
  assert.equal(commandById('workspace.split')?.label, 'Split / Trim')
  assert.equal(commandById('player.open')?.label, 'Media Player')
  assert.ok(COMMANDS.every((c) => !c.shortLabel || c.shortLabel !== c.label), 'shortLabel only when it differs from label')
})

test('F10: Music page tab Edit is renamed Editor', () => {
  const src = readFileSync('src/renderer/src/components/HeaderStudioBars.tsx', 'utf8')
  assert.match(src, /id: 'edit',\s*label: 'Editor'/)
  assert.doesNotMatch(src, /id: 'edit',\s*label: 'Edit'/)
})

test('F16: Music studio bar has no second Search; layout never allocates it', () => {
  const src = readFileSync('src/renderer/src/components/HeaderStudioBars.tsx', 'utf8')
  assert.doesNotMatch(src, /data-testid="studio-search"/)
  for (const width of [1024, 1366, 1920]) {
    assert.equal(studioBarLayout({ width, studio: 'music', assistant: true, nameWidth: 120 }).search, false)
  }
})

test('F19: Quick montage studio tabs use the same 700 px threshold as Advanced', () => {
  const header = readFileSync('src/renderer/src/components/Header.tsx', 'utf8')
  assert.match(header, /HeaderStudioTabs show=\{width >= 700\}/)
  assert.doesNotMatch(header, /montage \? 1440/)
})

test('F20: timeline selection hint sits behind a ? popover', () => {
  const src = readFileSync('src/renderer/src/components/TimelineView.tsx', 'utf8')
  assert.match(src, /tl-selection-help/)
  assert.match(src, /Popover label="Timeline selection help" trigger="\?"/)
  assert.doesNotMatch(src, /Click, Ctrl\+click, Shift\+click or drag to select<\/span>/)
})

test('F14: Preferences / setup say Video Studio, not Montage workspace', () => {
  const prefs = readFileSync('src/renderer/src/components/PreferencesDialog.tsx', 'utf8')
  const setup = readFileSync('src/renderer/src/components/SetupWizardParts.tsx', 'utf8')
  assert.match(prefs, /Open Video Studio in/)
  assert.match(setup, /Open Video Studio in/)
  assert.doesNotMatch(prefs, /Montage workspace/)
  assert.doesNotMatch(setup, /Montage workspace/)
})
