import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { mkdtemp, mkdir, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { keyring } from '../src/main/keyring'
import { setDataDir } from '../src/main/platform'
import { domainOwnsAudio, registerProtectedAudioOutput, unregisterProtectedAudioOutput } from '../src/main/audioProtectionMigration'
import { sweepDerivedAudio } from '../src/main/derivedAudioSweep'

async function fixture(): Promise<{ dir: string; derived: string }> {
  const dir = await mkdtemp(path.join(tmpdir(), 'mm-sweep-'))
  const derived = path.join(dir, 'derived-audio', 'p1')
  await mkdir(derived, { recursive: true })
  return { dir, derived }
}

test('sweep removes only unreferenced own files; part files wait for idle jobs; foreign files stay', async () => {
  const { dir, derived } = await fixture()
  try {
    for (const n of ['keep.wav', 'orphan.wav', 'orphan2.wav.mmenc', 'x.wav.part', 'notes.txt', 'My Song.wav']) await writeFile(path.join(derived, n), randomBytes(16))
    const forgotten: string[] = []
    const busy = await sweepDerivedAudio({ dir: derived, referenced: [path.join(derived, 'KEEP.wav')], jobRunning: true, forget: async (f) => { forgotten.push(f) } })
    assert.deepEqual(busy.removed.map((f) => path.basename(f)).sort(), ['orphan.wav', 'orphan2.wav.mmenc'])
    assert.deepEqual(forgotten.map((f) => path.basename(f)), ['orphan2.wav.mmenc'])
    assert.deepEqual((await readdir(derived)).sort(), ['My Song.wav', 'keep.wav', 'notes.txt', 'x.wav.part'])
    const idle = await sweepDerivedAudio({ dir: derived, referenced: [path.join(derived, 'keep.wav')], jobRunning: false })
    assert.deepEqual(idle.removed.map((f) => path.basename(f)), ['x.wav.part'])
  } finally { await rm(dir, { recursive: true, force: true }) }
})

test('partsOnly removes stale part files and never a finished file, even if unreferenced', async () => {
  const { dir, derived } = await fixture()
  try {
    for (const n of ['done.wav', 'done2.wav.mmenc', 'a.wav.part', 'b.wav.mmenc.part']) await writeFile(path.join(derived, n), randomBytes(16))
    const busy = await sweepDerivedAudio({ dir: derived, referenced: [], jobRunning: true, partsOnly: true })
    assert.deepEqual(busy.removed, [])
    const idle = await sweepDerivedAudio({ dir: derived, referenced: [], jobRunning: false, partsOnly: true })
    assert.deepEqual(idle.removed.map((f) => path.basename(f)).sort(), ['a.wav.part', 'b.wav.mmenc.part'])
    assert.deepEqual((await readdir(derived)).sort(), ['done.wav', 'done2.wav.mmenc'])
  } finally { await rm(dir, { recursive: true, force: true }) }
})

test('sweep deletes nothing when a sharing project could not be read, or the folder is missing', async () => {
  const { dir, derived } = await fixture()
  try {
    await writeFile(path.join(derived, 'a.wav'), randomBytes(16))
    assert.deepEqual(await sweepDerivedAudio({ dir: derived, referenced: null, jobRunning: false }), { removed: [], kept: [] })
    assert.deepEqual(await readdir(derived), ['a.wav'])
    assert.deepEqual(await sweepDerivedAudio({ dir: path.join(dir, 'nope'), referenced: [], jobRunning: false }), { removed: [], kept: [] })
  } finally { await rm(dir, { recursive: true, force: true }) }
})

test('a swept protected output is unregistered so the domain stops owning audio', async () => {
  const { dir, derived } = await fixture()
  setDataDir(dir)
  keyring.setKdf({ N: 1024, r: 8, p: 1 })
  try {
    const domain = (await keyring.create('project', 'test')).record.id
    const file = path.join(derived, 'o1.wav.mmenc')
    await registerProtectedAudioOutput(domain, file)
    await writeFile(file, randomBytes(64))
    assert.equal(await domainOwnsAudio(domain), true)
    await sweepDerivedAudio({ dir: derived, referenced: [], jobRunning: false, forget: (f) => unregisterProtectedAudioOutput(domain, f) })
    assert.equal(await domainOwnsAudio(domain), false)
  } finally {
    keyring.lockAll(); keyring.setKdf(null)
    await rm(dir, { recursive: true, force: true })
  }
})
