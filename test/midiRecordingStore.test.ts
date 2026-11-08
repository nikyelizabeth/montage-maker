import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm, readFile, writeFile, stat, type FileHandle } from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { MidiRecordingJournal, recoverMidiJournal, midiJournalPath, type MidiJournalContext, type MidiJournalProtection } from '../src/main/midiRecordingStore'
const id = 'ab'.repeat(16), domain = 'cd'.repeat(16), key = Buffer.alloc(32, 7)
const context = (): MidiJournalContext => ({ formatVersion: 1, projectToken: 'project-secret-token', sampleRate: 48000, tempo: { tempo: [{ tick: 0, bpm: 120 }], sig: [{ bar: 1, num: 4, den: 4 }] }, outputStartSample: 0, projectStartSample: 24000, routes: [{ inputId: 'PRIVATE-MIDI-DEVICE-MARKER', trackId: 'keys' }], futureContext: { retain: 'PRIVATE-CONTEXT-MARKER' } })
const packet = (sample = 0) => ({ sample, inputId: 'PRIVATE-MIDI-DEVICE-MARKER', bytes: [0x90, 60, 100] })
const plain: MidiJournalProtection = { protected: false }
const sealed = (): MidiJournalProtection => ({ protected: true, domain, key: () => key })
async function isolated(run: (root: string) => Promise<void>): Promise<void> {
  const root = await mkdtemp(path.join(os.tmpdir(), 'mm-midi-journal-'))
  try { await run(root) } finally {
    const resolved = path.resolve(root)
    assert.equal(path.dirname(resolved).toLowerCase(), path.resolve(os.tmpdir()).toLowerCase())
    assert.ok(path.basename(resolved).startsWith('mm-midi-journal-'))
    await rm(resolved, { recursive: true, force: true })
  }
}
function frames(bytes: Buffer): Buffer[] {
  const out: Buffer[] = []
  for (let at = 41; at < bytes.length;) { const n = bytes.readUInt32LE(at) + 36; out.push(bytes.subarray(at, at + n)); at += n }
  return out
}

test('plain and encrypted journals durably serialize batches, passes and interrupted completion', async () => {
  for (const scope of [plain, sealed()]) await isolated(async root => {
    const ctx = context(), j = await MidiRecordingJournal.create(root, id, scope, ctx)
    const p = packet(), one = j.append({ type: 'packets', packets: [p] })
    p.bytes[1] = 99
    const two = j.append({ type: 'pass', outputSample: 24000, projectSample: 0, pass: 1 })
    const three = j.append({ type: 'packets', packets: [packet(25000)] })
    const end = j.append({ type: 'end', outputSample: 48000, reason: 'overflow' })
    assert.deepEqual((await Promise.all([one, two, three, end])).map(a => a.sequence), [1, 2, 3, 4])
    await j.close(); await j.close()
    const recovered = await recoverMidiJournal(root, id, scope)
    assert.equal(recovered.complete, true, 'end record is fully stored')
    assert.equal(recovered.interrupted, true, 'stored end is not a clean recording claim')
    assert.equal(recovered.endReason, 'overflow'); assert.equal(recovered.packetCount, 2)
    assert.deepEqual(recovered.context, ctx)
    const record = recovered.records[1]
    assert.ok(record.type === 'packets'); assert.equal(record.packets[0].bytes[1], 60)
    assert.equal(recovered.verifiedBytes, (await stat(midiJournalPath(root, id))).size)
    await assert.rejects(j.append({ type: 'packets', packets: [packet()] }), /closed|failed/)
  })
})

test('journal context accepts 176.4 and 192 kHz, round-trips them durably (plain and encrypted), and refuses unsupported rates', async () => {
  for (const sampleRate of [176400, 192000]) {
    for (const scope of [plain, sealed()]) await isolated(async root => {
      const ctx = { ...context(), sampleRate, projectStartSample: sampleRate / 2 }
      const j = await MidiRecordingJournal.create(root, id, scope, ctx)
      await j.append({ type: 'packets', packets: [packet(sampleRate - 1)] })
      await j.append({ type: 'end', outputSample: sampleRate, reason: 'stop' })
      await j.close()
      const r = await recoverMidiJournal(root, id, scope)
      assert.equal(r.context?.sampleRate, sampleRate); assert.equal(r.packetCount, 1); assert.equal(r.complete, true)
    })
  }
  for (const bad of [384000, 47999, 0, '192000']) await isolated(async root => {
    await assert.rejects(MidiRecordingJournal.create(root, id, plain, { ...context(), sampleRate: bad as number }), /clock|Invalid/)
  })
})

