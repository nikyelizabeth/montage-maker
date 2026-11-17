/**
 * R13-send-to: CX-5 Send-to foundation — live vs copy, undo labels, document links, Ctrl K ids.
 */
import assert from 'node:assert/strict'
import test from 'node:test'
import {
  SEND_TO_COMMAND_IDS,
  SEND_TO_TARGETS,
  applySendToDocument,
  linkModeForTransfer,
  refuseUnavailableSend,
  sendClipAudioToMusic,
  sendSongToVideo,
  sendTransferBadge
} from '../src/shared/sendTo'
import { COMMANDS, commandById, commandState, validateCommands, type CommandContext } from '../src/shared/commands'
import { starterMusicSection } from '../src/shared/music/starter'
import { readMusic } from '../src/shared/music/model'
import { readCombinedBridge } from '../src/shared/commandsCombinedActions'
import type { Project } from '../src/shared/types'
import type { DocumentSet } from '../src/shared/documents/model'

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

function videoWithPiece(): Project {
  return {
    version: 4,
    media: [{ id: 'm1', path: 'C:\\v.mp4', name: 'v.mp4', duration: 10, type: 'video' }],
    audio: [{ id: 'a1', path: 'C:\\a.wav', name: 'a.wav', title: 'Clip A', duration: 4 }],
    arrangement: {
      music: [{ id: 'p1', sourceId: 'a1', in: 0.5, duration: 2, start: 0 }],
      scenes: [{ id: 's1', panels: [{ clips: [{ mediaId: 'm1' }] }] }]
    },
    render: {},
    panels: [],
    seed: 1
  } as unknown as Project
}

const ids = { trackId: 't1', clipId: 'c1', sourceId: 'src1' }

test('registry: Send-to commands exist, validate, and stay visible with music-studio', () => {
  assert.deepEqual(validateCommands(), [])
  for (const id of SEND_TO_COMMAND_IDS) {
    const c = commandById(id)
    assert.ok(c, id)
    assert.ok(COMMANDS.some((x) => x.id === id), id)
    assert.ok(c.needs?.includes('unlocked'), id)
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
  assert.equal(commandState(commandById('sendTo.songToVideoLive')!, ctx).visible, true)
  assert.equal(commandState(commandById('sendTo.songToVideoLive')!, { ...ctx, musicStudio: false }).visible, false)
  assert.equal(commandState(commandById('sendTo.imageToLive')!, ctx).visible, true)
  assert.equal(commandState(commandById('sendTo.clipAudioToMusicLive')!, { ...ctx, workspace: 'library' }).visible, false)
})

test('badges and link modes: live vs copy', () => {
  assert.equal(sendTransferBadge('live'), 'Live link')
  assert.equal(sendTransferBadge('copy'), 'Copy')
  assert.equal(linkModeForTransfer('live'), 'live')
  assert.equal(linkModeForTransfer('copy'), 'frozen')
})

test('sendSongToVideo live/copy: nondestructive, undo via before snapshot, idempotent', () => {
  const p = musicOnly()
  const beforeJson = JSON.stringify(p)
  const live = sendSongToVideo(p, 'live')
  assert.ok(live.ok && live.changed)
  assert.equal(JSON.stringify(p), beforeJson)
  assert.equal(live.badge, 'Live link')
  assert.equal(live.label, 'Send song to Video (live link)')
  assert.equal(readCombinedBridge(live.project.music).useSongInMontage, true)
  // Undo = restore before snapshot
  assert.equal(JSON.stringify(live.before), beforeJson)
  const again = sendSongToVideo(live.project, 'live')
  assert.ok(again.ok && !again.changed)

  const copy = sendSongToVideo(p, 'copy')
  assert.ok(copy.ok && copy.changed)
  assert.equal(copy.badge, 'Copy')
  const sendTo = (copy.project.music as { combined?: { sendTo?: { songToVideo?: string } } }).combined?.sendTo
  assert.equal(sendTo?.songToVideo, 'copy')
  assert.equal(readCombinedBridge(copy.project.music).useSongInMontage, true)
  // Music tracks unchanged
  const tracks = (p.music as { tracks: unknown[] }).tracks.length
  assert.equal((copy.project.music as { tracks: unknown[] }).tracks.length, tracks)
})

test('sendClipAudioToMusic live links; copy does not set piece.link', () => {
  const p = videoWithPiece()
  const before = JSON.stringify(p)
  const live = sendClipAudioToMusic(p, 'p1', ids, 'live')
  assert.ok(live.ok && live.changed)
  assert.equal(JSON.stringify(p), before)
  assert.equal(live.badge, 'Live link')
  const piece = live.project.arrangement.music!.find((m) => m.id === 'p1')!
  assert.ok(piece.link)
  assert.equal(piece.link.studio, 'music')
  assert.equal(piece.link.trackId, 't1')
  const music = readMusic(live.project.music)
  assert.equal(music.status, 'ok')
  assert.ok(music.section.tracks.some((t) => t.id === 't1'))

  const copy = sendClipAudioToMusic(p, 'p2-missing', ids, 'copy')
  assert.equal(copy.ok, false)

  const copyOk = sendClipAudioToMusic(p, 'p1', { trackId: 't2', clipId: 'c2', sourceId: 'src2' }, 'copy')
  assert.ok(copyOk.ok && copyOk.changed)
  assert.equal(copyOk.badge, 'Copy')
  const pieceCopy = copyOk.project.arrangement.music!.find((m) => m.id === 'p1')!
  assert.equal(pieceCopy.link, undefined)
  const m2 = readMusic(copyOk.project.music)
  assert.equal(m2.status, 'ok')
  assert.ok(m2.section.tracks.some((t) => t.id === 't2'))
})

test('document applySendToDocument: live link + copy frozen; undo owner is from-doc', () => {
  const set: DocumentSet = {
    formatVersion: 1,
    documents: [
      {
        id: 'video-1',
        kind: 'video-timeline',
        name: 'Video',
        version: 1,
        contentHash: 'vh',
        profileId: 'p',
        links: []
      },
      {
        id: 'music-1',
        kind: 'music-arrangement',
        name: 'Song',
        version: 1,
        contentHash: 'mh',
        profileId: 'p',
        links: []
      }
    ],
    frozen: [{ hash: 'freeze-1', path: 'C:\\bounce.wav', profileId: 'p' }]
  }
  const live = applySendToDocument(set, { linkId: 'L1', from: 'video-1', to: 'music-1', mode: 'live' })
  assert.ok(live.ok)
  assert.equal(live.badge, 'Live link')
  assert.equal(live.undoDocumentId, 'video-1')
  assert.equal(live.link.mode, 'live')

  const copyFail = applySendToDocument(set, { linkId: 'L2', from: 'video-1', to: 'music-1', mode: 'copy' })
  assert.equal(copyFail.ok, false)

  const copy = applySendToDocument(set, {
    linkId: 'L2',
    from: 'video-1',
    to: 'music-1',
    mode: 'copy',
    frozenHash: 'freeze-1'
  })
  assert.ok(copy.ok)
  assert.equal(copy.badge, 'Copy')
  assert.equal(copy.link.mode, 'frozen')
})

test('extension targets unavailable; SEND_TO_TARGETS lists them', () => {
  assert.ok(SEND_TO_TARGETS.some((t) => t.kind === 'image-to-live' && !t.available))
  const r = refuseUnavailableSend('image-to-live')
  assert.equal(r.ok, false)
  assert.match(r.reason, /Live Studio/i)
  const r2 = refuseUnavailableSend('script-to-teleprompter')
  assert.match(r2.reason, /teleprompter/i)
})
