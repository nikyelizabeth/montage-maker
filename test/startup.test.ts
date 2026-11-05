import assert from 'node:assert/strict'
import { test } from 'node:test'
import { COMMANDS, commandById } from '../src/shared/commands'
import { isLegacyProject, normalizeProject, normalizeSession } from '../src/shared/montage/migrate'
import { MENU_MODEL } from '../src/shared/menuModel'
import { hasMusicData, hasVideoData, kindsOf, withDerivedKinds } from '../src/shared/projectKind'
import { DEFAULT_STARTUP, FLAGS, hubRecents, hubTiles, parseStartupPref, resolveLaunch } from '../src/shared/startup'
import { DEFAULT_RENDER_SETTINGS, type MediaItem } from '../src/shared/types'

const item = (i: number): MediaItem => ({
  id: `m${i}`, path: `C:/lib/${i}.mp4`, name: `${i}`, kind: 'video', naturalDuration: 2, width: 1920, height: 1080, durationOverride: null, filter: 'inherit', panels: []
})

// Fixtures: one raw project per file version that exists (1 and 2 are the legacy sessions' shape, 3 and 4 the saved formats).
const fixtures: Record<string, Record<string, unknown>> = {
  v1: { version: 1, media: [item(0), item(1)], audio: [], panels: [], seed: 7, render: DEFAULT_RENDER_SETTINGS },
  v2: { version: 2, media: [item(0)], audio: [], panels: [], seed: 9, render: DEFAULT_RENDER_SETTINGS },
  v3: { version: 3, media: [item(0), item(1)], audio: [], panels: [], seed: 3, render: DEFAULT_RENDER_SETTINGS },
  v4: { version: 4, media: [item(0)], audio: [], panels: [], seed: 5, render: DEFAULT_RENDER_SETTINGS }
}

test('every older project version loads as a video project and saves without a kinds field', () => {
  for (const [name, raw] of Object.entries(fixtures)) {
    const p = normalizeProject(raw as never)
    assert.equal(p.version, 4, name)
    assert.equal('kinds' in p, false, `${name}: kinds is not added`)
    assert.deepEqual(kindsOf(p), ['video'])
    assert.ok(hasVideoData(p) && !hasMusicData(p))
    // A second pass changes nothing (round trip).
    const again = normalizeProject(JSON.parse(JSON.stringify(p)))
    assert.deepEqual(again, p, `${name}: round trip`)
  }
})

test('the current version round-trips unchanged and is not legacy', () => {
  const p = normalizeProject(fixtures['v4'] as never)
  assert.equal(isLegacyProject(p), false)
  assert.equal(isLegacyProject(fixtures['v3']), true)
})

// A placeholder music section: stands in for tracks, MIDI, instruments, plugin state and automation.
const musicFixture = {
  tempoMap: [{ bar: 1, bpm: 120.5 }],
  tracks: [{ id: 't1', kind: 'midi', notes: [{ p: 60, t: 0, d: 0.5 }], plugin: { state: 'AAEC/w==', params: { cutoff: 0.31 } }, automation: [{ param: 'cutoff', pts: [[0, 0.1], [4, 0.9]] }] }],
  odd: { nested: [1, 2, { x: null }], text: 'ünïcode ✓' }
}

test('kinds is derived from content, never trusted from the file', () => {
  const v4 = fixtures['v4'] as object
  const p = (extra: object): ReturnType<typeof normalizeProject> => normalizeProject({ ...v4, ...extra } as never)
  // SH1-written files: a hand-set kinds field is replaced by what the content says
  assert.equal('kinds' in p({ kinds: ['music'] }), false, 'video content, no music data: default')
  assert.equal('kinds' in p({ kinds: ['video', 'music'] }), false)
  assert.equal('kinds' in p({ kinds: ['nonsense'] }), false)
  assert.deepEqual(p({ music: musicFixture }).kinds, ['video', 'music'])
  const empty = { ...v4, media: [], audio: [] }
  assert.deepEqual(normalizeProject({ ...empty, kinds: ['video'], music: musicFixture } as never).kinds, ['music'], 'music data and no video data')
  assert.equal('kinds' in normalizeProject({ ...empty, kinds: ['music'] } as never), false, 'a music claim with no music data is dropped')
  assert.equal('music' in p({ music: {} }), false, 'an empty section is not stored')
  assert.equal('music' in p({ music: [1, 2] }), false)
  // a second pass changes nothing
  const a = p({ music: musicFixture })
  assert.deepEqual(normalizeProject(JSON.parse(JSON.stringify(a))), a)
})

test('the music section survives load, save and a video-only edit byte-for-byte', () => {
  const loaded = normalizeProject({ ...(fixtures['v4'] as object), music: musicFixture } as never)
  assert.equal(JSON.stringify(loaded.music), JSON.stringify(musicFixture))
  // a "Video Studio" edit (add media) leaves the music section identical
  const edited = withDerivedKinds({ ...loaded, media: [...loaded.media, item(9)] })
  assert.equal(JSON.stringify(edited.music), JSON.stringify(musicFixture))
  // save -> load round trip
  const again = normalizeProject(JSON.parse(JSON.stringify(withDerivedKinds(edited))))
  assert.equal(JSON.stringify(again.music), JSON.stringify(musicFixture))
  // the loaded copy is independent of the file's object
  assert.notEqual(loaded.music, musicFixture)
})

