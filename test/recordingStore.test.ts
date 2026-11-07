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

test('a session placement fallback is durable before capture and stays discoverable after normal finish/restart', async () => {
  const root=mkdtempSync(path.join(tmpdir(),'mm-unplaced-')),key=randomBytes(32),domain='de'.repeat(16)
  const scope:Protection={protected:true,domain,key:()=>key}
  try{
    const store=new RecordingStore(root,()=>scope)
    const writer=await store.begin({sampleRate:48000,channels:[1],startPosition:0,needsPlacement:true})
    const journal=path.join(root,writer.id,'take.json')
    assert.equal(JSON.parse(readFileSync(journal,'utf8')).needsPlacement,true)
    await writer.write(0,0,new Float32Array(32).fill(0.25));await writer.finish()
    const restarted=new RecordingStore(root,()=>scope),found=await restarted.scan()
    assert.equal(found.length,1);assert.equal(found[0].journal?.state,'stopped');assert.equal(found[0].journal?.needsPlacement,true)
    assert.equal(found[0].tracks[0].frames,32)
    const raw=readFileSync(path.join(root,writer.id,'t0.mmrec'))
    assert.equal(raw.includes(Buffer.from(new Float32Array(8).fill(0.25).buffer)),false)
    const payload=JSON.parse(readFileSync(journal,'utf8'));payload.futureField={keep:1};writeFileSync(journal,JSON.stringify(payload))
    await restarted.keep(writer.id,path.join(root,'recovered'))
    assert.equal((await restarted.scan()).length,0,'only explicit recovery resolution hides the fallback')
    assert.deepEqual(JSON.parse(readFileSync(journal,'utf8')).futureField,{keep:1})
    assert.deepEqual(readFileSync(path.join(root,writer.id,'t0.mmrec')),raw)
    assert.equal(parseJournal(JSON.stringify({...payload,needsPlacement:'yes'}),writer.id),null)
  }finally{
    key.fill(0);const resolved=path.resolve(root);assert.equal(path.dirname(resolved).toLowerCase(),path.resolve(tmpdir()).toLowerCase());assert.ok(path.basename(resolved).startsWith('mm-unplaced-'));rmSync(resolved,{recursive:true,force:true})
  }
})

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

// DAW-C11: take marks and per-take WAV export.
const dataOf = (wav: Buffer): Float32Array => {
  const at = wav.indexOf(Buffer.from('data'))
  const size = wav.readUInt32LE(at + 4)
  assert.equal(at + 8 + size, wav.length)
  return new Float32Array(wav.buffer.slice(wav.byteOffset + at + 8, wav.byteOffset + at + 8 + size))
}

test('take marks: a stopped take is split into one WAV per take, exact, even when a block spans a boundary', async () => {
  const work = mkdtempSync(path.join(tmpdir(), 'mm-rec-'))
  try {
    const store = new RecordingStore(work, () => ({ protected: false }))
    const w = await store.begin({ sampleRate: 48000, channels: [2, 1], startPosition: 0 })
    const stereo = new Float32Array(300 * 2).map((_, i) => i / 1024)
    w.addMark(0, { startFrame: 0, timelinePos: 1000, cycle: 0 })
    w.addMark(0, { startFrame: 100, timelinePos: 1000, cycle: 1 }) // inside the first block
    w.addMark(0, { startFrame: 250, timelinePos: 1000, cycle: 2 })
    await w.write(0, 0, stereo.subarray(0, 180 * 2)) // frames 0..179 (spans the 100 boundary)
    await w.write(0, 180, stereo.subarray(180 * 2)) // frames 180..299 (spans the 250 boundary)
    await w.write(1, 0, new Float32Array([0.25, 0.5])) // second track, no marks: one take at the start position
    const j = await w.finish()
    assert.equal(j.takes?.[0]?.length, 3)
    assert.equal(parseJournal(JSON.stringify(j), j.id)?.takes?.[0]?.[1]?.startFrame, 100)
    const files = await store.exportTakes(j.id, path.join(work, 'media'))
    const t0 = files.filter((f) => f.track === 0)
    assert.deepEqual(t0.map((f) => [f.frames, f.timelinePos, f.cycle]), [[100, 1000, 0], [150, 1000, 1], [50, 1000, 2]])
    assert.deepEqual(dataOf(readFileSync(t0[0]!.file)), stereo.subarray(0, 200))
    assert.deepEqual(dataOf(readFileSync(t0[1]!.file)), stereo.subarray(200, 500))
    assert.deepEqual(dataOf(readFileSync(t0[2]!.file)), stereo.subarray(500))
    const t1 = files.filter((f) => f.track === 1)
    assert.equal(t1.length, 1)
    assert.equal(t1[0]!.channels, 1)
    assert.deepEqual(dataOf(readFileSync(t1[0]!.file)), new Float32Array([0.25, 0.5]))
    assert.equal(readdirSync(path.join(work, 'media')).some((n) => n.endsWith('.part')), false, 'no half-written files are left')
    // Bad marks in a journal are refused.
    assert.equal(parseJournal(JSON.stringify({ ...j, takes: [[{ startFrame: -1, timelinePos: 0, cycle: 0 }], []] }), j.id), null)
    assert.equal(parseJournal(JSON.stringify({ ...j, takes: [[]] }), j.id), null)
  } finally {
    rmSync(work, { recursive: true, force: true })
  }
})

