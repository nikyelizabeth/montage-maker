/**
 * R13-combined-actions: pure Combined lifecycle transforms + registry entries + undo labels.
 */
import assert from 'node:assert/strict'
import test from 'node:test'
import {
  COMBINED_ACTION_COMMAND_IDS,
  addVideoToMusicProject,
  attachMusicSession,
  createSyncedMusicVideo,
  openAssociatedMusicArrangement,
  readCombinedBridge,
  useSongInMontage
} from '../src/shared/commandsCombinedActions'
import { COMMANDS, commandById, commandState, validateCommands, type CommandContext } from '../src/shared/commands'
import { hasMusicData, hasVideoData, deriveKinds } from '../src/shared/projectKind'
import { starterMusicSection } from '../src/shared/music/starter'
import { musicHasContent } from '../src/shared/music/model'
import type { Project } from '../src/shared/types'

function musicOnly(): Project {
  return {
    version: 4,
    media: [],
    audio: [],
    arrangement: { music: [] },
    render: {},
    panels: [],
    seed: 1,
    music: starterMusicSection({ template: 'songwriter' }) as unknown as Record<string, unknown>
  } as unknown as Project
}

function videoOnly(): Project {
  return {
    version: 4,
    media: [{ id: 'm1', path: 'C:\\v.mp4', name: 'v.mp4', duration: 10, type: 'video' }],
    audio: [],
    arrangement: { scenes: [{ id: 's1', panels: [{ clips: [{ mediaId: 'm1' }] }] }] },
    render: {},
    panels: [],
    seed: 1
  } as unknown as Project
}

test('registry: Combined action commands exist, validate, and stay visible with music-studio', () => {
  assert.deepEqual(validateCommands(), [])
  for (const id of COMBINED_ACTION_COMMAND_IDS) {
    const c = commandById(id)
    assert.ok(c, id)
    assert.ok(COMMANDS.some((x) => x.id === id), id)
    assert.ok(c.needs?.includes('unlocked'), id)
    assert.ok(c.needs?.includes('music-studio'), id)
  }
  const ctx: CommandContext = {
    locked: false,
    projectLocked: false,
    projectProtected: false,
    projectEncrypted: false,
    windowsOpen: false,
    workspace: 'montage',
    musicStudio: true,
    capabilities: { assistant: true, aiModels: true }
  }
  assert.equal(commandState(commandById('combined.addVideo')!, ctx).visible, true)
  assert.equal(commandState(commandById('combined.addVideo')!, { ...ctx, musicStudio: false }).visible, false)
  assert.equal(commandState(commandById('combined.addVideo')!, { ...ctx, locked: true }).visible, false)
  assert.equal(commandState(commandById('combined.addVideo')!, { ...ctx, projectLocked: true }).enabled, false)
})

test('addVideo / createSynced / useSong: nondestructive, idempotent, reversible by restore', () => {
  const p = musicOnly()
  const before = JSON.stringify(p)
  assert.equal(hasMusicData(p), true)
  assert.equal(hasVideoData(p), false)

  const a = addVideoToMusicProject(p)
  assert.ok(a.ok && a.changed)
  assert.equal(JSON.stringify(p), before)
  assert.equal(hasMusicData(a.project), true)
  assert.equal(readCombinedBridge(a.project.music).videoReady, true)
  assert.equal(a.label, 'Add video to this music project')
  const again = addVideoToMusicProject(a.project)
  assert.ok(again.ok && !again.changed)

  const s = createSyncedMusicVideo(a.project)
  assert.ok(s.ok && s.changed)
  assert.equal(readCombinedBridge(s.project.music).syncMusicVideo, true)
  const sec = s.project.music as { sync?: { videoOffsetSamples: number } }
  assert.equal(sec.sync?.videoOffsetSamples, 0)
  const s2 = createSyncedMusicVideo(s.project)
  assert.ok(s2.ok)
  assert.equal(s2.changed, false)

  const u = useSongInMontage(s.project)
  assert.ok(u.ok && u.changed)
  assert.equal(readCombinedBridge(u.project.music).useSongInMontage, true)
  // Undo = restore prior snapshot (store.edit inverse); music tracks unchanged throughout.
  const tracks = (p.music as { tracks: unknown[] }).tracks.length
  assert.equal((u.project.music as { tracks: unknown[] }).tracks.length, tracks)
})

test('attachMusicSession: creates starter music on video-only; leaves video; idempotent when music exists', () => {
  const v = videoOnly()
  const mediaBefore = JSON.stringify(v.media)
  const arrBefore = JSON.stringify(v.arrangement)
  assert.equal(hasMusicData(v), false)

  const r = attachMusicSession(v)
  assert.ok(r.ok && r.changed)
  assert.equal(JSON.stringify(v.media), mediaBefore)
  assert.equal(JSON.stringify(r.project.media), mediaBefore)
  assert.equal(JSON.stringify(r.project.arrangement), arrBefore)
  assert.equal(hasMusicData(r.project), true)
  assert.equal(musicHasContent(r.project.music), true)
  assert.deepEqual(deriveKinds(r.project), ['video', 'music'])

  const again = attachMusicSession(r.project)
  assert.ok(again.ok && !again.changed)

  const refuse = addVideoToMusicProject(videoOnly())
  assert.equal(refuse.ok, false)
})

test('openAssociatedMusicArrangement: navigate only; refuses without music', () => {
  assert.equal(openAssociatedMusicArrangement(videoOnly()).ok, false)
  const r = openAssociatedMusicArrangement(musicOnly())
  assert.ok(r.ok && r.navigate === 'music')
})

test('refusals: no music for song/sync; corrupt music refused for attach', () => {
  assert.equal(useSongInMontage(videoOnly()).ok, false)
  assert.equal(createSyncedMusicVideo(videoOnly()).ok, false)
  const bad = videoOnly()
  bad.music = { version: 1, tracks: 'nope' } as unknown as Record<string, unknown>
  const a = attachMusicSession(bad)
  assert.equal(a.ok, false)
})
