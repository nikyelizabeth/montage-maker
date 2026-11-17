import assert from 'node:assert/strict'
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { defaultParams, type MusicInsert } from '../src/shared/audioInserts'
import { convIrState } from '../src/shared/music/convIr'
import { readMusic } from '../src/shared/music/model'
import { DEFAULT_SPACE_EDIT, applySpaceEdit, encodeWavFloat32, insertSpace, insertWithSpace, putSpace, removeSpace, sectionSpaces, spaceName, validSpaceEdit, validSpacePreset, type SpacePreset } from '../src/shared/music/spacePresets'

const SR = 48000
const ramp = (n: number): Float32Array => Float32Array.from({ length: n }, (_, i) => 1 - i / n)
const edit = (over: Partial<typeof DEFAULT_SPACE_EDIT> = {}) => ({ ...DEFAULT_SPACE_EDIT, fadeOutMs: 0, normalize: false, ...over })

test('edits: trim, length, reverse, fades and normalise', () => {
  const ir = [ramp(SR)]
  const t = applySpaceEdit(ir, SR, edit({ trimStartMs: 100, lengthMs: 200 }))
  assert.equal(t[0]!.length, 0.2 * SR)
  assert.equal(t[0]![0], ir[0]![0.1 * SR])
  assert.equal(ir[0]!.length, SR, 'input unchanged')
  const r = applySpaceEdit(ir, SR, edit({ reverse: true }))
  assert.equal(r[0]![0], ir[0]![SR - 1])
  const f = applySpaceEdit(ir, SR, edit({ fadeInMs: 10, fadeOutMs: 10 }))
  assert.equal(f[0]![0], 0)
  assert.ok(Math.abs(f[0]![SR - 1]!) < 1e-9, 'fade-out ends at zero')
  const n = applySpaceEdit([ramp(100).map((v) => v * 0.1), ramp(100).map((v) => v * 0.2)], SR, edit({ normalize: true }))
  assert.ok(Math.abs(Math.max(...n[1]!) - Math.pow(10, -1 / 20)) < 1e-6, 'loudest channel at -1 dBFS')
  assert.ok(Math.abs(n[0]![0]! / n[1]![0]! - 0.5) < 1e-6, 'channel balance kept')
  const long = applySpaceEdit([new Float32Array(14 * 8000)], 8000, edit())
  assert.equal(long[0]!.length, 12 * 8000, 'capped at 12 s')
})

test('edits: low cut removes DC, high cut smooths a click', () => {
  const dc = applySpaceEdit([new Float32Array(SR).fill(0.5)], SR, edit({ lowCutHz: 100 }))
  assert.ok(Math.abs(dc[0]![SR - 1]!) < 1e-4)
  const click = new Float32Array(1000); click[10] = 1
  const hc = applySpaceEdit([click], SR, edit({ highCutHz: 2000 }))
  assert.ok(hc[0]![10]! < 0.5 && hc[0]![11]! > 0)
})

test('edit and preset validation (untrusted project data)', () => {
  assert.deepEqual(validSpaceEdit(DEFAULT_SPACE_EDIT), DEFAULT_SPACE_EDIT)
  assert.equal(validSpaceEdit({ ...DEFAULT_SPACE_EDIT, lowCutHz: 5 }), null)
  assert.equal(validSpaceEdit({ ...DEFAULT_SPACE_EDIT, fadeInMs: -1 }), null)
  assert.equal(validSpaceEdit({ ...DEFAULT_SPACE_EDIT, normalize: 'yes' }), null)
  const p: SpacePreset = { id: 'sp1', name: 'Kitchen', source: 's1', edit: DEFAULT_SPACE_EDIT, origin: 'measured' }
  assert.ok(validSpacePreset(p))
  assert.equal(validSpacePreset({ ...p, name: '  ' }), null)
  assert.equal(validSpacePreset({ ...p, origin: 'cloud' }), null)
  assert.equal(validSpacePreset({ ...p, edit: {} }), null)
  assert.equal(spaceName('  Big   hall  '), 'Big hall')
  assert.equal(spaceName(''), 'Measured space')
  assert.equal(spaceName('x'.repeat(100)).length, 80)
})