test('take marks: an unfinished or protected take is never turned into plain files', async () => {
  const work = mkdtempSync(path.join(tmpdir(), 'mm-rec-'))
  try {
    const open = new RecordingStore(work, () => ({ protected: false }))
    const a = await open.begin({ sampleRate: 48000, channels: [1], startPosition: 0 })
    await a.write(0, 0, new Float32Array(8))
    await a.abandon() // crashed take: journal still says recording
    await assert.rejects(open.exportTakes(a.id, path.join(work, 'media')), /did not finish/)
    const key = randomBytes(32)
    const domain = randomBytes(16).toString('hex')
    const prot = new RecordingStore(work, (): Protection => ({ protected: true, domain, key: () => key }))
    const b = await prot.begin({ sampleRate: 48000, channels: [1], startPosition: 0 })
    await b.write(0, 0, new Float32Array(8))
    await b.finish()
    await assert.rejects(prot.exportTakes(b.id, path.join(work, 'media')), /protected profile/)
    assert.equal(existsSync(path.join(work, 'media')), false)
  } finally {
    rmSync(work, { recursive: true, force: true })
  }
})

test('DAW-CARRY-1b: a protected take is exported as opaque encrypted refs (no plaintext on disk) and a lock mid-export leaves nothing', async () => {
  const work = mkdtempSync(path.join(tmpdir(), 'mm-rec-prot-'))
  try {
    const key = randomBytes(32)
    const domain = randomBytes(16).toString('hex')
    let unlocked = true
    const slices = (d: string, id: string): { ref: string; file: string; metadata: string } => ({ ref: `mmaudio:${d}:${id}`, file: path.join(work, 'store', `${id}.mmenc`), metadata: path.join(work, 'store', `${id}.meta.mmenc`) })
    const registered: string[] = []
    const store = new RecordingStore(work, (): Protection => ({ protected: true, domain, key: () => (unlocked ? key : null) }), (d) => (d === domain && unlocked ? key : null), async (_d, f) => void registered.push(f), slices)
    const w = await store.begin({ sampleRate: 48000, channels: [1], startPosition: 0 })
    w.addMark(0, { startFrame: 0, timelinePos: 500, cycle: 0 })
    w.addMark(0, { startFrame: 40, timelinePos: 500, cycle: 1 })
    const pcm = new Float32Array(100).map((_, i) => 0.125 + i / 1000)
    await w.write(0, 0, pcm)
    const j = await w.finish()
    const files = await store.exportTakes(j.id, path.join(work, 'media'))
    assert.deepEqual(files.map((f) => f.frames), [40, 60])
    assert.ok(files.every((f) => /^mmaudio:[0-9a-f]{32}:[0-9a-f]{64}$/.test(f.file)), 'only opaque refs leave the store')
    assert.equal(existsSync(path.join(work, 'media')), false, 'no plain media folder is made')
    const id = files[0]!.file.split(':')[2]!
    const sealed = readFileSync(path.join(work, 'store', `${id}.mmenc`))
    assert.equal(sealed.includes(Buffer.from(pcm.subarray(0, 8).buffer)), false, 'the slice is encrypted')
    assert.equal(allFiles(work).some((f) => f.endsWith('.part')), false)
    assert.equal(registered.length, 2)
    // Locking while the next export runs: nothing is kept, the journal stays `stopped`, and a retry after unlocking works.
    unlocked = false
    await assert.rejects(store.exportTakes(j.id, path.join(work, 'media')), /locked/)
    unlocked = true
    const again = await store.exportTakes(j.id, path.join(work, 'media'))
    assert.deepEqual(again.map((f) => f.file), files.map((f) => f.file), 'a retry converges on the same refs')
    assert.equal(JSON.parse(readFileSync(path.join(work, j.id, 'take.json'), 'utf8')).state, 'stopped')
  } finally {
    rmSync(work, { recursive: true, force: true })
  }
})

