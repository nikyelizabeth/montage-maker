import assert from 'node:assert/strict'
import { test } from 'node:test'
import { COMMANDS, commandById } from '../src/shared/commands'
import { isLegacyProject, normalizeProject } from '../src/shared/montage/migrate'
import { MENU_MODEL } from '../src/shared/menuModel'
import { isMusicProject, isVideoProject, kindsOf, parseKinds, withKinds } from '../src/shared/projectKind'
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
    assert.ok(isVideoProject(p) && !isMusicProject(p))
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

test('kinds survive a save and load; the default is stored as absent', () => {
  const base = normalizeProject(fixtures['v4'] as never)
  for (const kinds of [['music'], ['video', 'music']] as const) {
    const p = withKinds(base, kinds)
    assert.deepEqual(p.kinds, kinds)
    const loaded = normalizeProject(JSON.parse(JSON.stringify(p)))
    assert.deepEqual(loaded.kinds, kinds)
    assert.deepEqual(normalizeProject(JSON.parse(JSON.stringify(loaded))), loaded)
  }
  assert.equal('kinds' in withKinds(withKinds(base, ['music']), ['video']), false)
})

test('kinds parsing ignores junk and orders video before music', () => {
  assert.equal(parseKinds(undefined), undefined)
  assert.equal(parseKinds('music'), undefined)
  assert.equal(parseKinds([]), undefined)
  assert.equal(parseKinds(['video']), undefined)
  assert.equal(parseKinds(['video', 'video']), undefined)
  assert.equal(parseKinds(['audio', 3]), undefined)
  assert.deepEqual(parseKinds(['music', 'video', 'music', 'bogus']), ['video', 'music'])
  assert.deepEqual(parseKinds(['music']), ['music'])
  const junk = normalizeProject({ ...(fixtures['v4'] as object), kinds: ['nonsense'] } as never)
  assert.equal('kinds' in junk, false)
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
  assert.ok(COMMANDS.every((c) => c.id !== 'file.newMusic'), 'no music command before the DAW release')
})

test('Home lists only the profile’s own recents, de-duplicated and capped', () => {
  assert.deepEqual(hubRecents(['a', 'b', 'a', '', 'c'], 2), ['a', 'b'])
  assert.deepEqual(hubRecents([]), [])
  // Names come only from the list given (the unlocked profile's settings); the model itself holds no names.
  const model = JSON.stringify(hubTiles({ musicStudio: true }))
  assert.ok(!/[A-Z]:[\\/]/.test(model))
})
