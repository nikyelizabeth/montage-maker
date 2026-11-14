/**
 * ARCH-game-metadata-hooks: optional game metadata + export-profile registry.
 * Old projects stay byte-compatible (apart from version stamp rules); new fields round-trip;
 * protected projects seal them like other metadata.
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Keyring } from '../src/main/keyring'
import { openEnvelope, sealProject } from '../src/main/projectFile'
import {
  GAME_METADATA_FEATURE,
  GAME_METADATA_VERSION,
  cleanGameAudioProject,
  clearGameExportProfilesForTests,
  gameExportProfile,
  gameMetadataProblem,
  listGameExportProfiles,
  projectUsesGameMetadata,
  readGameMetadata,
  registerGameExportProfile,
  type GameMetadata
} from '../src/shared/gameMetadata'
import { migrateIndex } from '../src/shared/library'
import { deriveRequires, KNOWN_FEATURES, normalizeProject, withRequires } from '../src/shared/montage/migrate'
import { applyMusicCommand, emptyMusicSection, readMusic, type MusicSection } from '../src/shared/music/model'
import { withDerivedKinds } from '../src/shared/projectKind'
import { DEFAULT_RENDER_SETTINGS, type MediaItem, type Project } from '../src/shared/types'

const item = (i: number, extra: Partial<MediaItem> = {}): MediaItem => ({
  id: `m${i}`,
  path: `C:/lib/${i}.mp4`,
  name: `${i}`,
  kind: 'video',
  naturalDuration: 2,
  width: 1920,
  height: 1080,
  durationOverride: null,
  filter: 'inherit',
  panels: [],
  ...extra
})

const raw = (media: MediaItem[], extra: object = {}): never =>
  ({ version: 4, media, audio: [], panels: [], seed: 5, render: DEFAULT_RENDER_SETTINGS, ...extra }) as never

const clip = (id: string, mediaId = 'a1', game?: GameMetadata) => ({
  id,
  media: { kind: 'project' as const, id: mediaId },
  sourceStart: 0,
  length: 48000,
  start: 0,
  anchor: 'musical' as const,
  gainDb: 0,
  fadeIn: 0,
  fadeOut: 0,
  ...(game ? { game } : {})
})

const sampleGame = (): GameMetadata => ({
  assetId: 'sfx_footstep_01',
  category: 'sfx',
  variationGroup: 'footsteps',
  loop: { start: 0, end: 24000, unit: 'samples', mode: 'seamless', futureHint: true },
  musicStateId: 'explore',
  transitionId: 'explore_to_combat',
  dialogueLineId: 'line_042',
  characterId: 'npc_guard',
  engineTags: ['unity', 'godot'],
  extraFuture: { pack: 'v2' }
})

test('game metadata validates known fields and keeps unknown keys', () => {
  const g = sampleGame()
  assert.equal(gameMetadataProblem(g), null)
  const read = readGameMetadata(g)!
  assert.equal(read.assetId, 'sfx_footstep_01')
  assert.deepEqual(read.extraFuture, { pack: 'v2' })
  assert.equal((read.loop as { futureHint?: boolean }).futureHint, true)
  assert.match(gameMetadataProblem({ assetId: '' }) ?? '', /assetId/)
  assert.match(gameMetadataProblem({ loop: { start: 10, end: 5, unit: 'samples', mode: 'forward' } }) ?? '', /end/)
  assert.match(gameMetadataProblem(['nope']) ?? '', /object/)
})

test('export-profile registry: register, list, reject duplicates and junk', () => {
  clearGameExportProfilesForTests()
  assert.equal(listGameExportProfiles().length, 0)
  assert.equal(
    registerGameExportProfile({
      id: 'unity-wav-48k',
      label: 'Unity WAV 48 kHz',
      engine: 'unity',
      version: 1,
      settings: { sampleRate: 48000, ext: 'wav', naming: '{assetId}' }
    }),
    null
  )
  assert.equal(registerGameExportProfile({ id: 'unity-wav-48k', label: 'dup', engine: 'unity', version: 1 }), 'export profile unity-wav-48k is already registered')
  assert.ok(registerGameExportProfile({ id: '', label: 'x', engine: 'unity', version: 1 }))
  assert.equal(gameExportProfile('unity-wav-48k')?.label, 'Unity WAV 48 kHz')
  assert.equal(listGameExportProfiles().length, 1)
  clearGameExportProfilesForTests()
})

test('old project without game fields normalizes identically apart from version stamp rules', () => {
  const old = raw([item(0)], {
    arrangement: {
      scenes: [
        {
          id: 's1',
          start: 0,
          duration: 2,
          panels: [{ id: 'p1', index: 0, mirrorOf: null, flip: 'none', offset: 0, clips: [{ id: '0.1', sourceId: 'm0', start: 0, duration: 2, hold: 0, filter: 'none' }] }]
        }
      ],
      duration: 2
    }
  })
  const before = JSON.stringify(old)
  const p = normalizeProject(old)
  assert.equal(p.gameAudio, undefined)
  assert.equal(p.media[0].game, undefined)
  assert.equal(projectUsesGameMetadata(p), false)
  assert.ok(!deriveRequires(p).includes(GAME_METADATA_FEATURE))
  // Round-trip: a second normalize does not invent game keys; version stays 4.
  const again = normalizeProject(JSON.parse(JSON.stringify(p)))
  assert.equal(JSON.stringify(again.media), JSON.stringify(p.media))
  assert.equal(JSON.stringify(again.arrangement), JSON.stringify(p.arrangement))
  assert.equal(again.version, 4)
  assert.equal(JSON.parse(before).version, 4)
})

test('new game fields round-trip through normalizeProject, music read, library index, and requires stamp', () => {
  clearGameExportProfilesForTests()
  assert.equal(registerGameExportProfile({ id: 'godot-ogg', label: 'Godot OGG', engine: 'godot', version: 1 }), null)

  const game = sampleGame()
  const music: MusicSection = {
    ...emptyMusicSection(),
    tracks: [
      {
        id: 't1',
        type: 'audio',
        name: 'SFX',
        gainDb: 0,
        pan: 0,
        mute: false,
        solo: false,
        clips: [clip('c1', 'src1', game)]
      }
    ],
    sources: [
      {
        id: 'src1',
        ref: 'C:/sfx/foot.wav',
        name: 'foot.wav',
        duration: 1,
        channels: 1,
        sampleRate: 48000,
        game: { assetId: 'src_foot', engineTags: ['godot'] }
      }
    ]
  }
  const read = readMusic(JSON.parse(JSON.stringify(music)))
  assert.equal(read.status, 'ok')
  if (read.status === 'ok') {
    assert.deepEqual(read.section.tracks[0].clips![0].game, game)
    assert.equal(read.section.sources![0].game!.assetId, 'src_foot')
  }

  const project = normalizeProject(
    raw([item(0, { game: { assetId: 'vid_01', category: 'cinematic' } })], {
      audio: [{ id: 'a1', path: 'C:/a.wav', name: 'a.wav', duration: 1, game: { assetId: 'aud_01' } }],
      gameAudio: { version: GAME_METADATA_VERSION, exportProfileId: 'godot-ogg', defaultEngineTags: ['godot'], future: 1 },
      music,
      arrangement: {
        scenes: [
          {
            id: 's1',
            start: 0,
            duration: 2,
            panels: [
              {
                id: 'p1',
                index: 0,
                mirrorOf: null,
                flip: 'none',
                offset: 0,
                clips: [{ id: '0.1', sourceId: 'm0', start: 0, duration: 2, hold: 0, filter: 'none', game: { assetId: 'clip_01' } }]
              }
            ]
          }
        ],
        duration: 2,
        music: [{ id: 'mc1', sourceId: 'a1', in: 0, duration: 1, game: { assetId: 'piece_01' } }]
      }
    })
  )
  assert.equal(project.gameAudio!.exportProfileId, 'godot-ogg')
  assert.equal((project.gameAudio as { future?: number }).future, 1)
  assert.equal(project.media[0].game!.assetId, 'vid_01')
  assert.equal(project.audio[0].game!.assetId, 'aud_01')
  assert.equal(project.arrangement.scenes[0].panels[0].clips[0].game!.assetId, 'clip_01')
  assert.equal(project.arrangement.music![0].game!.assetId, 'piece_01')
  assert.equal(JSON.stringify(project.music), JSON.stringify(music))

  const stamped = withRequires(project)
  assert.ok(KNOWN_FEATURES.includes(GAME_METADATA_FEATURE))
  assert.ok(stamped.requires!.includes(GAME_METADATA_FEATURE))

  const ix = migrateIndex(
    {
      version: 1,
      domain: null,
      folders: [],
      assets: [
        {
          id: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
          kind: 'audio',
          storage: { type: 'reference', path: 'C:/sfx/foot.wav' },
          originalName: 'foot.wav',
          size: 10,
          mtimeMs: 1,
          folderId: null,
          favorite: false,
          tags: [],
          importedAt: '2026-01-01T00:00:00.000Z',
          prep: 'ready',
          version: 1,
          origin: 'import',
          game
        }
      ],
      collections: [],
      references: [],
      recent: []
    },
    null
  )
  assert.deepEqual(ix.index.assets[0].game, game)
  assert.equal(cleanGameAudioProject({ version: 0 }), undefined)
})

test('protected project round-trip seals game metadata inside the envelope', async () => {
  const game = sampleGame()
  const music = {
    ...emptyMusicSection(),
    tracks: [{ id: 't1', type: 'audio', name: 'A', gainDb: 0, pan: 0, mute: false, solo: false, clips: [clip('c1', 'a1', game)] }]
  }
  const project = withDerivedKinds(
    normalizeProject(
      raw([item(0)], {
        gameAudio: { version: 1, exportProfileId: 'none-yet' },
        music,
        arrangement: {
          scenes: [
            {
              id: 's1',
              start: 0,
              duration: 2,
              panels: [{ id: 'p1', index: 0, mirrorOf: null, flip: 'none', offset: 0, clips: [{ id: '0.1', sourceId: 'm0', start: 0, duration: 2, hold: 0, filter: 'none' }] }]
            }
          ],
          duration: 2
        }
      })
    )
  ) as Project

  const k = new Keyring()
  k.setKdf({ N: 1024, r: 8, p: 1 })
  const { record } = await k.create('project', 'project pass game 01', { recovery: true })
  const env = sealProject(k.keyFor(record.id)!, record, project)
  const text = JSON.stringify(env)
  assert.equal(text.includes('sfx_footstep_01') || text.includes('explore_to_combat'), false)
  const back = openEnvelope(k.keyFor(record.id)!, env) as Project
  assert.equal(JSON.stringify(back.gameAudio), JSON.stringify(project.gameAudio))
  assert.equal(JSON.stringify(back.music), JSON.stringify(project.music))
})

test('corrupt game on a music clip marks the section corrupt and keeps the raw data', () => {
  const bad = {
    ...emptyMusicSection(),
    tracks: [
      {
        id: 't1',
        type: 'audio',
        name: 'A',
        gainDb: 0,
        pan: 0,
        mute: false,
        solo: false,
        clips: [clip('c1', 'a1', { assetId: '' })]
      }
    ]
  }
  const before = JSON.stringify(bad)
  const r = readMusic(bad)
  assert.equal(r.status, 'corrupt')
  if (r.status === 'corrupt') assert.match(r.reason, /game\.assetId/)
  assert.equal(JSON.stringify(bad), before)
  assert.equal(applyMusicCommand(bad, { op: 'addTrack', id: 't2', name: 'x' }).ok, false)
})
