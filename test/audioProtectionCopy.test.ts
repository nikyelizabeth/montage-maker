import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { copyAndSwitchAudio } from '../src/main/audioProtectionCopy'

test('a verified audio copy survives interruption before reference switch and keeps the original', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'mm-copy-switch-'))
  try {
    const source = path.join(dir, 'take.wav')
    const destination = path.join(dir, 'take.mmenc')
    const domain = randomBytes(16).toString('hex')
    const secret = randomBytes(32)
    const audio = randomBytes(4096)
    await writeFile(source, audio)
    const options = { source, destination, domain, key: () => secret }
    await assert.rejects(copyAndSwitchAudio({
      ...options,
      switchReferences: async () => { throw new Error('Interrupted reference update') }
    }), /Interrupted reference update/)
    const copy = await readFile(destination)
    assert.equal(copy.includes(audio), false)
    assert.equal(JSON.parse(await readFile(destination + '.migration.json', 'utf8')).state, 'verified')
    await assert.rejects(copyAndSwitchAudio({
      ...options,
      key: () => null,
      switchReferences: async () => assert.fail('Must be unlocked to switch')
    }), /Unlock/)
    await writeFile(source, Buffer.from('changed'))
    await assert.rejects(copyAndSwitchAudio({
      ...options,
      switchReferences: async () => assert.fail('Changed originals must not switch')
    }), /changed/)
    await writeFile(source, audio)
    let switched = 0
    const resume = { ...options, switchReferences: async () => { switched++ } }
    await copyAndSwitchAudio(resume)
    await copyAndSwitchAudio(resume)
    assert.equal(switched, 1)
    assert.deepEqual(await readFile(source), audio)
    assert.deepEqual(await readFile(destination), copy)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

for (const crash of ['pending', 'encrypted', 'verified', 'switched']) {
  test(`derived audio resumes after durable ${crash} checkpoint without deleting its original`, async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'mm-audio-copy-state-'))
    try {
      const source = path.join(dir, 'source.wav')
      const destination = path.join(dir, 'copy.mmenc')
      const bytes = randomBytes(1024)
      await writeFile(source, bytes)
      const key = randomBytes(32)
      let switches = 0
      const options = { source, destination, domain: randomBytes(16).toString('hex'), key: () => key, switchReferences: async () => { switches++ } }
      await assert.rejects(copyAndSwitchAudio({ ...options, afterState: (state) => { if (state === crash) throw new Error('Power cut') } }), /Power cut/)
      await copyAndSwitchAudio(options)
      assert.equal(switches, 1)
      assert.deepEqual(await readFile(source), bytes)
      assert.equal(JSON.parse(await readFile(destination + '.migration.json', 'utf8')).state, 'switched')
    } finally { await rm(dir, { recursive: true, force: true }) }
  })
}
