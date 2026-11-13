import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { EN_CATALOGUE } from '../src/shared/i18nCatalogue'
import { PSEUDO_LOCALE, translate } from '../src/shared/i18n'
import { commandById, commandState, type CommandContext } from '../src/shared/commands'
import { MENU_MODEL } from '../src/shared/menuModel'
import { readMusic } from '../src/shared/music/model'
import { cleanReason, fromDeviceState, lostDeviceStatus, statusLabel, canPlay, STARTING } from '../src/shared/music/engineStatus'
import { availableTemplates, MUSIC_TEMPLATES, normalizeStarterOptions, starterMusicSection } from '../src/shared/music/starter'
import { normalizeProject } from '../src/shared/montage/migrate'
import { hasMusicData, hasVideoData, withDerivedKinds } from '../src/shared/projectKind'
import { hubTiles, resolveLaunch, startupWorkspaces } from '../src/shared/startup'
import { devMusicStudioFlag } from '../src/shared/testHooks'
import { emptyProject } from '../src/renderer/src/store/project'
import { DEFAULT_RENDER_SETTINGS, type Project } from '../src/shared/types'

test('the starter section validates against the model and is deterministic', () => {
  const a = starterMusicSection()
  const b = starterMusicSection()
  assert.deepEqual(a, b)
  assert.equal(readMusic(a).status, 'ok')
  assert.deepEqual(a.tempoMap, [{ tick: 0, bpm: 120 }])
  assert.deepEqual(a.timeSigMap, [{ bar: 1, num: 4, den: 4 }])
  assert.equal(a.sampleRate, 48000)
  assert.equal(a.keySig, null)
  assert.equal(a.loop, undefined, 'loop-less')
  assert.equal(a.lengthBars, 8)
  assert.deepEqual(a.master, { gainDb: 0 })
  assert.deepEqual(a.tracks.map((t) => [t.id, t.name, t.type, t.clips?.length]), [['trk-1', 'Audio 1', 'audio', 0], ['trk-2', 'Audio 2', 'audio', 0], ['trk-3', 'Audio 3', 'audio', 0], ['trk-4', 'Audio 4', 'audio', 0]])
})

test('options are clamped to what the model accepts; templates are data-driven and planned ones are not offered', () => {
  const s = starterMusicSection({ bpm: 90, num: 3, den: 8, sampleRate: 96000, template: 'empty' })
  assert.equal(readMusic(s).status, 'ok')
  assert.equal(s.tracks.length, 0)
  assert.equal(s.sampleRate, 96000)
  const junk = normalizeStarterOptions({ bpm: Number.NaN, num: 0, den: 3, sampleRate: 12345, template: 'genre-electronic' })
  assert.deepEqual(junk, { template: 'songwriter', bpm: 120, num: 4, den: 4, sampleRate: 48000 })
  assert.equal(normalizeStarterOptions({ bpm: 9999 }).bpm, 300)
  assert.deepEqual(availableTemplates().map((t) => t.label), ['Songwriter (4 tracks)', 'Vocal recording (3 tracks)', 'Empty'])
  assert.ok(MUSIC_TEMPLATES.some((t) => t.status === 'planned'))
  assert.equal(availableTemplates().some((t) => t.status === 'planned'), false)
})

test('starter template names and hints come from the i18n catalogue (PQ-3)', () => {
  for (const tpl of MUSIC_TEMPLATES) {
    assert.ok(Object.hasOwn(EN_CATALOGUE, tpl.labelKey), `${tpl.labelKey} in catalogue`)
    assert.ok(Object.hasOwn(EN_CATALOGUE, tpl.hintKey), `${tpl.hintKey} in catalogue`)
    assert.equal(tpl.label, EN_CATALOGUE[tpl.labelKey])
    assert.equal(tpl.hint, EN_CATALOGUE[tpl.hintKey])
  }
  // another locale renders through the catalogue too (pseudo-locale changes every name)
  const pseudo = availableTemplates(PSEUDO_LOCALE)
  const en = availableTemplates()
  assert.equal(pseudo.length, en.length)
  for (let i = 0; i < en.length; i++) {
    assert.equal(pseudo[i]!.label, translate(en[i]!.labelKey, {}, PSEUDO_LOCALE))
    assert.notEqual(pseudo[i]!.label, en[i]!.label)
  }
  // starter.ts holds no English names of its own any more
  const src = readFileSync('src/shared/music/starter.ts', 'utf8')
  assert.doesNotMatch(src, /Songwriter \(4 tracks\)|Band recording|add them as you go/)
})

test('a new music project is the ordinary container: no media, saves and reopens with its music section', () => {
  const p: Project = { ...emptyProject(DEFAULT_RENDER_SETTINGS), music: starterMusicSection({ bpm: 100 }) }
  assert.equal(hasVideoData(p), false, 'needs no video content')
  assert.equal(hasMusicData(p), true)
  const saved = withDerivedKinds(p)
  assert.deepEqual(saved.kinds, ['music'])
  const reopened = normalizeProject(JSON.parse(JSON.stringify(saved)))
  assert.deepEqual(reopened.music, p.music)
  assert.equal(readMusic(reopened.music).status, 'ok')
  assert.deepEqual(normalizeProject(JSON.parse(JSON.stringify(reopened))), reopened, 'second round trip is stable')
})