test('protected journal has no plaintext context/device marker and missing/wrong scope cannot read it', async () => {
  await isolated(async root => {
    const j = await MidiRecordingJournal.create(root, id, sealed(), context())
    await j.append({ type: 'packets', packets: [packet()] }); await j.close()
    const bytes = await readFile(midiJournalPath(root, id))
    for (const marker of ['PRIVATE-MIDI-DEVICE-MARKER', 'PRIVATE-CONTEXT-MARKER', 'project-secret-token', '"tempo"', '"packets"']) assert.equal(bytes.includes(Buffer.from(marker)), false, marker)
    const locked = await recoverMidiJournal(root, id, { protected: true, domain, key: () => null })
    assert.equal(locked.locked, true); assert.equal(locked.context, null); assert.deepEqual(locked.records, [])
    for (const scope of [plain, { protected: true, domain: 'ee'.repeat(16), key: () => key } as MidiJournalProtection, { protected: true, domain, key: () => Buffer.alloc(32, 8) } as MidiJournalProtection]) {
      const r = await recoverMidiJournal(root, id, scope)
      assert.equal(r.complete, false); assert.equal(r.context, null); assert.deepEqual(r.records, [])
    }
    assert.deepEqual(await readFile(midiJournalPath(root, id)), bytes)
  })
})

test('key revocation refuses new appends and clears recovery data if authority changes during reads', async () => {
  await isolated(async root => {
    let unlocked = true
    const scope: MidiJournalProtection = { protected: true, domain, key: () => unlocked ? key : null }
    const j = await MidiRecordingJournal.create(root, id, scope, context())
    await j.append({ type: 'packets', packets: [packet()] })
    const before = await readFile(midiJournalPath(root, id)); unlocked = false
    await assert.rejects(j.append({ type: 'end', outputSample: 1, reason: 'stop' }), /Unlock/)
    await j.close(); assert.deepEqual(await readFile(midiJournalPath(root, id)), before)
    let calls = 0
    const revoked = await recoverMidiJournal(root, id, { protected: true, domain, key: () => ++calls <= 2 ? key : null })
    assert.equal(revoked.locked, true); assert.equal(revoked.context, null); assert.deepEqual(revoked.records, [])
  })
})

test('truncated last writes recover only the verified prefix, retain original bytes and never invent completion', async () => {
  await isolated(async root => {
    const j = await MidiRecordingJournal.create(root, id, sealed(), context())
    await j.append({ type: 'packets', packets: [packet()] })
    await j.append({ type: 'end', outputSample: 24000, reason: 'stop' }); await j.close()
    const full = await readFile(midiJournalPath(root, id)), chunks = frames(full)
    const boundary = 41 + chunks[0].length + chunks[1].length
    for (const cut of [boundary, boundary + 1, boundary + 4, full.length - 1]) {
      const damaged = full.subarray(0, cut)
      await writeFile(midiJournalPath(root, id), damaged)
      const r = await recoverMidiJournal(root, id, sealed())
      assert.equal(r.complete, false); assert.equal(r.packetCount, 1)
      assert.equal(r.verifiedBytes, boundary); assert.ok(r.problem)
      assert.deepEqual(await readFile(midiJournalPath(root, id)), damaged)
    }
  })
})

test('tampering and reordered valid encrypted records cannot pass identity/sequence authentication', async () => {
  await isolated(async root => {
    const j = await MidiRecordingJournal.create(root, id, sealed(), context())
    await j.append({ type: 'packets', packets: [packet(10)] })
    await j.append({ type: 'packets', packets: [packet(20)] }); await j.close()
    const raw = await readFile(midiJournalPath(root, id)), chunks = frames(raw)
    const changed = Buffer.from(raw); changed[41 + chunks[0].length + 30] ^= 1
    for (const bytes of [changed, Buffer.concat([raw.subarray(0, 41), chunks[0], chunks[2], chunks[1]])]) {
      await writeFile(midiJournalPath(root, id), bytes)
      const r = await recoverMidiJournal(root, id, sealed())
      assert.equal(r.complete, false); assert.equal(r.packetCount, 0); assert.equal(r.records.length, 1)
      assert.deepEqual(await readFile(midiJournalPath(root, id)), bytes)
    }
  })
})

