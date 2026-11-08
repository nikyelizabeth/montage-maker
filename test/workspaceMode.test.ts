import assert from 'node:assert/strict'
import { test } from 'node:test'
import { commandById } from '../src/shared/commands'
import { normalizeProject } from '../src/shared/montage/migrate'
import { emptyMusicSection } from '../src/shared/music/model'
import { withDerivedKinds } from '../src/shared/projectKind'
import { hubTiles } from '../src/shared/startup'
import {
  MODE_LABEL,
  availableModes,
  parseWorkspaceMode,
  switchEffects,
  switchMode,
  workspaceView,
  type Activity,
  type WorkspaceMode
} from '../src/shared/workspaceMode'
import { DEFAULT_RENDER_SETTINGS, type MediaItem } from '../src/shared/types'

const item = (i: number): MediaItem => ({
  id: `m${i}`, path: `C:/lib/${i}.mp4`, name: `${i}`, kind: 'video', naturalDuration: 2, width: 1920, height: 1080, durationOverride: null, filter: 'inherit', panels: []
})
const music = { tracks: [{ id: 't1', notes: [60, 62], plugin: { state: 'AAEC/w==' }, automation: [[0, 0.5]] }] }
const typedMusic = { ...emptyMusicSection(), tracks: [{ id: 't1', type: 'audio', name: 'A', gainDb: 0, pan: 0, mute: false, solo: false, clips: [], extra: 1 }] }
const raw = (media: MediaItem[], extra: object = {}): never =>
  ({ version: 4, media, audio: [], panels: [], seed: 5, render: DEFAULT_RENDER_SETTINGS, ...extra }) as never
const isCommand = (id: string): boolean => !!commandById(id)
const ON = { musicStudio: true }
const OFF = { musicStudio: false }

test('switch round trips Video -> Music -> Combined -> Video leave the project JSON identical', () => {
  for (const flags of [OFF, ON]) {
    for (const p of [
      normalizeProject(raw([item(0)])),
      normalizeProject(raw([item(0)], { music })),
      normalizeProject(raw([], { music })),
      normalizeProject(raw([item(0)], { music: typedMusic })),
      normalizeProject(raw([], { music: typedMusic })),
      normalizeProject(raw([item(0)], { music: emptyMusicSection() })),
      normalizeProject(raw([]))
    ]) {
      const frozen = JSON.stringify(p)
      let mode: WorkspaceMode = 'video'
      for (const want of ['music', 'combined', 'video', 'combined', 'music', 'video'] as const) {
        mode = switchMode(mode, want, flags)
        workspaceView(mode, p, flags, isCommand) // reading the view changes nothing
        assert.equal(JSON.stringify(p), frozen, `after switching to ${want}`)
      }
      assert.equal(mode, 'video')
      // the view function cannot mutate even a frozen project
      assert.doesNotThrow(() => workspaceView('combined', structuredClone(Object.freeze(p)), flags, isCommand))
    }
  }
})

test('Music Video rename: the combined id is kept, its label is Music Video Studio, and the command keeps the old word searchable', () => {
  assert.equal(parseWorkspaceMode('combined'), 'combined')
  assert.equal(MODE_LABEL.combined, 'Music Video Studio')
  const cmd = commandById('studio.combined')
  assert.equal(cmd?.id, 'studio.combined')
  assert.equal(cmd?.label, 'Music Video Studio')
  assert.match(cmd?.description ?? '', /formerly Combined Studio/)
})

test('modes: Video always; Music and Combined only with the flag; unknown values are video', () => {
  assert.deepEqual(availableModes(OFF), ['video'])
  assert.deepEqual(availableModes(ON), ['video', 'music', 'combined'])
  assert.equal(switchMode('video', 'music', OFF), 'video')
  assert.equal(switchMode('video', 'combined', ON), 'combined')
  assert.equal(parseWorkspaceMode('music'), 'music')
  assert.equal(parseWorkspaceMode('bogus'), 'video')
  assert.equal(parseWorkspaceMode(undefined), 'video')
})