test('preset list: put replaces by id, remove keeps the source, malformed entries are kept but not offered', () => {
  const p: SpacePreset = { id: 'sp1', name: 'Kitchen', source: 's1', edit: DEFAULT_SPACE_EDIT, origin: 'measured', future: { x: 1 } }
  const junk = { id: 'bad', name: 3 }
  let spaces = putSpace([junk], p)
  spaces = putSpace(spaces, { ...p, name: 'Kitchen 2' })
  assert.equal(spaces.length, 2)
  const sources = [{ id: 's1', ref: 'C:/x.wav', name: 'x.wav', duration: 1, channels: 1, sampleRate: SR }]
  const offered = sectionSpaces({ sources, spaces })
  assert.deepEqual(offered.map((s) => s.name), ['Kitchen 2'])
  assert.deepEqual(offered[0]!['future'], { x: 1 }, 'unknown preset fields kept')
  assert.deepEqual(sectionSpaces({ sources: [], spaces }), [], 'a preset whose IR source is missing is not offered')
  assert.deepEqual(removeSpace(spaces, 'sp1'), [junk])
})

test('a convolution reverb set to a preset plays its IR source; save and reopen keep spaces', () => {
  const p: SpacePreset = { id: 'sp1', name: 'Kitchen', source: 's1', edit: DEFAULT_SPACE_EDIT, origin: 'measured' }
  const ins: MusicInsert = { id: 'i1', type: 'convReverb', bypass: false, mix: 1, params: defaultParams('convReverb') }
  const set = insertWithSpace(ins, p)
  const sources = [{ id: 's1', ref: 'C:/x.wav', name: 'x.wav', duration: 1, channels: 2, sampleRate: SR }]
  assert.deepEqual(convIrState(set, { sources }), { kind: 'user', source: sources[0] })
  assert.equal(insertSpace(set, [p])?.id, 'sp1')
  assert.equal(insertSpace(ins, [p]), null, 'built-in IR: no preset')
  const eq: MusicInsert = { id: 'i2', type: 'parametricEq', bypass: false, mix: 1, params: defaultParams('parametricEq') }
  assert.equal(insertWithSpace(eq, p), eq, 'other inserts unchanged')
  // Round trip through the project reader: `spaces` survives as section data.
  const section = { version: 1, sampleRate: SR, tempoMap: [{ tick: 0, bpm: 120 }], timeSigMap: [{ bar: 1, num: 4, den: 4 }], tracks: [], master: { gainDb: 0, inserts: [set] }, markers: [], sources, spaces: [p] }
  const read = readMusic(JSON.parse(JSON.stringify(section)))
  assert.equal(read.status, 'ok', JSON.stringify(read))
  if (read.status === 'ok') assert.deepEqual(sectionSpaces(read.section).map((s) => s.id), ['sp1'])
})

test('WAV encoding: float32 header and interleaved samples', () => {
  const wav = encodeWavFloat32([Float32Array.of(0.5, -0.25), Float32Array.of(1, 0)], 44100)
  const v = new DataView(wav.buffer)
  assert.equal(String.fromCharCode(...wav.subarray(0, 4)), 'RIFF')
  assert.equal(v.getUint16(20, true), 3, 'IEEE float')
  assert.equal(v.getUint16(22, true), 2)
  assert.equal(v.getUint32(24, true), 44100)
  assert.equal(v.getUint32(40, true), 16)
  assert.deepEqual([v.getFloat32(44, true), v.getFloat32(48, true), v.getFloat32(52, true), v.getFloat32(56, true)], [0.5, 1, -0.25, 0])
  assert.throws(() => encodeWavFloat32([], SR), /empty/)
  assert.throws(() => encodeWavFloat32([new Float32Array(2), new Float32Array(3)], SR), /empty/)
})

