import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { applyMusicCommand, emptyMusicSection, type MusicSection } from '../src/shared/music/model'
import { openExchange, PROTECTED_INTO_PLAIN, saveExchange, validateSaveOptions, wavInfo, type ExchangeServiceDeps } from '../src/main/exchangeService'

/** A tiny 16-bit stereo WAV (frames of a ramp), so stems have real headers. */
function wav(frames: number, rate = 48000, channels = 2): Buffer {
  const data = Buffer.alloc(frames * channels * 2)
  for (let i = 0; i < frames * channels; i++) data.writeInt16LE((i * 37) % 30000, i * 2)
  const h = Buffer.alloc(44)
  h.write('RIFF', 0, 'ascii'); h.writeUInt32LE(36 + data.length, 4); h.write('WAVE', 8, 'ascii')
  h.write('fmt ', 12, 'ascii'); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(channels, 22)
  h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * channels * 2, 28); h.writeUInt16LE(channels * 2, 32); h.writeUInt16LE(16, 34)
  h.write('data', 36, 'ascii'); h.writeUInt32LE(data.length, 40)
  return Buffer.concat([h, data])
}

export function fixtureSong(): MusicSection {
  let s = emptyMusicSection(48000)
  const run = (cmd: Parameters<typeof applyMusicCommand>[1]): void => {
    const r = applyMusicCommand(s, cmd)
    assert.ok(r.ok, r.ok ? '' : r.reason)
    s = r.section
  }
  run({ op: 'addTrack', id: 'a1', name: 'Bass' })
  run({ op: 'addMidiTrack', id: 'm1', name: 'Keys' })
  run({ op: 'midi', command: { op: 'putClip', clip: { id: 'c1', trackId: 'm1', startTick: 0, lengthTicks: 1920, notes: [{ id: 'n1', tick: 0, duration: 480, channel: 0, pitch: 60, velocity: 100 }], events: [] } } })
  run({ op: 'setTempo', tick: 0, bpm: 100 })
  run({ op: 'setTempo', tick: 1920, bpm: 140 })
  run({ op: 'addMarker', id: 'k1', sample: 96000, name: 'Chorus' })
  return s
}

interface Harness { deps: ExchangeServiceDeps; calls: { save: number; open: number; stored: Buffer[]; progress: number } }
function harness(o: { dest?: string; open?: string; domain?: string | null; key?: Buffer | null; stems?: string[] }): Harness {
  const calls = { save: 0, open: 0, stored: [] as Buffer[], progress: 0 }
  const deps: ExchangeServiceDeps = {
    chooseSaveTarget: async () => { calls.save++; return o.dest ?? null },
    chooseOpenFolder: async () => { calls.open++; return o.open ?? null },
    protectionDomain: () => o.domain ?? null,
    keyFor: (d) => (o.domain && d === o.domain ? o.key ?? null : null),
    planStems: async () => ({ ok: true, lengthSamples: 48000 * 6, stems: (o.stems ?? ['Bass']).map((name, i) => ({ name, render: async () => wav(4800 + i) })) }),
    storeProtectedAudio: async (domain, plain) => { calls.stored.push(plain); return `mmaudio:${domain}:${'a'.repeat(64)}` },
    progress: () => { calls.progress++ }
  }
  return { deps, calls }
}

const OPTS = { title: 'My Song', format: 'wav', bitDepth: 24, midi: true }
const live = (): AbortSignal => new AbortController().signal
const allFiles = (dir: string): string[] => readdirSync(dir, { recursive: true }).map(String)

test('options from the window are checked strictly; a path or unknown field is refused', () => {
  assert.ok(validateSaveOptions(OPTS))
  assert.equal(validateSaveOptions({ ...OPTS, dest: 'C:\\evil' }), null, 'the window never names the destination')
  assert.equal(validateSaveOptions({ ...OPTS, format: 'exe' }), null)
  assert.equal(validateSaveOptions({ ...OPTS, bitDepth: 8 }), null)
  assert.equal(validateSaveOptions(null), null)
})

