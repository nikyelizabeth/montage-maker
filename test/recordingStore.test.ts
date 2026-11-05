// Crash-safe recording store (DAW-C5): kill the writer process, recover exactly the flushed blocks; protected takes are encrypted
// on disk (during and after); damaged journal / tail are reported and the raw files kept.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { appendFileSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { RecordingStore, crc32, parseJournal, type Protection } from '../src/main/recordingStore'
import { EncryptedReader } from '../src/main/chunked'

const FRAMES = 256
const storeMod = path.join(process.cwd(), 'src', 'main', 'recordingStore.ts')
const child = path.join(process.cwd(), 'test', 'fixtures', 'recKillChild.mjs')

function runChild(root: string, key: Buffer | null, domain: string | null, blocks: number): Promise<{ id: string; kill: () => Promise<void> }> {
  return new Promise((resolve, reject) => {
    const p = spawn(process.execPath, ['--import', './test/ts-hooks.mjs', child, storeMod, root, key ? key.toString('hex') : '-', domain ?? '-', String(blocks)], { stdio: ['ignore', 'pipe', 'inherit'] })
    let out = ''
    p.on('error', reject)
    p.on('exit', () => reject(new Error(`child exited early: ${out}`)))
    p.stdout.on('data', (d) => {
      out += d
      if (out.includes('\n')) {
        p.removeAllListeners('exit')
        resolve({ id: out.trim(), kill: () => new Promise((r) => { p.once('exit', () => r()); p.kill() }) })
      }
    })
  })
}

const sample = (n: number, ch: number): number => (ch === 0 ? n : -n) / 1048576

function allFiles(dir: string): string[] {
  const out: string[] = []
  for (const n of readdirSync(dir)) {
    const f = path.join(dir, n)
    if (statSync(f).isDirectory()) out.push(...allFiles(f))
    else out.push(f)
  }
  return out
}

test('crc32 matches the standard check value', () => {
  assert.equal(crc32(Buffer.from('123456789')), 0xcbf43926)
})

test('killed writer: the recovered take holds exactly the flushed blocks, no repeats and no zero fill', async () => {
  const work = mkdtempSync(path.join(tmpdir(), 'mm-rec-'))
  try {
    const blocks = 40
    const c = await runChild(work, null, null, blocks)
    await c.kill()
    // A power cut mid-write: a torn record after the last flushed one.
    const file = path.join(work, c.id, 't0.mmrec')
    appendFileSync(file, Buffer.from([0xff, 0x03, 0x00, 0x00, 1, 2, 3, 4, 5]))
    const store = new RecordingStore(work, () => ({ protected: false }))
    const found = await store.scan()
    assert.equal(found.length, 1)
    assert.equal(found[0]!.journal?.state, 'recording')
    const t = found[0]!.tracks[0]!
    assert.equal(t.frames, blocks * FRAMES)
    assert.equal(t.records, blocks)
    assert.ok(t.damagedBytes > 0)
    const r = await store.readTrack(c.id, 0)
    assert.ok(r)
    assert.equal(r.samples.length, blocks * FRAMES * 2)
    for (let n = 0; n < blocks * FRAMES; n++) {
      assert.equal(r.samples[n * 2], sample(n, 0))
      assert.equal(r.samples[n * 2 + 1], sample(n, 1))
    }
    // Scanning never changes or deletes anything.
    assert.ok(existsSync(file))
  } finally {
    rmSync(work, { recursive: true, force: true })
  }
})

test('protected take: only encrypted bytes on disk during and after recording; recovery and keep need the key', async () => {
  const work = mkdtempSync(path.join(tmpdir(), 'mm-rec-'))
  try {
    const key = randomBytes(32)
    const domain = randomBytes(16).toString('hex')
    const root = path.join(work, 'recordings')
    const c = await runChild(root, key, domain, 20)
    // A known float pattern: sample n=1000 is 1000/1048576 in channel 0 and its negative in channel 1.
    const pattern = Buffer.alloc(8)
    pattern.writeFloatLE(sample(1000, 0), 0)
    pattern.writeFloatLE(sample(1000, 1), 4)
    const scanPlain = (): void => {
      for (const f of allFiles(work)) {
        if (f.endsWith('take.json')) continue
        assert.equal(readFileSync(f).includes(pattern), false, `plaintext audio found in ${f}`)
      }
    }
    scanPlain() // during: the child is still alive and holds the take open
    await c.kill()
    scanPlain()
    const prot: Protection = { protected: true, domain, key: () => key }
    const locked: Protection = { protected: true, domain, key: () => null }
    const lockedScan = await new RecordingStore(root, () => locked).scan()
    assert.equal(lockedScan[0]!.locked, true)
    assert.equal(await new RecordingStore(root, () => locked).readTrack(c.id, 0), null)
    const store = new RecordingStore(root, () => prot)
    const found = await store.scan()
    assert.equal(found[0]!.tracks[0]!.frames, 20 * FRAMES)
    assert.equal(found[0]!.locked, false)
    const dest = path.join(work, 'out')
    const files = await store.keep(c.id, dest)
    assert.equal(files.length, 1)
    scanPlain()
    const rd = await EncryptedReader.open(files[0]!, () => key)
    const wav = await rd.read(0, rd.size - 1)
    await rd.close()
    assert.equal(wav.includes(pattern), true) // the decrypted WAV does hold the audio
    assert.equal(wav.length, 58 + 20 * FRAMES * 8)
    // Kept: no longer offered; raw files still there until the user discards.
    assert.equal((await store.scan()).length, 0)
    await store.discard(c.id)
    assert.equal(existsSync(path.join(root, c.id)), false)
  } finally {
    rmSync(work, { recursive: true, force: true })
  }
})

