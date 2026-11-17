/**
 * UX-music-add-audio-visible (F6/F7): Music empty-state / menu wiring for Add audio and Edit clip commands.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { MENU_MODEL, menuCommandIds } from '../src/shared/menuModel'
import { APP_COMMAND_IDS } from '../src/renderer/src/store/menuItems'

const menu = (id: string): string[] => menuCommandIds(MENU_MODEL.filter((m) => m.id === id))

test('F6: Media menu lists music.addAudio', () => {
  assert.ok(menu('media').includes('music.addAudio'))
})

test('F7: Edit Music clip + Arrangement list the existing music.* commands', () => {
  const edit = MENU_MODEL.find((m) => m.id === 'edit')!
  const subs = edit.items.flatMap((n) => ('submenu' in n ? [[n.submenu, menuCommandIds([{ id: 'x', label: 'x', items: n.items }])]] as const : []))
  const musicClip = subs.find(([name]) => name === 'Music clip')
  const arrangement = subs.find(([name]) => name === 'Arrangement')
  assert.ok(musicClip, 'Music clip submenu')
  assert.deepEqual(musicClip![1], [
    'music.splitClip',
    'music.deleteClips',
    'music.duplicateClip',
    'music.clipGain',
    'music.clipFades',
    'music.clipStretch',
    'music.clipTune',
    'music.clipOfflineAdd',
    'music.clipOfflineApply',
    'music.clipEnvelopeClear'
  ])
  assert.ok(arrangement, 'Arrangement submenu')
  assert.deepEqual(arrangement![1], ['music.panLaw'])
})

test('F6/F7: App registers menu-bound music clip commands so resolveMenu does not omit them', () => {
  for (const id of [
    'music.addAudio',
    'music.splitClip',
    'music.deleteClips',
    'music.duplicateClip',
    'music.clipGain',
    'music.clipFades',
    'music.clipStretch',
    'music.clipTune',
    'music.clipOfflineAdd',
    'music.clipOfflineApply',
    'music.clipEnvelopeClear',
    'music.panLaw'
  ]) {
    assert.ok(APP_COMMAND_IDS.includes(id), id)
  }
})

test('F6: empty song hint is a ? popover and Add audio runs music.addAudio', () => {
  const src = readFileSync(new URL('../src/renderer/src/components/music/MusicWorkspace.tsx', import.meta.url), 'utf8')
  assert.match(src, /data-testid="music-empty-add-audio"/)
  assert.match(src, /runCommand\('music\.addAudio'\)/)
  assert.match(src, /data-testid="music-empty-help"/)
  assert.match(src, /trigger="\?"/)
  assert.ok(!/use “Add audio…” \(or drop/.test(src), 'long empty-song paragraph removed')
})

test('F6: arrangement no longer embeds Add audio in the track list (owner: right-click Add track)', () => {
  const src = readFileSync(new URL('../src/renderer/src/components/music/Arrangement.tsx', import.meta.url), 'utf8')
  assert.equal(/data-testid="arr-lane-add-audio"/.test(src), false)
  assert.equal(/data-testid="arr-track-add-audio"/.test(src), false)
  assert.equal(/data-testid="arr-track-menu"/.test(src), false)
  assert.equal(/runCommand\('music\.addAudio'\)/.test(src), false)
  // Empty song CTA and Media menu still expose music.addAudio (other tests); toolbar keeps green Add track.
  assert.match(src, /AddTrackButton/)
  assert.match(src, /openAddTrackContext/)
  const btn = readFileSync(new URL('../src/renderer/src/components/music/AddTrackButton.tsx', import.meta.url), 'utf8')
  assert.match(btn, /data-testid="arr-add-track"/)
})

test('F7: music.deleteClips is wired through App and musicEdits.runDeleteSelectedClips', () => {
  const app = readFileSync(new URL('../src/renderer/src/App.tsx', import.meta.url), 'utf8')
  const edits = readFileSync(new URL('../src/renderer/src/store/musicEdits.ts', import.meta.url), 'utf8')
  assert.match(app, /'music\.deleteClips':\s*\{\s*run:\s*\(\)\s*=>\s*noticeIfRefused\(runDeleteSelectedClips\(\)\)/)
  assert.match(edits, /export function runDeleteSelectedClips/)
  assert.match(edits, /Select clips to delete first/)
})