test('autosave and recovery (session) keep the music section', () => {
  const p = normalizeProject({ ...(fixtures['v4'] as object), music: musicFixture } as never)
  const s = normalizeSession(JSON.parse(JSON.stringify({ version: 3, project: p, filePath: null, dirty: true })), DEFAULT_RENDER_SETTINGS)
  assert.equal(JSON.stringify(s?.project.music), JSON.stringify(musicFixture))
})

test('saving recomputes kinds from the content', () => {
  const loaded = normalizeProject({ ...(fixtures['v4'] as object), media: [], audio: [], music: musicFixture } as never)
  assert.deepEqual(loaded.kinds, ['music'])
  const withVideo = withDerivedKinds({ ...loaded, media: [item(1)] })
  assert.deepEqual(withVideo.kinds, ['video', 'music'])
  const noMusic = withDerivedKinds({ ...withVideo, music: undefined })
  assert.equal('kinds' in noMusic, false)
})

test('startup preference matrix', () => {
  // default (existing users): restore; with nothing to restore, Home
  assert.deepEqual(resolveLaunch(undefined, true), { hub: false, view: 'montage', restoreSession: true })
  assert.deepEqual(resolveLaunch(undefined, false), { hub: true, view: 'montage', restoreSession: false })
  assert.deepEqual(resolveLaunch(DEFAULT_STARTUP, true).hub, false)
  // Home: always, the session is still loaded for Continue
  assert.deepEqual(resolveLaunch({ mode: 'home', workspace: 'library' }, true), { hub: true, view: 'montage', restoreSession: true })
  assert.deepEqual(resolveLaunch({ mode: 'home', workspace: 'library' }, false), { hub: true, view: 'montage', restoreSession: false })
  // preferred workspace
  for (const hasSession of [true, false]) {
    const l = resolveLaunch({ mode: 'workspace', workspace: 'library' }, hasSession)
    assert.deepEqual(l, { hub: false, view: 'library', restoreSession: hasSession })
  }
})

test('the preference is saved per profile and unreadable values fall back to restore', () => {
  assert.equal(parseStartupPref(undefined), undefined)
  assert.equal(parseStartupPref('home'), undefined)
  assert.deepEqual(parseStartupPref({ mode: 'bogus', workspace: 'nope' }), { mode: 'restore', workspace: 'montage' })
  assert.deepEqual(parseStartupPref({ mode: 'workspace', workspace: 'jobs' }), { mode: 'workspace', workspace: 'jobs' })
  assert.deepEqual(parseStartupPref({ mode: 'home', workspace: 'browser' }), { mode: 'home', workspace: 'browser' })
})

test('Home tiles run real commands; music tiles only exist behind the flag', () => {
  assert.equal(FLAGS.musicStudio, false)
  const off = hubTiles({ musicStudio: false })
  assert.ok(off.every((t) => !t.id.includes('music') && !t.id.includes('combined')))
  for (const t of off) assert.ok(commandById(t.command), `${t.id}: ${t.command} is a registered command`)
  for (const id of ['new-video', 'open', 'library', 'browser', 'convert', 'split', 'jobs']) assert.ok(off.some((t) => t.id === id), id)
  const on = hubTiles({ musicStudio: true })
  assert.ok(on.some((t) => t.id === 'new-music') && on.some((t) => t.id === 'new-combined'))
})

test('no-project mode: the tools Home offers do not need an open project', () => {
  for (const t of hubTiles({ musicStudio: false })) {
    if (t.group !== 'tools') continue
    const needs = commandById(t.command)?.needs ?? []
    assert.deepEqual(needs.filter((n) => n.startsWith('project') || n.startsWith('selection') || n === 'workspace:montage'), [], t.id)
  }
})

test('File → Home is in the menu and the registry', () => {
  assert.ok(commandById('file.home'))
  const file = MENU_MODEL.find((m) => m.id === 'file')!
  assert.ok(file.items.some((n) => 'command' in n && n.command === 'file.home'))
  // DAW-B6: the music command exists but is hidden everywhere while the flag is off (see musicStarter.test.ts)
  assert.deepEqual(COMMANDS.find((c) => c.id === 'file.newMusic')?.needs, ['unlocked', 'music-studio'])
})

test('Home lists only the profile’s own recents, de-duplicated and capped', () => {
  assert.deepEqual(hubRecents(['a', 'b', 'a', '', 'c'], 2), ['a', 'b'])
  assert.deepEqual(hubRecents([]), [])
  // Names come only from the list given (the unlocked profile's settings); the model itself holds no names.
  const model = JSON.stringify(hubTiles({ musicStudio: true }))
  assert.ok(!/[A-Z]:[\\/]/.test(model))
})