test('video-only New is unchanged: the empty project has no music or kinds', () => {
  const p = emptyProject(DEFAULT_RENDER_SETTINGS)
  assert.equal('music' in p, false)
  assert.equal('kinds' in withDerivedKinds(p), false)
  assert.deepEqual(Object.keys(p).sort(), ['arrangement', 'audio', 'media', 'panels', 'render', 'seed', 'version'])
})

test('New Music Project: command, menu entry and tile exist only with the flag', () => {
  const def = commandById('file.newMusic')
  assert.ok(def)
  const base: CommandContext = { locked: false, projectLocked: false, projectProtected: false, projectEncrypted: false, windowsOpen: false, workspace: 'home', studio: 'video', clipSelected: false, musicStudio: false, capabilities: { assistant: true, aiModels: true } }
  assert.equal(commandState(def, base).visible, false)
  assert.equal(commandState(def, { ...base, musicStudio: true }).visible, true)
  assert.equal(commandState(commandById('music.deviceSetup')!, base).visible, false)
  const file = MENU_MODEL.find((m) => m.id === 'file')!
  assert.ok(file.items.some((n) => 'submenu' in n && n.submenu === 'New' && n.items.some((i) => 'command' in i && i.command === 'file.newMusic')))
  assert.equal(hubTiles({ musicStudio: false }).some((t) => t.id === 'new-music'), false)
  const tile = hubTiles({ musicStudio: true }).find((t) => t.id === 'new-music')!
  assert.equal(tile.startIn, 'music')
  assert.ok(commandById(tile.command), 'the tile runs a real command')
})

test('the preferred workspace can be Music Studio only with the flag', () => {
  assert.deepEqual(startupWorkspaces({ musicStudio: false }).includes('music'), false)
  assert.ok(startupWorkspaces({ musicStudio: true }).includes('music'))
  const pref = { mode: 'workspace', workspace: 'music' } as const
  assert.equal(resolveLaunch(pref, true, { musicStudio: true }).view, 'music')
  assert.equal(resolveLaunch(pref, true, { musicStudio: false }).view, 'montage')
  assert.equal(resolveLaunch(pref, true).view, 'montage', 'flag defaults to off')
})

test('the dev flag override works only with the test hooks on an unpackaged app', () => {
  const env = { MM_TEST_HOOKS: '1', MONTAGE_USER_DATA: 'C:/tmp/x', MM_FLAG_MUSIC_STUDIO: '1' }
  assert.equal(devMusicStudioFlag(env, false), true)
  assert.equal(devMusicStudioFlag(env, true), false, 'packaged')
  assert.equal(devMusicStudioFlag({ ...env, MONTAGE_USER_DATA: undefined }, false), false, 'no isolated data')
  assert.equal(devMusicStudioFlag({ ...env, MM_FLAG_MUSIC_STUDIO: undefined }, false), false)
  assert.equal(devMusicStudioFlag({ MM_FLAG_MUSIC_STUDIO: '1' }, false), false, 'needs the hooks')
})

test('engine status: starting, ready, unavailable with a reason; playback only when ready', () => {
  assert.equal(statusLabel(STARTING), 'Audio: starting…')
  const ready = fromDeviceState({ state: 'open', sampleRate: 48000 })
  assert.equal(statusLabel(ready), 'Audio: ready, 48 kHz')
  assert.equal(canPlay(ready), true)
  const closed = fromDeviceState({ state: 'closed', sampleRate: 0 })
  assert.equal(closed.kind, 'unavailable')
  assert.match(statusLabel(closed), /Open device setup/)
  assert.match(statusLabel(fromDeviceState({ state: 'disconnected', sampleRate: 0, reason: 'device removed' })), /device removed/)
  assert.equal(canPlay(closed) || canPlay(STARTING), false)
  assert.equal(cleanReason('  \u0000\n '), 'The audio engine is not available.')
  assert.ok(cleanReason('x'.repeat(500)).length <= 160)
})

test('Music Video lost-device status: disconnected or closed-after-open shows the standard text; open clears it', () => {
  const lost = lostDeviceStatus({ state: 'disconnected', sampleRate: 48000, reason: 'device removed (simulated)' }, true)
  assert.equal(lost && statusLabel(lost), 'Audio: unavailable. device removed (simulated)')
  assert.equal(lostDeviceStatus({ state: 'disconnected', sampleRate: 0 }, false) && statusLabel(lostDeviceStatus({ state: 'disconnected', sampleRate: 0 }, false)!), 'Audio: unavailable. The audio device was disconnected.')
  assert.ok(lostDeviceStatus({ state: 'closed', sampleRate: 0 }, true))
  assert.equal(lostDeviceStatus({ state: 'closed', sampleRate: 0 }, false), null)
  assert.equal(lostDeviceStatus({ state: 'open', sampleRate: 48000 }, true), null)
})