test('designer: measure keeps the IR in main, preview applies edits, save writes it; refusals without a measurement or with bad edits', async () => {
  const { setDataDir } = await import('../src/main/platform')
  const { SpaceDesigner, validateMeasureRequest, OVERVIEW_BUCKETS } = await import('../src/main/spaceDesigner')
  const dir = await mkdtemp(path.join(tmpdir(), 'mm-space-designer-'))
  setDataDir(dir)
  try {
    assert.deepEqual(validateMeasureRequest({ seconds: 4, level: 0.3, inputChannel: 2, evil: 'x', startHz: '20' }), { seconds: 4, level: 0.3, inputChannel: 2 })
    assert.deepEqual(validateMeasureRequest(null), {})
    const d = new SpaceDesigner()
    assert.deepEqual(await d.save({ edit: DEFAULT_SPACE_EDIT, name: 'x' }, null, async () => {}), { ok: false, error: 'Measure a room first.' })
    const ir = Float32Array.from({ length: SR / 2 }, (_, i) => Math.exp(-i / 2000) * (i % 7 === 0 ? 1 : -0.5))
    const seen: unknown[] = []
    const ctl = { measureSpace: async (r: unknown) => { seen.push(r); return { ok: true as const, value: { sampleRate: SR, recordedPeakDb: -12.34, level: 'ok' as const, ir, latencyFrames: 480 } } } }
    const m = await d.measure(ctl, { seconds: 3 })
    assert.ok(m.ok)
    if (m.ok) {
      assert.equal(m.value.overview.length, OVERVIEW_BUCKETS)
      assert.equal(m.value.overview[0], 1)
      assert.deepEqual([m.value.level, m.value.recordedPeakDb, m.value.latencyMs, m.value.seconds], ['ok', -12.3, 10, 0.5])
      assert.equal('ir' in m.value, false, 'the IR itself never goes to the renderer')
    }
    assert.deepEqual(seen, [{ seconds: 3 }])
    assert.equal(d.preview({ bad: true }), null)
    assert.equal(d.preview({ ...DEFAULT_SPACE_EDIT, fadeOutMs: 0, reverse: true })!.at(-1), 1, 'reversed: the loudest part is at the end')
    assert.deepEqual(await d.save({ edit: { ...DEFAULT_SPACE_EDIT, lowCutHz: 1 }, name: 'x' }, null, async () => {}), { ok: false, error: 'The edit settings are not valid.' })
    const s = await d.save({ edit: DEFAULT_SPACE_EDIT, name: '  Small  room ' }, null, async () => {})
    assert.ok(s.ok && s.value.presetName === 'Small room' && s.value.channels === 1 && s.value.sourceRate === SR && Math.abs(s.value.duration - 0.5) < 1e-9)
    const silent = { measureSpace: async () => ({ ok: true as const, value: { sampleRate: SR, recordedPeakDb: -Infinity, level: 'none' as const, ir: null, latencyFrames: 0 } }) }
    const none = await d.measure(silent, {})
    assert.ok(none.ok && none.value.level === 'none' && none.value.recordedPeakDb === null && none.value.overview.length === 0)
    assert.equal(d.hasPending, false, 'a silent run clears the previous IR')
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('saving: a protected domain stores only ciphertext (mmaudio ref, readable in memory); plain projects get a WAV file', async () => {
  const { setDataDir } = await import('../src/main/platform')
  const { keyring } = await import('../src/main/keyring')
  const { protectedAudioInput, protectedAudioMetadata, protectedAudioPaths } = await import('../src/main/protectedAudioStore')
  const { saveSpaceIr } = await import('../src/main/spaceIrStore')
  const dir = await mkdtemp(path.join(tmpdir(), 'mm-space-ir-'))
  setDataDir(dir)
  keyring.setKdf({ N: 1024, r: 8, p: 1 })
  try {
    const ir = Float32Array.from({ length: 4800 }, (_, i) => Math.exp(-i / 500) * Math.sin(i * 0.37))
    const wav = encodeWavFloat32([ir], SR)
    const meta = { duration: 0.1, channels: 1, sampleRate: SR }
    const project = await keyring.create('project', 'test')
    const registered: string[] = []
    const saved = await saveSpaceIr(wav, meta, 'Kitchen', project.record.id, async (_d, f) => { registered.push(f) })
    assert.match(saved.ref, new RegExp(`^mmaudio:${project.record.id}:[0-9a-f]{64}$`))
    assert.equal(saved.name, 'Protected audio', 'the preset name is not exposed by the media reference')
    const file = protectedAudioPaths(saved.ref).file
    assert.deepEqual(registered, [file])
    const disk = await readFile(file)
    assert.equal(disk.includes(Buffer.from(wav.subarray(44, 444))), false, 'no plaintext samples on disk')
    assert.equal(disk.includes(Buffer.from('RIFF')), false, 'no plaintext WAV header on disk')
    assert.deepEqual(await protectedAudioMetadata(saved.ref), meta)
    const input = await protectedAudioInput(saved.ref)
    const chunks: Buffer[] = []
    if ('stream' in input) for await (const c of input.stream) chunks.push(c as Buffer)
    assert.deepEqual(new Uint8Array(Buffer.concat(chunks)), wav, 'decrypts in memory to the same WAV')
    keyring.lock([project.record.id])
    await assert.rejects(saveSpaceIr(wav, meta, 'Kitchen', project.record.id, async () => {}), /Unlock/)
    const plain = await saveSpaceIr(wav, meta, 'Kitchen', null, async () => assert.fail('plain files are not registered'))
    assert.equal(path.dirname(plain.ref), path.join(dir, 'spaces'))
    assert.deepEqual(new Uint8Array(await readFile(plain.ref)), wav)
    const again = await saveSpaceIr(wav, meta, 'Kitchen', null, async () => {})
    assert.equal(again.ref, plain.ref, 'same IR, same file')
    assert.equal((await readdir(path.join(dir, 'spaces'))).length, 1)
  } finally {
    keyring.lockAll()
    keyring.setKdf(null)
    await rm(dir, { recursive: true, force: true })
  }
})
