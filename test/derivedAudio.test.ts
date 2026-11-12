import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { randomBytes } from 'node:crypto'
import { derivedCommands, planDerived, reverseWav } from '../src/shared/music/derivedAudio'
import { planInstrumentBounce } from '../src/shared/music/instrumentBounce'
import { applyMusicCommand, emptyMusicSection, type MusicSection } from '../src/shared/music/model'
import { wavHeader } from '../src/shared/audioRender'
import { AudioRenderJobs } from '../src/main/audioRender'
import { deriveAudio, encryptedDest, plainDest } from '../src/main/derivedAudio'
import type { AudioService } from '../src/main/audioService'

const clip = (id: string, start: number, length: number, extra: object = {}) => ({ id, media: { kind: 'music' as const, id: 'm' }, sourceStart: 0, length, start, anchor: 'absolute' as const, gainDb: 0, fadeIn: 0, fadeOut: 0, ...extra })
const section = (): MusicSection => {
  const s = emptyMusicSection(48000)
  s.sources = [{ id: 'm', ref: 'C:\\a.wav', name: 'a', duration: 10, channels: 2, sampleRate: 48000 }]
  s.tracks = [
    { id: 'a', type: 'audio', name: 'Guitar', gainDb: -6, pan: 0.5, mute: false, solo: false, clips: [clip('c1', 100, 1000, { gainDb: 3, fadeIn: 10, fadeOut: 20 }), clip('c2', 2000, 500)] },
    { id: 'b', type: 'audio', name: 'Other', gainDb: 0, pan: 0, mute: false, solo: false, clips: [clip('c3', 0, 100)] }
  ]
  return s
}

test('plans: selection rules, spans and what the renderer is given', () => {
  const s = section()
  assert.equal(planDerived(s, 'reverse', []).ok, false)
  assert.equal(planDerived(s, 'reverse', ['c1', 'c2']).ok, false)
  assert.equal(planDerived(s, 'consolidate', ['c1', 'c3']).ok, false)
  assert.equal(planDerived(s, 'consolidate', ['nope']).ok, false)
  const rev = planDerived(s, 'reverse', ['c1'])
  assert.ok(rev.ok)
  assert.deepEqual([rev.plan.startSample, rev.plan.lengthSamples], [100, 1000])
  const rc = rev.plan.renderSection.tracks[0]!
  assert.deepEqual([rc.gainDb, rc.pan, rc.clips![0]!.gainDb, rc.clips![0]!.fadeIn, rc.clips![0]!.fadeOut], [0, 0, 0, 0, 0])
  const con = planDerived(s, 'consolidate', ['c1', 'c2'])
  assert.ok(con.ok)
  assert.deepEqual([con.plan.startSample, con.plan.lengthSamples], [100, 2400])
  assert.equal(con.plan.renderSection.tracks[0]!.gainDb, 0)
  assert.equal(con.plan.renderSection.tracks[0]!.clips![0]!.gainDb, 3)
  const bo = planDerived(s, 'bounce', ['c1'])
  assert.ok(bo.ok)
  assert.equal(bo.plan.renderSection.tracks[0]!.gainDb, -6)
  assert.equal(bo.plan.renderSection.tracks[0]!.pan, 0.5)
  assert.equal(bo.plan.renderSection.master.gainDb, 0)
  const long = section()
  long.tracks[0]!.clips![0]!.length = 48000 * 301
  assert.equal(planDerived(long, 'reverse', ['c1']).ok, false)
  assert.equal(planDerived(long, 'consolidate', ['c1']).ok, true)
})