test('writer refuses gaps, repeats, a locked profile and never writes plain files for a protected take', async () => {
  const work = mkdtempSync(path.join(tmpdir(), 'mm-rec-'))
  try {
    let key: Buffer | null = randomBytes(32)
    const domain = randomBytes(16).toString('hex')
    const store = new RecordingStore(work, () => ({ protected: true, domain, key: () => key }))
    const w = await store.begin({ sampleRate: 48000, channels: [2], startPosition: 5 })
    await w.write(0, 0, new Float32Array(8))
    await assert.rejects(w.write(0, 8, new Float32Array(3)), /whole frames/)
    await assert.rejects(w.write(0, 7, new Float32Array(4)), /in order/)
    await assert.rejects(w.write(0, 10, new Float32Array(4)), /in order/)
    key = null // profile locks mid-take
    await assert.rejects(w.write(0, 4, new Float32Array(4)), /locked/)
    assert.equal(w.framesWritten(0), 4)
    await w.abandon()
    const found = await new RecordingStore(work, () => ({ protected: true, domain, key: () => randomBytes(32) })).scan()
    assert.equal(found[0]!.tracks[0]!.frames, 0) // wrong key: nothing is decrypted, reported
    assert.ok(found[0]!.problems.length > 0)
    const locked = new RecordingStore(work, () => ({ protected: true, domain, key: () => null }))
    await assert.rejects(locked.begin({ sampleRate: 48000, channels: [1], startPosition: 0 }), /locked/)
  } finally {
    rmSync(work, { recursive: true, force: true })
  }
})

test('damaged journal: recovery reports it, keeps the raw file, and does not crash', async () => {
  const work = mkdtempSync(path.join(tmpdir(), 'mm-rec-'))
  try {
    const store = new RecordingStore(work, () => ({ protected: false }))
    const w = await store.begin({ sampleRate: 44100, channels: [1, 2], startPosition: 0 })
    await w.write(0, 0, new Float32Array([0.5, 0.25]))
    await w.write(1, 0, new Float32Array([0.5, 0.25]))
    await w.abandon()
    const dir = path.join(work, w.id)
    writeFileSync(path.join(dir, 'take.json'), '{"format":1,"id":')
    const rawBefore = readFileSync(path.join(dir, 't0.mmrec'))
    let found = await store.scan()
    assert.equal(found.length, 1)
    assert.equal(found[0]!.journal, null)
    assert.ok(found[0]!.problems.some((p) => /damaged/.test(p)))
    assert.deepEqual(found[0]!.tracks.map((t) => t.frames), [2, 1])
    assert.deepEqual(readFileSync(path.join(dir, 't0.mmrec')), rawBefore)
    // A flipped byte inside a record: that record and everything after it is reported, earlier data is kept.
    writeFileSync(path.join(dir, 'take.json'), 'not json at all')
    const f1 = path.join(dir, 't1.mmrec')
    const b = readFileSync(f1)
    b[b.length - 6] ^= 0xff
    writeFileSync(f1, b)
    found = await store.scan()
    assert.equal(found[0]!.tracks[1]!.frames, 0)
    assert.ok(found[0]!.tracks[1]!.damagedBytes > 0)
    // A header that is not ours is reported, not read.
    writeFileSync(path.join(dir, 't1.mmrec'), Buffer.from('garbage'))
    found = await store.scan()
    assert.ok(found[0]!.problems.some((p) => /Track 2/.test(p)))
    // The user keeps it anyway: audio is exported, the journal is rebuilt, the take is not offered again, raw files remain.
    const files = await store.keep(w.id, path.join(work, 'out'))
    assert.equal(files.length, 1)
    assert.equal((await store.scan()).length, 0)
    assert.ok(existsSync(path.join(dir, 't0.mmrec')))
  } finally {
    rmSync(work, { recursive: true, force: true })
  }
})

test('normal stop marks the take stopped (not offered); journal validation is strict', async () => {
  const work = mkdtempSync(path.join(tmpdir(), 'mm-rec-'))
  try {
    const store = new RecordingStore(work, () => ({ protected: false }))
    const w = await store.begin({ sampleRate: 48000, channels: [2], startPosition: 0 })
    await w.write(0, 0, new Float32Array(16))
    const j = await w.finish()
    assert.equal(j.state, 'stopped')
    assert.deepEqual(j.frames, [8])
    assert.equal((await store.scan()).length, 0)
    assert.equal(parseJournal(JSON.stringify(j), j.id)?.id, j.id)
    assert.equal(parseJournal(JSON.stringify({ ...j, channels: [9] }), j.id), null)
    assert.equal(parseJournal(JSON.stringify({ ...j, protected: true }), j.id), null)
    assert.equal(parseJournal(JSON.stringify(j), 'f'.repeat(32)), null)
  } finally {
    rmSync(work, { recursive: true, force: true })
  }
})