test('rebuilding a missing protected take journal preserves its domain and seals recovered audio', async () => {
  const work = mkdtempSync(path.join(tmpdir(), 'mm-rec-rebuild-'))
  try {
    const key = randomBytes(32)
    const domain = randomBytes(16).toString('hex')
    let unlocked = true
    const store = new RecordingStore(work, () => ({ protected: true, domain, key: () => unlocked ? key : null }))
    const take = await store.begin({ sampleRate: 48000, channels: [1], startPosition: 0 })
    await take.write(0, 0, new Float32Array([0.25, 0.5]))
    await take.abandon()
    const journal = path.join(work, take.id, 'take.json')
    rmSync(journal)
    const dest = path.join(work, 'out')
    unlocked = false
    assert.equal((await store.scan())[0]?.locked, true)
    await assert.rejects(store.keep(take.id, dest), /profile key/)
    assert.equal(existsSync(dest), false)
    unlocked = true
    const [file] = await store.keep(take.id, dest)
    assert.ok(file)
    assert.notEqual(readFileSync(file).subarray(0, 4).toString(), 'RIFF')
    const rebuilt = parseJournal(readFileSync(journal, 'utf8'), take.id)
    assert.equal(rebuilt?.protected, true)
    assert.equal(rebuilt?.domain, domain)
    assert.deepEqual(Array.from((await store.readTrack(take.id, 0))!.samples), [0.25, 0.5])
  } finally {
    rmSync(work, { recursive: true, force: true })
  }
})

test('recovery selects the take journal domain after the active project changes', async () => {
  const work = mkdtempSync(path.join(tmpdir(), 'mm-rec-domains-'))
  try {
    const first = randomBytes(16).toString('hex')
    const second = randomBytes(16).toString('hex')
    const keys = new Map([[first, randomBytes(32)], [second, randomBytes(32)]])
    let active = first
    const store = new RecordingStore(work, () => ({ protected: true, domain: active, key: () => keys.get(active) ?? null }), (domain) => keys.get(domain) ?? null)
    const take = await store.begin({ sampleRate: 48000, channels: [1], startPosition: 0 })
    await take.write(0, 0, new Float32Array([0.125, -0.5]))
    await take.abandon()
    active = second
    assert.deepEqual(Array.from((await store.readTrack(take.id, 0))!.samples), [0.125, -0.5])
    const [file] = await store.keep(take.id, path.join(work, 'out'))
    const reader = await EncryptedReader.open(file!, (domain) => domain.toString('hex') === first ? keys.get(first)! : null)
    assert.equal(reader.domain, first)
    await reader.close()
    keys.delete(first)
    await assert.rejects(store.keep(take.id, path.join(work, 'locked-out')), /locked/)
    assert.equal(existsSync(path.join(work, 'locked-out')), false)
  } finally { rmSync(work, { recursive: true, force: true }) }
})

test('recovering an old plain take after enabling profile protection writes only encrypted output', async () => {
  const work = mkdtempSync(path.join(tmpdir(), 'mm-rec-plain-to-protected-'))
  try {
    const key = randomBytes(32)
    const domain = randomBytes(16).toString('hex')
    let protectedProfile = false
    const store = new RecordingStore(work, () => protectedProfile ? { protected: true, domain, key: () => key } : { protected: false })
    const writer = await store.begin({ sampleRate: 48000, channels: [1], startPosition: 0 })
    await writer.write(0, 0, new Float32Array([0.25, -0.125]))
    await writer.abandon()
    protectedProfile = true
    const [file] = await store.keep(writer.id, path.join(work, 'out'))
    assert.ok(file!.endsWith('.wav.mmenc'))
    assert.notEqual(readFileSync(file!).subarray(0, 4).toString(), 'RIFF')
    const reader = await EncryptedReader.open(file!, (id) => id.toString('hex') === domain ? key : null)
    assert.equal((await reader.read(0, 3)).toString(), 'RIFF')
    await reader.close()
  } finally { rmSync(work, { recursive: true, force: true }) }
})
