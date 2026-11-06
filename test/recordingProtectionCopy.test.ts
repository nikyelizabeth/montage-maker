import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { RecordingStore, parseJournal } from '../src/main/recordingStore'
import { copyProtectedTake, hashProtectedRecording } from '../src/main/recordingProtectionCopy'
import { hashFile } from '../src/main/library/copy'
import { setDataDir } from '../src/main/platform'

for (const crash of ['pending', 'encrypted', 'verified', 'journal', 'switched']) {
  test(`raw take resumes after durable ${crash} state, preserves originals and recovers from protected tracks`, async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'mm-raw-copy-'))
    setDataDir(dir)
    try {
      const root = path.join(dir, 'recordings')
      const plain = new RecordingStore(root, () => ({ protected: false }))
      const writer = await plain.begin({ sampleRate: 48000, channels: [1, 2], startPosition: 100 })
      const mono = new Float32Array([0.125, -0.5, 0.75])
      const stereo = new Float32Array([0.25, -0.25, 0.5, -0.5, 0.75, -0.75])
      await writer.write(0, 0, mono)
      await writer.write(1, 0, stereo)
      await writer.abandon()
      const original = path.join(root, writer.id, 't0.mmrec')
      const before = await readFile(original)
      const key = randomBytes(32)
      const domain = randomBytes(16).toString('hex')
      const registered = new Map<string, string>()
      const options = { root, takeId: writer.id, domain, key: () => key, registerOriginal: async (item: { ref: string; hash: string }) => { registered.set(item.ref, item.hash) } }
      await assert.rejects(copyProtectedTake({ ...options, afterState: (state) => { if (state === crash) throw new Error('Power cut') } }), /Power cut/)
      assert.deepEqual(await readFile(original), before)
      await copyProtectedTake(options)
      await copyProtectedTake(options)
      assert.equal(registered.size, 2)
      const journal = parseJournal(await readFile(path.join(root, writer.id, 'take.json'), 'utf8'), writer.id)!
      assert.equal(journal.protected, true)
      assert.equal(journal.domain, domain)
      assert.equal(journal.state, 'recording')
      const protectedFile = path.join(root, writer.id, journal.trackFiles![0]!)
      assert.equal(await hashProtectedRecording(protectedFile, () => key), await hashFile(original))
      assert.equal((await readFile(protectedFile)).includes(Buffer.from(mono.buffer)), false)
      let unlocked = true
      const protectedStore = new RecordingStore(root, () => ({ protected: false }), (id) => id === domain && unlocked ? key : null)
      assert.deepEqual(Array.from((await protectedStore.readTrack(writer.id, 0))!.samples), Array.from(mono))
      assert.deepEqual(Array.from((await protectedStore.readTrack(writer.id, 1))!.samples), Array.from(stereo))
      // Simulate explicit verified-original removal: recovery must enumerate the mapped encrypted tracks, not the originals.
      await rm(original)
      await rm(path.join(root, writer.id, 't1.mmrec'))
      assert.equal((await protectedStore.scan())[0]!.tracks.length, 2)
      const kept = await protectedStore.keep(writer.id, path.join(dir, 'recovered'))
      assert.equal(kept.length, 2)
      assert.notEqual((await readFile(kept[0]!)).subarray(0, 4).toString(), 'RIFF')
      unlocked = false
      await assert.rejects(protectedStore.keep(writer.id, path.join(dir, 'locked')), /locked/)
    } finally { await rm(dir, { recursive: true, force: true }) }
  })
}

test('a changed raw original fails verification and never switches its journal', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'mm-raw-verify-'))
  try {
    const root = path.join(dir, 'recordings')
    const store = new RecordingStore(root, () => ({ protected: false }))
    const writer = await store.begin({ sampleRate: 48000, channels: [1], startPosition: 0 })
    await writer.write(0, 0, new Float32Array([0.5, 0.25]))
    await writer.finish()
    const key = randomBytes(32)
    const domain = randomBytes(16).toString('hex')
    const options = { root, takeId: writer.id, domain, key: () => key, registerOriginal: async () => assert.fail('Unverified original must not be registered') }
    await assert.rejects(copyProtectedTake({ ...options, afterState: (state) => { if (state === 'encrypted') throw new Error('Power cut') } }), /Power cut/)
    const original = path.join(root, writer.id, 't0.mmrec')
    await writeFile(original, 'changed')
    await assert.rejects(copyProtectedTake(options), /verification failed/)
    assert.equal(await readFile(original, 'utf8'), 'changed')
    assert.equal(parseJournal(await readFile(path.join(root, writer.id, 'take.json'), 'utf8'), writer.id)!.protected, false)
  } finally { await rm(dir, { recursive: true, force: true }) }
})