test('unknown future versions are refused and malformed/rerouted/out-of-order appends do not change the journal', async () => {
  await isolated(async root => {
    const j = await MidiRecordingJournal.create(root, id, plain, context())
    await j.append({ type: 'packets', packets: [packet(10)] })
    const before = await readFile(midiJournalPath(root, id))
    await assert.rejects(j.append({ type: 'packets', packets: [packet(9)] }), /order/)
    await assert.rejects(j.append({ type: 'packets', packets: [{ ...packet(20), inputId: 'not-routed' }] }), /unrouted/)
    await assert.rejects(j.append({ type: 'packets', packets: [packet(20), { ...packet(21), bytes: [0xf8] }] }), /Unsupported/)
    assert.deepEqual(await readFile(midiJournalPath(root, id)), before); await j.close()
    const parts = frames(before), header = before.subarray(0, 41)
    const payload = JSON.parse(parts[0].subarray(4, parts[0].length - 32).toString('utf8')); payload.formatVersion = 2
    const body = Buffer.from(JSON.stringify(payload)), length = Buffer.alloc(4); length.writeUInt32LE(body.length)
    const future = Buffer.concat([header, length, body, createHash('sha256').update(Buffer.concat([header, body])).digest()])
    await writeFile(midiJournalPath(root, id), future)
    const r = await recoverMidiJournal(root, id, plain)
    assert.equal(r.complete, false); assert.equal(r.context, null); assert.equal(r.records.length, 0)
    assert.deepEqual(await readFile(midiJournalPath(root, id)), future)
  })
})

test('actual child-process death preserves acknowledged encrypted packets without a clean-end record', async () => {
  await isolated(async root => {
    const script = `import {MidiRecordingJournal} from './src/main/midiRecordingStore.ts'; const j=await MidiRecordingJournal.create(process.argv[1],${JSON.stringify(id)},{protected:true,domain:${JSON.stringify(domain)},key:()=>Buffer.alloc(32,7)},${JSON.stringify(context())}); await j.append({type:'packets',packets:[${JSON.stringify(packet(100))}]});console.log('DURABLE');setInterval(()=>{},1000);`
    const child = spawn(process.execPath, ['--import', './test/ts-hooks.mjs', '--input-type=module', '-e', script, root], { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true })
    await new Promise<void>((resolve, reject) => {
      let ready = false, output = '', errors = ''
      const timeout = setTimeout(() => { child.kill('SIGKILL'); reject(new Error('MIDI child durability acknowledgement timed out')) }, 15000)
      child.stdout.on('data', data => { output += data; if (output.includes('DURABLE')) { ready = true; child.kill('SIGKILL') } })
      child.stderr.on('data', data => { errors += data })
      child.on('error', error => { clearTimeout(timeout); reject(error) })
      child.on('exit', () => { clearTimeout(timeout); if (ready) resolve(); else reject(new Error(errors || 'MIDI child exited before durable acknowledgement')) })
    })
    const result = await recoverMidiJournal(root, id, sealed())
    assert.equal(result.packetCount, 1); assert.equal(result.complete, false); assert.equal(result.interrupted, true)
    assert.ok(result.context); assert.equal(result.records[1].type, 'packets')
    const bytes = await readFile(midiJournalPath(root, id))
    assert.equal(bytes.includes(Buffer.from('PRIVATE-MIDI-DEVICE-MARKER')), false)
  })
})