test('commands: reverse swaps fades, consolidate merges, bounce adds a track; one undo step, originals untouched', () => {
  const s = section()
  const before = JSON.stringify(s)
  const made = { source: { id: 'n', ref: 'C:\\n.wav', name: 'n', duration: 1, channels: 2, sampleRate: 48000 }, clipId: 'nc', newTrackId: 'nt' }
  const rev = planDerived(s, 'reverse', ['c1'])
  assert.ok(rev.ok)
  const rcmd = derivedCommands(s, rev.plan, made)
  assert.ok('op' in rcmd)
  const r = applyMusicCommand(s, rcmd)
  assert.ok(r.ok)
  const nc = r.section.tracks[0]!.clips!.find((c) => c.id === 'nc')!
  assert.deepEqual([nc.fadeIn, nc.fadeOut, nc.gainDb, nc.start, nc.length, nc.sourceStart, nc.media.id], [20, 10, 3, 100, 1000, 0, 'n'])
  assert.equal(r.section.tracks[0]!.clips!.some((c) => c.id === 'c1'), false)
  assert.ok(r.section.sources!.some((x) => x.id === 'm'), 'the original source stays')
  const con = planDerived(s, 'consolidate', ['c1', 'c2'])
  assert.ok(con.ok)
  const ccmd = derivedCommands(s, con.plan, made)
  assert.ok('op' in ccmd)
  const c = applyMusicCommand(s, ccmd)
  assert.ok(c.ok)
  assert.deepEqual(c.section.tracks[0]!.clips!.map((x) => x.id), ['nc'])
  const bo = planDerived(s, 'bounce', ['c1'])
  assert.ok(bo.ok)
  const bcmd = derivedCommands(s, bo.plan, made)
  assert.ok('op' in bcmd)
  const b = applyMusicCommand(s, bcmd)
  assert.ok(b.ok)
  assert.equal(b.section.tracks.length, 3)
  assert.equal(b.section.tracks[0]!.clips!.length, 2)
  assert.equal(b.section.tracks[2]!.clips![0]!.id, 'nc')
  assert.equal(JSON.stringify(s), before, 'the input section is never changed (undo is exact)')
  // The clip vanished before the commands were applied.
  const gone = section()
  gone.tracks[0]!.clips = []
  assert.ok('reason' in derivedCommands(gone, rev.plan, made))
})

test('reverseWav reverses whole frames, keeps the header and any trailing bytes', () => {
  const head = wavHeader(2, 48000, 32, 3)
  const data = new Float32Array([1, 2, 3, 4, 5, 6])
  const wav = new Uint8Array(head.length + 24)
  wav.set(head)
  wav.set(new Uint8Array(data.buffer), head.length)
  const out = reverseWav(wav)
  assert.deepEqual([...new Float32Array(out.buffer.slice(head.length))], [5, 6, 3, 4, 1, 2])
  assert.deepEqual(out.subarray(0, head.length), wav.subarray(0, head.length))
  assert.deepEqual([...new Float32Array(wav.buffer.slice(head.length))], [1, 2, 3, 4, 5, 6], 'input unchanged')
  assert.throws(() => reverseWav(new Uint8Array(10)))
})

// A stand-in for the native service: renders an L/R ramp (frame f: L = f + 1, R = -(f + 1)) in pieces.
function fakeService(): AudioService {
  let total = 0
  let sent = 0
  let first = 0
  return {
    status: 'ready',
    ensureStarted: async () => true,
    request: async (r: { type: string; startSample?: number; lengthSamples?: number; frames?: number }) => {
      if (r.type === 'renderOffline') {
        total = r.lengthSamples!
        first = r.startSample!
        sent = 0
        return { ok: true, result: { channels: 2, bitDepth: 32, totalFrames: total } }
      }
      if (r.type === 'renderPull') {
        const n = Math.min(1000, total - sent)
        const f = new Float32Array(n * 2)
        for (let i = 0; i < n; i++) {
          f[i * 2] = first + sent + i + 1
          f[i * 2 + 1] = -(first + sent + i + 1)
        }
        sent += n
        return { ok: true, result: { frames: n, data: Buffer.from(f.buffer).toString('base64'), done: sent >= total, peak: 1, floatHash: 'h' } }
      }
      return { ok: true, result: {} }
    }
  } as unknown as AudioService
}

const samples = (wav: Buffer): Float32Array => new Float32Array(wav.buffer.slice(wav.byteOffset + 58, wav.byteOffset + wav.length))

