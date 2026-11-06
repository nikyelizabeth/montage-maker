import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { emptyMusicSection } from '../src/shared/music/model'
import { peakCacheKey } from '../src/shared/audioStream'
import { DEFAULT_PEAK_BLOCK_FRAMES } from '../src/shared/audioPeaks'
import { APP_DOMAIN, keyring } from '../src/main/keyring'
import { setDataDir } from '../src/main/platform'
import { audioMigrationFailure, audioOriginals, migrateMusicAudio, pendingAudioProjects, queueMusicAudio, queueMusicAudioRead, removeAudioOriginals, savePendingAudioProjects, serializeAudioProtection, setAudioMigrationGate } from '../src/main/audioProtectionMigration'
import { protectedAudioInput } from '../src/main/protectedAudioStore'

test('project migration persists before copying, resumes failed switches, preserves originals and removes old plain peaks', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'mm-audio-migration-'))
  setDataDir(dir)
  keyring.setKdf({ N: 1024, r: 8, p: 1 })
  try {
    const domain = (await keyring.create('project', 'test')).record.id
    const source = path.join(dir, 'derived.wav')
    const audio = randomBytes(4096)
    await writeFile(source, audio)
    const project = { music: { ...emptyMusicSection(), sources: [{ id: 'derived-1', ref: source, name: 'Derived', duration: 1, channels: 2, sampleRate: 48000 }] }, preserve: { opaque: 1 } }
    const cache = path.join(dir, 'cache', 'waves')
    await mkdir(cache, { recursive: true })
    const peak = peakCacheKey('derived-1', 48000, DEFAULT_PEAK_BLOCK_FRAMES, { size: 4096, mtimeMs: 1 }) + '.mmpk'
    await writeFile(path.join(cache, peak), 'plain waveform')
    await writeFile(path.join(cache, 'unrelated.mmpk'), 'keep')
    let writes = 0
    await assert.rejects(migrateMusicAudio(project, domain, async (next) => {
      writes++
      if (writes === 1) assert.equal(next.music.sources[0]!.ref, source)
      else throw new Error('Crash at switch')
    }), /Crash at switch/)
    assert.equal(writes, 2)
    assert.equal((await audioOriginals(domain)).length, 1)
    let saved = project
    const switched = await migrateMusicAudio(project, domain, async (next) => { saved = next })
    assert.deepEqual(switched, saved)
    assert.deepEqual(switched.preserve, project.preserve)
    assert.equal(switched.music.sources[0]!.ref.startsWith('mmaudio:'), true)
    assert.deepEqual(await readFile(source), audio)
    assert.deepEqual(await readdir(cache), ['unrelated.mmpk'])
    const input = await protectedAudioInput(switched.music.sources[0]!.ref)
    assert.ok('stream' in input)
    const chunks: Buffer[] = []
    for await (const chunk of input.stream) chunks.push(chunk)
    assert.deepEqual(Buffer.concat(chunks), audio)
    let unchangedWrites = 0
    await migrateMusicAudio(switched, domain, async () => { unchangedWrites++ }, false)
    assert.equal(unchangedWrites, 0)
    await assert.rejects(removeAudioOriginals(domain, false), /Confirm/)
    await writeFile(source, 'changed original')
    assert.deepEqual((await removeAudioOriginals(domain, true)).retained, [source])
    assert.equal(await readFile(source, 'utf8'), 'changed original')
    await writeFile(source, audio)
    assert.deepEqual((await removeAudioOriginals(domain, true)).removed, [source])
    assert.ok((await audioOriginals(domain))[0]!.removedAt)
    await assert.rejects(readFile(source), { code: 'ENOENT' })
    // Scan every file in this isolated protected project's data, including temporary/checkpoint files.
    async function scan(folder: string): Promise<void> {
      for (const entry of await readdir(folder, { withFileTypes: true })) {
        const file = path.join(folder, entry.name)
        if (entry.isDirectory()) await scan(file)
        else assert.equal((await readFile(file)).includes(audio), false, file)
      }
    }
    await scan(dir)
    const replay = await migrateMusicAudio(project, domain, async () => {})
    assert.equal(replay.music.sources[0]!.ref, switched.music.sources[0]!.ref)
    assert.equal((await audioOriginals(domain))[0]!.removals!.length, 1)
    setAudioMigrationGate(async () => { throw new Error('Recording in progress') })
    let safeAutosaves = 0
    await assert.rejects(migrateMusicAudio(project, domain, async (next) => { assert.equal(next, project); safeAutosaves++ }), /Recording in progress/)
    assert.equal(safeAutosaves, 1)
  } finally {
    setAudioMigrationGate((run) => run())
    keyring.lockAll()
    keyring.setKdf(null)
    await rm(dir, { recursive: true, force: true })
  }
})

test('background jobs save before returning, retain a busy recording autosave and read the latest queued revision', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'mm-audio-background-'))
  setDataDir(dir)
  keyring.setKdf({ N: 1024, r: 8, p: 1 })
  const appKey = randomBytes(32)
  keyring.setAppKeySource(() => appKey)
  try {
    const domain = (await keyring.create('project', 'test')).record.id
    const source = path.join(dir, 'bounce.wav')
    await writeFile(source, randomBytes(256))
    const project = { music: { ...emptyMusicSection(), sources: [{ id: 'bounce-1', ref: source, name: 'Bounce', duration: 1, channels: 2, sampleRate: 48000 }] }, title: 'old' }
    let saved = project
    setAudioMigrationGate(async () => { throw new Error('Recording busy') })
    await queueMusicAudio(project, domain, async (next) => { saved = next })
    assert.equal(saved.music.sources[0]!.ref, source)
    await serializeAudioProtection(async () => {})
    assert.equal(audioMigrationFailure(domain), 'Recording busy')
    setAudioMigrationGate((run) => run())
    const latest = { ...project, title: 'latest edits' }
    const newerSave = serializeAudioProtection(async () => { saved = latest })
    queueMusicAudioRead(async () => saved, domain, async (next) => { saved = next as typeof saved })
    await newerSave
    await serializeAudioProtection(async () => {})
    assert.equal(saved.title, 'latest edits')
    assert.equal(saved.music.sources[0]!.ref.startsWith('mmaudio:'), true)
    assert.equal(audioMigrationFailure(domain), null)
    await savePendingAudioProjects([path.join(dir, 'locked.json'), path.join(dir, 'locked.json')])
    assert.deepEqual(await pendingAudioProjects(), [path.join(dir, 'locked.json')])
    const pending = await readFile(path.join(dir, 'protected-audio', APP_DOMAIN, 'pending-projects.mmenc'))
    assert.equal(pending.includes(Buffer.from('locked.json')), false)
  } finally {
    setAudioMigrationGate((run) => run())
    keyring.lockAll()
    keyring.setAppKeySource(() => null)
    keyring.setKdf(null)
    await rm(dir, { recursive: true, force: true })
  }
})