test('injected disk-full after a partial real write rejects acknowledgement and poisons subsequent writes', async () => {
  await isolated(async root => {
    const j = await MidiRecordingJournal.create(root, id, sealed(), context())
    const handle = (j as unknown as { file: FileHandle }).file
    const original = handle.write.bind(handle)
    // Fault injection affects only this isolated handle; no real disk filling or global fs monkeypatch.
    handle.write = (async (buffer: Buffer, offset: number, length: number, position: number | null) => {
      await original(buffer, offset, Math.min(10, length), position)
      throw Object.assign(new Error('simulated disk full'), { code: 'ENOSPC' })
    }) as unknown as FileHandle['write']
    await assert.rejects(j.append({ type: 'packets', packets: [packet()] }), /write failed/)
    await assert.rejects(j.append({ type: 'end', outputSample: 100, reason: 'stop' }), /closed|failed/)
    await assert.rejects(j.close(), /write failed/)
    const before = await readFile(midiJournalPath(root, id)), r = await recoverMidiJournal(root, id, sealed())
    assert.ok(r.context); assert.equal(r.packetCount, 0); assert.equal(r.complete, false)
    assert.equal(r.records.length, 1); assert.deepEqual(await readFile(midiJournalPath(root, id)), before)
  })
})

test('a valid encrypted record copied from another take in the same key domain is refused', async () => {
  await isolated(async root => {
    const other = 'ef'.repeat(16)
    const one = await MidiRecordingJournal.create(root, id, sealed(), context()); await one.close()
    const two = await MidiRecordingJournal.create(root, other, sealed(), context()); await two.close()
    const a = await readFile(midiJournalPath(root, id)), b = frames(await readFile(midiJournalPath(root, other)))[0]
    const header = a.subarray(0, 41), body = b.subarray(4, b.length - 32), length = Buffer.alloc(4); length.writeUInt32LE(body.length)
    const substituted = Buffer.concat([header, length, body, createHash('sha256').update(Buffer.concat([header, body])).digest()])
    await writeFile(midiJournalPath(root, id), substituted)
    const r = await recoverMidiJournal(root, id, sealed())
    assert.equal(r.context, null); assert.equal(r.records.length, 0); assert.equal(r.complete, false)
    assert.deepEqual(await readFile(midiJournalPath(root, id)), substituted)
  })
})

test('journal lease identity prevents duplicate persistence and detects a skipped native batch', async () => {
  await isolated(async root => {
    const j = await MidiRecordingJournal.create(root, id, sealed(), context())
    const lease = { inputId: packet().inputId, id: 4 }
    await j.append({ type: 'packets', packets: [packet(1)], lease })
    const before = await readFile(midiJournalPath(root, id))
    await assert.rejects(j.append({ type: 'packets', packets: [packet(2)], lease }), /Duplicate|skipped/)
    await assert.rejects(j.append({ type: 'packets', packets: [packet(2)], lease: { ...lease, id: 6 } }), /Duplicate|skipped/)
    assert.deepEqual(await readFile(midiJournalPath(root, id)), before)
    await j.append({ type: 'packets', packets: [packet(2)], lease: { ...lease, id: 5 } })
    await j.close()
    const r = await recoverMidiJournal(root, id, sealed())
    assert.equal(r.packetCount, 2)
    assert.deepEqual(r.records.filter(r => r.type === 'packets').map(r => r.type === 'packets' ? r.lease?.id : 0), [4, 5])
  })
})

test('independent input drains may interleave while each input order and final cutoff remain validated', async () => {
  await isolated(async root => {
    const ctx = context(); ctx.routes.push({ inputId: 'second', trackId: 'keys-2' })
    const j = await MidiRecordingJournal.create(root, id, sealed(), ctx)
    await j.append({ type: 'packets', packets: [packet(100), packet(200)], lease: { inputId: packet().inputId, id: 1 } })
    await j.append({ type: 'packets', packets: [{ ...packet(50), inputId: 'second' }, { ...packet(150), inputId: 'second' }], lease: { inputId: 'second', id: 1 } })
    await assert.rejects(j.append({ type: 'packets', packets: [{ ...packet(149), inputId: 'second' }] }), /order/)
    await assert.rejects(j.append({ type: 'end', outputSample: 151, reason: 'stop' }), /Invalid.*end/)
    await j.append({ type: 'pass', outputSample: 200, projectSample: 0, pass: 1 })
    await assert.rejects(j.append({ type: 'packets', packets: [{ ...packet(199), inputId: 'second' }] }), /order/)
    await j.append({ type: 'end', outputSample: 200, reason: 'stop' }); await j.close()
    const r = await recoverMidiJournal(root, id, sealed())
    assert.equal(r.packetCount, 4); assert.equal(r.complete, true); assert.equal(r.interrupted, false)
  })
})