test('deriveAudio: reverse writes a reversed new file, hash matches, no leftovers; consolidate streams', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'mm-derived-'))
  try {
    const s = section()
    const jobs = new AudioRenderJobs(fakeService())
    let n = 0
    const newId = (): string => `id${++n}`
    const prep = async () => ({ ok: true, missing: [], failed: [] })
    const rev = planDerived(s, 'reverse', ['c1'])
    assert.ok(rev.ok)
    const r = await deriveAudio({ plan: rev.plan, jobs, dest: plainDest(dir), newId, prepare: prep })
    assert.ok(r.ok, JSON.stringify(r))
    assert.equal(r.made.source.channels, 2)
    assert.equal(r.made.source.duration, 1000 / 48000)
    const wav = await readFile(r.made.source.ref)
    const got = samples(wav)
    assert.equal(got.length, 2000)
    assert.deepEqual([got[0], got[1], got[1998], got[1999]], [1100, -1100, 101, -101], 'first frame is the old last frame')
    const { createHash } = await import('node:crypto')
    assert.equal(r.made.source.contentHash, createHash('sha256').update(wav).digest('hex'))
    const con = planDerived(s, 'consolidate', ['c1'])
    assert.ok(con.ok)
    const c = await deriveAudio({ plan: con.plan, jobs, dest: plainDest(dir), newId, prepare: prep })
    assert.ok(c.ok)
    assert.equal(samples(await readFile(c.made.source.ref))[0], 101)
    assert.deepEqual((await readdir(dir)).sort(), [`${r.made.source.id}.wav`, `${c.made.source.id}.wav`].sort(), 'no .part files')
    // A render that cannot load its media fails and leaves nothing.
    const bad = await deriveAudio({ plan: con.plan, jobs, dest: plainDest(dir), newId, prepare: async () => ({ ok: true, missing: ['m'], failed: [] }) })
    assert.equal(bad.ok, false)
    assert.equal((await readdir(dir)).length, 2)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

// DAW-CARRY-4b cp2: cancel from the Jobs list (AudioRenderJobs.cancel is what the Jobs panel calls) and a refused free-space check.
test('cancelling a derive job mid-render leaves no file in derived-audio and no project change; spaceProblem refuses with its message', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'mm-derived-c-'))
  try {
    const s = section()
    s.tracks[0]!.clips![0] = clip('long', 0, 6000) // six 1000-frame pulls
    const before = JSON.stringify(s)
    const prep = async () => ({ ok: true, missing: [], failed: [] })
    let n = 0
    const newId = (): string => `x${++n}`
    const key = randomBytes(32)
    const dests = [
      ['plain', () => plainDest(dir)],
      ['encrypted', () => encryptedDest(dir, randomBytes(16), () => key)]
    ] as const
    for (const op of ['reverse', 'consolidate', 'bounce'] as const) {
      for (const [dname, mk] of dests) {
        const svc = fakeService()
        const inner = svc.request.bind(svc)
        let pulls = 0
        let jobs: AudioRenderJobs
        ;(svc as { request: unknown }).request = async (r: { type: string }) => {
          if (r.type === 'renderPull' && ++pulls === 3) assert.equal(jobs.cancel(jobs.list()[0]!.id), true) // the Jobs panel's cancel
          return (inner as (x: unknown) => Promise<unknown>)(r)
        }
        jobs = new AudioRenderJobs(svc)
        const p = planDerived(s, op, ['long'])
        assert.ok(p.ok, `${op}`)
        const r = await deriveAudio({ plan: p.plan, jobs, dest: mk(), newId, prepare: prep })
        assert.equal(r.ok, false, `${op}/${dname}`)
        assert.equal(jobs.list()[0]!.status, 'cancelled', `${op}/${dname}`)
        assert.ok(pulls >= 3 && pulls < 6, 'it stopped at the next pull, not at the end')
        assert.deepEqual(await readdir(dir), [], `${op}/${dname}: nothing left in derived-audio (no .part, no .mmenc)`)
        assert.equal(JSON.stringify(s), before, 'the section is untouched')
      }
    }
    // Not enough space: refused before any render, message passed through, nothing written.
    const jobs = new AudioRenderJobs(fakeService())
    const p = planDerived(s, 'consolidate', ['long'])
    assert.ok(p.ok)
    let asked = 0
    const r = await deriveAudio({ plan: p.plan, jobs, dest: plainDest(dir), newId, prepare: prep, spaceProblem: async (bytes) => { asked = bytes; return 'There is not enough free space for this audio on that drive.' } })
    assert.deepEqual(r, { ok: false, error: 'There is not enough free space for this audio on that drive.' })
    assert.equal(asked, 6000 * 2 * 4, 'asked for the real size of the new audio')
    assert.deepEqual(await readdir(dir), [])
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

// DAW-D16c cp3: the instrument bounce/freeze derive job (same deriveAudio path as audioPlaybackIpc 'audio:derive:instrumentBounce').
test('instrument freeze: ENOSPC and an engine crash leave no file in derived-audio and no project change', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'mm-derived-i-'))
  try {
    const s = emptyMusicSection(48000)
    s.tracks = [{ id: 'i1', type: 'instrument', name: 'Keys', gainDb: 0, pan: 0, mute: false, solo: false, instrument: { preset: 'pad' } } as never]
    ;(s as { midi?: unknown }).midi = { formatVersion: 1, clips: [{ id: 'c1', trackId: 'i1', startTick: 0, lengthTicks: 1920, events: [], notes: [{ id: 'n1', tick: 0, duration: 480, channel: 0, pitch: 60, velocity: 100 }] }] }
    const before = JSON.stringify(s)
    const planned = planInstrumentBounce(s, 'i1', { freeze: true })
    assert.ok(planned.ok)
    if (!planned.ok) return
    const prep = async () => ({ ok: true, missing: [], failed: [] })
    let n = 0
    const newId = (): string => `x${++n}`
    const key = randomBytes(32)
    const dests = [
      ['plain', () => plainDest(dir)],
      ['encrypted', () => encryptedDest(dir, randomBytes(16), () => key)]
    ] as const
    // ENOSPC: refused up front with the message, nothing rendered, nothing written.
    for (const [dname, mk] of dests) {
      let asked = 0
      const r = await deriveAudio({ plan: planned.plan, jobs: new AudioRenderJobs(fakeService()), dest: mk(), newId, prepare: prep, spaceProblem: async (bytes) => { asked = bytes; return 'There is not enough free space for this audio on that drive.' } })
      assert.deepEqual(r, { ok: false, error: 'There is not enough free space for this audio on that drive.' }, dname)
      assert.ok(asked > 0, `${dname}: asked for the size of the new audio`)
      assert.deepEqual(await readdir(dir), [], `${dname}: nothing left after ENOSPC`)
    }
    // Engine crash: the service throws, and answers { ok: false }, on a pull in the middle of the render.
    for (const mode of ['throws', 'fails'] as const) {
      for (const [dname, mk] of dests) {
        const svc = fakeService()
        const inner = svc.request.bind(svc)
        let pulls = 0
        ;(svc as { request: unknown }).request = async (r: { type: string }) => {
          if (r.type === 'renderPull' && ++pulls === 3) {
            if (mode === 'throws') throw new Error('audio service crashed')
            return { ok: false, error: 'audio service crashed' }
          }
          return (inner as (x: unknown) => Promise<unknown>)(r)
        }
        const jobs = new AudioRenderJobs(svc)
        const r = await deriveAudio({ plan: planned.plan, jobs, dest: mk(), newId, prepare: prep })
        assert.equal(r.ok, false, `${mode}/${dname}`)
        assert.notEqual(jobs.list()[0]?.status, 'done', `${mode}/${dname}`)
        assert.deepEqual(await readdir(dir), [], `${mode}/${dname}: nothing left in derived-audio (no .part, no .mmenc)`)
        assert.equal(JSON.stringify(s), before, 'the section is untouched')
      }
    }
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('protected destination: only an encrypted file reaches the disk (reverse included), and a locked profile makes nothing', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'mm-derived-p-'))
  try {
    const s = section()
    const jobs = new AudioRenderJobs(fakeService())
    let n = 0
    const newId = (): string => `p${++n}`
    const prep = async () => ({ ok: true, missing: [], failed: [] })
    const key = randomBytes(32)
    const dest = encryptedDest(dir, randomBytes(16), () => key)
    for (const op of ['reverse', 'consolidate'] as const) {
      const p = planDerived(s, op, ['c1'])
      assert.ok(p.ok)
      const r = await deriveAudio({ plan: p.plan, jobs, dest, newId, prepare: prep })
      assert.ok(r.ok, JSON.stringify(r))
      const raw = await readFile(r.made.source.ref)
      assert.equal(raw.subarray(0, 6).toString('latin1'), 'MMENC2')
      assert.equal(raw.includes(Buffer.from('RIFF')), false, 'no plain WAV header on disk')
    }
    assert.ok((await readdir(dir)).every((f) => f.endsWith('.mmenc')), 'only encrypted files in the folder')
    const p = planDerived(s, 'reverse', ['c1'])
    assert.ok(p.ok)
    const locked = await deriveAudio({ plan: p.plan, jobs, dest: encryptedDest(dir, randomBytes(16), () => null), newId, prepare: prep })
    assert.equal(locked.ok, false)
    assert.equal((await readdir(dir)).length, 2)
    // Output registration happens at open time, before any bytes exist; a locked profile registers nothing.
    const seen: string[] = []
    const reg = async (f: string): Promise<void> => { seen.push(f); assert.equal((await readdir(dir)).includes(path.basename(f)), false, 'registered before the file exists') }
    const ok = await deriveAudio({ plan: p.plan, jobs, dest: encryptedDest(dir, randomBytes(16), () => key, reg), newId, prepare: prep })
    assert.ok(ok.ok)
    assert.deepEqual(seen, [ok.made.source.ref])
    await deriveAudio({ plan: p.plan, jobs, dest: encryptedDest(dir, randomBytes(16), () => null, reg), newId, prepare: prep })
    assert.equal(seen.length, 1)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
