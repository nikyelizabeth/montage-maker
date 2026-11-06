import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { mkdtemp, mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises'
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
import { RecordingStore, parseJournal } from '../src/main/recordingStore'
import { copyProtectedTake } from '../src/main/recordingProtectionCopy'
import { domainOwnsAudio, registerAudioOriginal, registerProtectedAudioOutput, recordAudioMigrationFailure } from '../src/main/audioProtectionMigration'

test('registered encrypted output ownership retains its key when a sink is missing or its output is moved', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'mm-output-key-'))
  setDataDir(dir)
  keyring.setKdf({ N: 1024, r: 8, p: 1 })
  try {
    const domain = (await keyring.create('project', 'test')).record.id
    assert.equal(await domainOwnsAudio(domain), false)
    const output = path.join(dir, 'mix.wav.mmenc')
    await registerProtectedAudioOutput(domain, output)
    assert.equal(await domainOwnsAudio(domain), true, 'reserved output cannot discard its only wrapped key')
    await writeFile(output, randomBytes(64))
    await rename(output, path.join(dir, 'moved-mix.mmenc'))
    assert.equal(await domainOwnsAudio(domain), true, 'the user can move the output without telling the app')
    await rm(path.join(dir, 'moved-mix.mmenc'))
    assert.equal(await domainOwnsAudio(domain), true, 'absence cannot rule out another saved copy')
  } finally {
    keyring.lockAll(); keyring.setKdf(null)
    await rm(dir, { recursive: true, force: true })
  }
})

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
    assert.deepEqual((await removeAudioOriginals(domain, true)).retained, [source], 'a registered copy cannot be removed before its switch checkpoint')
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

test('raw take blocks, an exported WAV and derived audio migrate together; confirmed removal leaves no plaintext audio in data/temp', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'mm-full-audio-protect-'))
  setDataDir(dir)
  keyring.setKdf({ N: 1024, r: 8, p: 1 })
  try {
    const domain = (await keyring.create('project', 'test')).record.id
    const key = () => keyring.keyFor(domain, 'project')
    const root = path.join(dir, 'recordings')
    const store = new RecordingStore(root, () => ({ protected: false }), (id) => id === domain ? key() : null)
    const writer = await store.begin({ sampleRate: 48000, channels: [1], startPosition: 0 })
    const samples = Float32Array.from({ length: 1024 }, (_, n) => (n * 7919 % 10000 - 5000) / 10000)
    await writer.write(0, 0, samples)
    await writer.finish()
    const media = path.join(root, 'media')
    const [exported] = await store.exportTakes(writer.id, media)
    const derived = path.join(media, 'derived.wav')
    await writeFile(derived, await readFile(exported!.file))
    const project = { music: { ...emptyMusicSection(), sources: [exported!.file, derived].map((ref, index) => ({ id: `source-${index}`, ref, name: 'Recording', duration: samples.length / 48000, channels: 1, sampleRate: 48000 })) } }
    await assert.rejects(copyProtectedTake({ root, takeId: writer.id, domain, key, registerOriginal: (original) => registerAudioOriginal(domain, original), afterState: (state) => { if (state === 'journal') throw new Error('Crash after journal switch') } }), /Crash after journal switch/)
    const switched = await migrateMusicAudio(project, domain, async () => {})
    assert.ok(switched.music.sources.every((source) => source.ref.startsWith('mmaudio:')))
    const originals = await audioOriginals(domain)
    assert.equal(originals.length, 3)
    assert.equal(originals.filter((source) => source.ref.startsWith('mmrecord:')).length, 1)
    const journalFile = path.join(root, writer.id, 'take.json')
    assert.equal(parseJournal(await readFile(journalFile, 'utf8'), writer.id)!.protected, true)
    const removal = await removeAudioOriginals(domain, true)
    assert.equal(removal.removed.length, 3)
    assert.deepEqual(removal.retained, [])
    assert.deepEqual(Array.from((await store.readTrack(writer.id, 0))!.samples), Array.from(samples))
    const marker = Buffer.from(samples.buffer).subarray(0, 256)
    async function scan(folder: string): Promise<void> {
      for (const item of await readdir(folder, { withFileTypes: true })) {
        const file = path.join(folder, item.name)
        if (item.isDirectory()) await scan(file)
        else assert.equal((await readFile(file)).includes(marker), false, `plaintext audio in ${file}`)
      }
    }
    await scan(dir)
    await rm(journalFile)
    await copyProtectedTake({ root, takeId: writer.id, domain, key, registerOriginal: (original) => registerAudioOriginal(domain, original) })
    assert.equal(parseJournal(await readFile(journalFile, 'utf8'), writer.id)!.protected, true)
    assert.deepEqual(Array.from((await store.readTrack(writer.id, 0))!.samples), Array.from(samples))
    recordAudioMigrationFailure(domain, 'unrelated-job', 'Other migration still failed')
    await queueMusicAudio(switched, domain, async () => {}, true, 'successful-job')
    await serializeAudioProtection(async () => {})
    assert.match(audioMigrationFailure(domain)!, /Other migration still failed/)
    recordAudioMigrationFailure(domain, 'unrelated-job', null)
  } finally {
    keyring.lockAll(); keyring.setKdf(null)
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
