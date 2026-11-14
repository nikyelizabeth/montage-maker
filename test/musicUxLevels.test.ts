import assert from 'node:assert/strict'
import { test } from 'node:test'
import { newInsert } from '../src/shared/audioInserts'
import { COMMANDS } from '../src/shared/commands'
import {
  MUSIC_FX_SEARCHABLE_COMMAND_IDS,
  MUSIC_UX_LEVEL_DEFAULT,
  chainHasProModifiedInserts,
  insertUsesProSettings,
  isMusicUxLevel,
  parseMusicUxLevel,
  showModifiedIndicator,
  showProChrome
} from '../src/renderer/src/components/music/musicUxLevels'

test('Music UX level defaults to Standard and parses only the three levels', () => {
  assert.equal(MUSIC_UX_LEVEL_DEFAULT, 'standard')
  assert.equal(isMusicUxLevel('quick'), true)
  assert.equal(isMusicUxLevel('pro'), true)
  assert.equal(isMusicUxLevel('advanced'), false)
  assert.equal(parseMusicUxLevel('pro'), 'pro')
  assert.equal(parseMusicUxLevel('nope'), 'standard')
  assert.equal(parseMusicUxLevel(null, 'quick'), 'quick')
})

test('insertUsesProSettings is false for factory defaults and true after a tweak', () => {
  const fresh = newInsert('a1', 'compressor')
  assert.equal(insertUsesProSettings(fresh), false)
  const tweaked = { ...fresh, mix: Math.max(0, fresh.mix - 0.1) }
  assert.equal(insertUsesProSettings(tweaked), true)
  const paramTweak = { ...fresh, params: fresh.params.map((v, i) => (i === 0 ? v + 1 : v)) }
  assert.equal(insertUsesProSettings(paramTweak), true)
  assert.equal(chainHasProModifiedInserts([fresh]), false)
  assert.equal(chainHasProModifiedInserts([fresh, tweaked]), true)
})

test('modified indicator shows in Quick/Standard, not Pro; Pro chrome stays reachable', () => {
  assert.equal(showModifiedIndicator('quick', true), true)
  assert.equal(showModifiedIndicator('standard', true), true)
  assert.equal(showModifiedIndicator('pro', true), false)
  assert.equal(showModifiedIndicator('quick', false), false)
  assert.equal(showProChrome('quick'), true)
  assert.equal(showProChrome('pro'), true)
})

test('built-in effect commands stay registered and searchable by label', () => {
  const byId = new Map(COMMANDS.map((c) => [c.id, c]))
  for (const id of MUSIC_FX_SEARCHABLE_COMMAND_IDS) {
    const c = byId.get(id)
    assert.ok(c, `missing command ${id}`)
    assert.ok(c!.label.trim().length > 0, `${id} needs a searchable label`)
    assert.ok(c!.description.trim().length > 0, `${id} needs a searchable description`)
  }
})
