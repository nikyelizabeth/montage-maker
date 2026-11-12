import test from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import { PROTECTED_MIDI_EXPORT_REFUSAL, readSmfFile, writeSmfFile, type MidiFs } from '../src/main/midiFileIo'
import { SMF_CAPS, writeSmf, type SmfData } from '../src/shared/music/smf'

const abs = (n: string): string => path.resolve(path.sep, 'tmp', n)
const data: SmfData = { tempo: [{ tick: 0, bpm: 120 }], sig: [], tracks: [{ name: 'A', notes: [{ tick: 0, duration: 480, channel: 0, pitch: 60, velocity: 90 }], events: [] }] }

function memFs(files: Record<string, Uint8Array | number>): MidiFs & { reads: string[]; written: Map<string, Uint8Array> } {
  const reads: string[] = []
  const written = new Map<string, Uint8Array>()
  return {
    reads, written,
    stat: async (p) => { const f = files[p]; if (f === undefined) throw new Error('ENOENT'); return { size: typeof f === 'number' ? f : f.length, isFile: () => true } },
    readFile: async (p) => { reads.push(p); const f = files[p]; if (typeof f === 'number' || f === undefined) throw new Error('no'); return f },
    writeFile: async (p, b) => { written.set(p, b) },
    rename: async (a, b) => { const v = written.get(a); if (!v) throw new Error('missing'); written.delete(a); written.set(b, v) },
    rm: async (p) => { written.delete(p) },
  }
}

test('size cap is checked before the file is read', async () => {
  const big = abs('big.mid')
  const fs = memFs({ [big]: SMF_CAPS.bytes + 1 })
  const r = await readSmfFile(big, fs)
  assert.equal(r.ok, false)
  assert.match(r.ok ? '' : r.error, /larger than the 16 MB limit/)
  assert.deepEqual(fs.reads, [], 'readFile must not run for an oversized file')
})

test('reads a valid file; refuses wrong extension, relative path and garbage with a message', async () => {
  const good = abs('a.mid')
  const fs = memFs({ [good]: writeSmf(data).bytes, [abs('b.txt')]: new Uint8Array(20), [abs('c.mid')]: new Uint8Array(40) })
  const r = await readSmfFile(good, fs)
  assert.ok(r.ok && r.imp.tracks.some((t) => t.name === 'A') && r.name === 'a.mid')
  assert.equal((await readSmfFile(abs('b.txt'), fs)).ok, false)
  assert.equal((await readSmfFile('rel.mid', fs)).ok, false)
  const g = await readSmfFile(abs('c.mid'), fs)
  assert.ok(!g.ok && /MIDI/i.test(g.error))
})

test('protected project: export is refused and nothing is written', async () => {
  const fs = memFs({})
  const r = await writeSmfFile(abs('out.mid'), data, { protectedActive: true }, fs)
  assert.deepEqual(r, { ok: false, error: PROTECTED_MIDI_EXPORT_REFUSAL })
  assert.equal(fs.written.size, 0)
})

test('unprotected export writes via a temp file and leaves only the target', async () => {
  const fs = memFs({})
  const target = abs('out.mid')
  const r = await writeSmfFile(target, data, { protectedActive: false }, fs)
  assert.ok(r.ok)
  assert.deepEqual([...fs.written.keys()], [target])
  assert.equal((await writeSmfFile(abs('out.wav'), data, { protectedActive: false }, fs)).ok, false)
})