test('plain save: stems + per-track MIDI + tempo map/markers; open returns verified refs into the package', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'mm-exipc-'))
  try {
    const dest = path.join(dir, 'My Song exchange')
    const h = harness({ dest, open: dest })
    const r = await saveExchange(h.deps, fixtureSong(), {}, OPTS, live())
    assert.ok(r.ok, JSON.stringify(r))
    assert.equal(r.stems, 1)
    assert.equal(r.midi, 1)
    assert.equal(h.calls.save, 1, 'main chose the destination')
    assert.ok(h.calls.progress >= 2)
    assert.deepEqual(allFiles(dest).sort(), ['exchange.json', 'manifest.json', 'midi', path.join('midi', 'Keys.mid'), 'stems', path.join('stems', 'Bass.wav')].sort())
    const man = JSON.parse(readFileSync(path.join(dest, 'manifest.json'), 'utf8'))
    assert.equal(man.tempoMap.length, 2)
    assert.equal(man.tempoMap[0].bpm, 100)
    assert.ok(Math.abs(man.tempoMap[1].sec - 2.4) < 1e-9, 'tick 1920 at 100 bpm = 2.4 s')
    assert.deepEqual(man.markers, [{ sec: 2, name: 'Chorus' }])

    const o = await openExchange(h.deps)
    assert.ok(o.ok, JSON.stringify(o))
    assert.equal(o.protected, false)
    assert.deepEqual(o.stems, [{ name: 'Bass', ref: path.join(dest, 'stems', 'Bass.wav') }])
    assert.equal(o.midi.length, 1)
    assert.equal(o.midi[0]!.imp.tracks.some((t) => t.notes.some((n) => n.pitch === 60)), true)
    assert.equal(h.calls.stored.length, 0, 'plain packages are referenced, not copied')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('protected song: package sealed to the project domain, no names or plain audio on disk; open re-seals into the store', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'mm-exipc-'))
  try {
    const dest = path.join(dir, 'pkg')
    const domain = randomBytes(16).toString('hex')
    const key = randomBytes(32)
    const h = harness({ dest, open: dest, domain, key })
    const r = await saveExchange(h.deps, fixtureSong(), {}, { ...OPTS, format: 'flac' }, live())
    assert.ok(r.ok, JSON.stringify(r))
    assert.equal(r.protected, true)
    assert.deepEqual(r.warnings, ['Protected songs are exchanged as WAV stems.'])
    const files = allFiles(dest)
    assert.ok(files.includes('manifest.mmx'))
    assert.ok(!files.includes('manifest.json'))
    for (const f of files) {
      assert.ok(!/bass|keys|my song/i.test(f), `no track names in ${f}`)
      if (statSync(path.join(dest, f)).isFile()) {
        const b = readFileSync(path.join(dest, f))
        assert.ok(!b.includes('RIFF') && !b.includes('MThd') && !b.includes('Chorus'), `no plaintext in ${f}`)
      }
    }
    const o = await openExchange(h.deps)
    assert.ok(o.ok, JSON.stringify(o))
    assert.equal(o.protected, true)
    assert.equal(o.stems.length, 1)
    assert.match(o.stems[0]!.ref, /^mmaudio:/)
    assert.equal(h.calls.stored.length, 1)
    assert.deepEqual(wavInfo(h.calls.stored[0]!), { channels: 2, sampleRate: 48000, duration: 4800 / 48000 })
    assert.equal(o.markers[0]!.name, 'Chorus')

    // The same package opened from a plain project is refused (it would import unencrypted).
    const plain = harness({ open: dest })
    const p = await openExchange(plain.deps)
    assert.equal(p.ok, false)
    assert.match((p as { error: string }).error, /This package is protected/)
    // ...and from a protected project whose package area is locked.
    const other = harness({ open: dest, domain: randomBytes(16).toString('hex'), key: randomBytes(32) })
    const q = await openExchange(other.deps)
    assert.equal(q.ok, false)
    assert.match((q as { error: string }).error, /Unlock the protected area/)
    assert.equal(PROTECTED_INTO_PLAIN.length > 0, true)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('locked protected song: clear refusal before any dialog, nothing written; cancel removes the part folder', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'mm-exipc-'))
  try {
    const dest = path.join(dir, 'pkg')
    const h = harness({ dest, domain: randomBytes(16).toString('hex'), key: null })
    const r = await saveExchange(h.deps, fixtureSong(), {}, OPTS, live())
    assert.equal(r.ok, false)
    assert.match((r as { error: string }).error, /locked/)
    assert.equal(h.calls.save, 0)
    assert.equal(existsSync(dest), false)

    const ac = new AbortController()
    const c = harness({ dest, stems: ['A', 'B'] })
    c.deps.planStems = async () => ({ ok: true, lengthSamples: 1, stems: [{ name: 'A', render: async () => { ac.abort(); return wav(10) } }, { name: 'B', render: async () => wav(10) }] })
    const x = await saveExchange(c.deps, fixtureSong(), {}, OPTS, ac.signal)
    assert.deepEqual(x, { ok: false, cancelled: true })
    assert.deepEqual(readdirSync(dir), [], 'no package and no part folder left')

    const none = harness({})
    assert.deepEqual(await saveExchange(none.deps, fixtureSong(), {}, OPTS, live()), { ok: false, cancelled: true })
    assert.deepEqual(await openExchange(none.deps), { ok: false, cancelled: true })
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
