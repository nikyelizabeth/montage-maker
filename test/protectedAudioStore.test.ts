import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { setDataDir } from '../src/main/platform'
import { keyring, APP_DOMAIN } from '../src/main/keyring'
import { protectAudioSource, protectedAudioInput, protectedAudioMetadata, protectedAudioPaths } from '../src/main/protectedAudioStore'
import { parseProtectedAudioRef } from '../src/shared/protectedAudio'

test('private audio copies stream in memory, share verified copies across projects and respect domain kinds and locks', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'mm-private-audio-'))
  setDataDir(dir)
  keyring.setKdf({ N: 1024, r: 8, p: 1 })
  const metadata = { duration: 1, channels: 2, sampleRate: 48000 }
  try {
    const project = await keyring.create('project', 'test')
    const area = await keyring.create('folder', 'test')
    const source = path.join(dir, 'original.wav')
    const audio = randomBytes(8192)
    await writeFile(source, audio)
    await assert.rejects(protectAudioSource(source, area.record.id, metadata, async () => assert.fail()), /Unlock/)
    let ref = ''
    await protectAudioSource(source, project.record.id, metadata, async (r) => { ref = r })
    assert.equal(parseProtectedAudioRef(ref)?.domain, project.record.id)
    assert.deepEqual(await protectedAudioMetadata(ref), metadata)
    assert.deepEqual(await readFile(source), audio)
    assert.equal((await readFile(protectedAudioPaths(ref).file)).includes(audio), false)
    await rm(source)
    let replayed = false
    await protectAudioSource(source, project.record.id, metadata, async (r) => { assert.equal(r, ref); replayed = true })
    assert.equal(replayed, true)
    const input = await protectedAudioInput(ref)
    assert.ok('stream' in input)
    const chunks: Buffer[] = []
    for await (const chunk of input.stream) chunks.push(chunk)
    assert.deepEqual(Buffer.concat(chunks), audio)
    keyring.lock([project.record.id])
    await assert.rejects(protectedAudioInput(ref), /Unlock/)
    await assert.rejects(protectedAudioMetadata(ref), /Unlock/)
    assert.throws(() => protectedAudioPaths(`mmaudio:${APP_DOMAIN}:../outside`), /Invalid/)
    assert.equal(parseProtectedAudioRef(ref + '/extra'), null)
  } finally {
    keyring.lockAll()
    keyring.setKdf(null)
    await rm(dir, { recursive: true, force: true })
  }
})