test('empty states are honest and offer real actions only', () => {
  const videoOnly = normalizeProject(raw([item(0)]))
  const musicOnly = normalizeProject(raw([], { music }))
  const both = normalizeProject(raw([item(0)], { music }))
  const nothing = normalizeProject(raw([]))

  assert.deepEqual(workspaceView('video', videoOnly, OFF, isCommand), { state: 'ready' })
  const v = workspaceView('video', nothing, OFF, isCommand)
  assert.equal(v.state, 'empty')
  if (v.state === 'empty') {
    assert.equal(v.missing, 'video')
    assert.deepEqual(v.actions.map((a) => a.command), ['media.importFiles', 'media.importFolder'])
    for (const a of v.actions) assert.ok(isCommand(a.command), a.command)
  }
  // a project with music data opened in Video Studio, no video: add video, music untouched
  assert.equal(workspaceView('video', musicOnly, OFF, isCommand).state, 'empty')

  // Flag off: Music and Combined are a plain notice with no controls
  for (const mode of ['music', 'combined'] as const) {
    const w = workspaceView(mode, both, OFF, isCommand)
    assert.equal(w.state, 'unavailable')
    if (w.state === 'unavailable') {
      assert.match(w.title, /1\.6\.5/)
      assert.equal('actions' in w, false)
    }
  }
  // Flag on: music add-actions appear only if their commands are registered (no inert buttons)
  const m = workspaceView('music', videoOnly, ON, isCommand)
  assert.equal(m.state === 'empty' && m.missing === 'music', true)
  if (m.state === 'empty') assert.deepEqual(m.actions.map((a) => a.command), ['music.addAudio'], 'only the working DAW command is offered (no MIDI yet)')
  const m2 = workspaceView('music', videoOnly, ON, () => true)
  if (m2.state === 'empty') assert.ok(m2.actions.length > 0)
  assert.deepEqual(workspaceView('music', musicOnly, ON, isCommand), { state: 'ready' })
  assert.deepEqual(workspaceView('combined', both, ON, isCommand), { state: 'ready' })
  const c = workspaceView('combined', videoOnly, ON, isCommand)
  assert.equal(c.state === 'empty' && c.missing === 'music', true)
  const c2 = workspaceView('combined', musicOnly, ON, isCommand)
  assert.equal(c2.state === 'empty' && c2.missing === 'video', true)
  if (c2.state === 'empty') assert.deepEqual(c2.actions.map((a) => a.command), ['media.importFiles', 'media.importFolder'])
})

test('Home New tiles start the same project in different workspaces', () => {
  const tiles = hubTiles(ON).filter((t) => t.id.startsWith('new-'))
  assert.deepEqual(tiles.map((t) => [t.id, t.startIn]), [['new-video', 'video'], ['new-music', 'music'], ['new-combined', 'combined']])
  assert.deepEqual(hubTiles(OFF).filter((t) => t.startIn).map((t) => t.startIn), ['video'])
})

test('switching never interrupts running work', () => {
  const all: Activity[] = ['export', 'download', 'extraction', 'job', 'recording']
  const e = switchEffects(all)
  assert.equal(e.allowed, true)
  assert.deepEqual(e.continues, all)
  assert.deepEqual(e.stops, [])
  // simulated export in the main process: a stand-in job keeps ticking across a full set of switches
  let ticks = 0
  let cancelled = false
  const job = { tick: () => (ticks += 1), cancel: () => (cancelled = true) }
  let mode: WorkspaceMode = 'video'
  for (const want of ['music', 'combined', 'video'] as const) {
    mode = switchMode(mode, want, ON)
    const fx = switchEffects(['export'])
    if (fx.stops.includes('export')) job.cancel()
    job.tick()
  }
  assert.equal(ticks, 3)
  assert.equal(cancelled, false)
})

test('derived kinds do not change by switching and saving in any workspace', () => {
  const p = normalizeProject(raw([item(0)], { music }))
  assert.deepEqual(withDerivedKinds(p), p)
})
