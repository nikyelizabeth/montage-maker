import assert from 'node:assert/strict'
import test from 'node:test'
import { EventEmitter } from 'node:events'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { wavHeader } from '../src/shared/audioRender'
import { CD_SECTOR_BYTES, type CdAlbum, type ParsedCue } from '../src/shared/music/cdMaster'
import { writeCdImage } from '../src/main/ddpCdImage'
import { BURN_SCRIPT, type BurnChild, listCdBurners, parseBurnLine, planAudioCdBurn, prepareAudioCdBurn, runBurnScript } from '../src/main/burnAudioCd'

const sec = (s: number): number => Math.round(s * 44100)

async function wav(dir: string, name: string, samples: number, value: number): Promise<string> {
  const pcm = Buffer.alloc(samples * 4)
  for (let i = 0; i < samples * 2; i++) pcm.writeInt16LE(value, i * 2)
  const file = path.join(dir, name)
  await writeFile(file, Buffer.concat([Buffer.from(wavHeader(2, 44100, 16, samples)), pcm]))
  return file
}

async function image(dir: string, hidden = false): Promise<string> {
  const album: CdAlbum = { title: 'Fixture', upc: '036000291452', tracks: [
    { title: 'One', lengthSamples: 0, isrc: 'GBABC2600001' },
    { title: 'Two', lengthSamples: 0, gapSeconds: 1 },
    { title: 'Three', lengthSamples: 0, crossfadeSeconds: 0.5 }
  ] }
  const res = await writeCdImage({
    outDir: dir, baseName: 'Album', album,
    trackWavs: [await wav(dir, 't1.wav', sec(5), 1000), await wav(dir, 't2.wav', sec(5), -2000), await wav(dir, 't3.wav', sec(6), 3000)],
    ...(hidden ? { hiddenPregapWav: await wav(dir, 'h.wav', sec(3), 500) } : {})
  })
  assert.equal(res.ok, true, JSON.stringify(res.issues))
  return res.files!.cue
}

test('plan: tracks run INDEX 01 to INDEX 01, gaps and long pregaps are reported, bad input refused', () => {
  const cue: ParsedCue = { catalog: '0036000291452', file: 'A.bin', fileType: 'BINARY', tracks: [
    { number: 1, index00: 0, index01: 150, isrc: 'GBABC2600001' },
    { number: 2, index00: 600, index01: 675 },
    { number: 3, index00: null, index01: 1100, isrc: 'bad' }
  ] }
  const r = planAudioCdBurn(cue, 'A.bin', 1500 * CD_SECTOR_BYTES, true)
  assert.equal(r.ok, true, r.problems.join())
  assert.deepEqual(r.plan!.tracks, [
    { number: 1, offset: 150 * CD_SECTOR_BYTES, bytes: 525 * CD_SECTOR_BYTES, isrc: 'GBABC2600001' },
    { number: 2, offset: 675 * CD_SECTOR_BYTES, bytes: 425 * CD_SECTOR_BYTES },
    { number: 3, offset: 1100 * CD_SECTOR_BYTES, bytes: 400 * CD_SECTOR_BYTES }
  ])
  assert.equal(r.plan!.sectors, 1350)
  assert.equal(r.plan!.catalog, '0036000291452')
  assert.match(r.warnings.join('|'), /end of the previous track/)

  assert.match(planAudioCdBurn(cue, 'A.bin', 1500 * CD_SECTOR_BYTES, false).problems[0]!, /hidden before track 1/)
  assert.match(planAudioCdBurn(cue, 'A.bin', 1500 * CD_SECTOR_BYTES + 7, true).problems[0]!, /whole number of CD sectors/)
  assert.match(planAudioCdBurn({ ...cue, catalog: '036000291453' }, 'A.bin', 1500 * CD_SECTOR_BYTES, true).problems.join(), /catalog/)
  assert.match(planAudioCdBurn(cue, 'A.bin', 1200 * CD_SECTOR_BYTES, true).problems.join(), /Track 3 is shorter than 4 seconds/)
  const long = planAudioCdBurn({ ...cue, tracks: [{ number: 1, index00: 0, index01: 300 }] }, 'A.bin', 1000 * CD_SECTOR_BYTES, true)
  assert.equal(long.ok, true)
  assert.match(long.warnings[0]!, /pregap is burned as 2 seconds/)
})

test('prepare: a written image becomes a burn plan; hidden pregap audio and a damaged BIN are refused', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'mm-burn-t-'))
  try {
    const cuePath = await image(dir)
    const r = await prepareAudioCdBurn(cuePath)
    assert.equal(r.ok, true, r.problems.join())
    const p = r.plan!
    assert.equal(p.bin, path.join(dir, 'Album.bin'))
    assert.equal(p.tracks.length, 3)
    assert.equal(p.tracks[0]!.offset, 150 * CD_SECTOR_BYTES)
    assert.equal(p.tracks[0]!.isrc, 'GBABC2600001')
    const bin = await readFile(p.bin)
    assert.equal(p.tracks.reduce((s, t) => s + t.bytes, 0), bin.length - 150 * CD_SECTOR_BYTES)
    // Every track range starts with that track's own audio (track 3 starts inside the crossfade, so not pure 3000).
    assert.equal(bin.readInt16LE(p.tracks[0]!.offset), 1000)
    assert.equal(bin.readInt16LE(p.tracks[1]!.offset), -2000)
    // Track 1's range ends with the 1 s gap of silence before track 2.
    assert.equal(bin.readInt16LE(p.tracks[1]!.offset - 4), 0)

    bin[p.tracks[1]!.offset + 10] ^= 0xff
    await writeFile(p.bin, bin)
    const bad = await prepareAudioCdBurn(cuePath)
    assert.equal(bad.ok, false)
    assert.match(bad.problems.join(), /checksum/)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
  const dir2 = await mkdtemp(path.join(os.tmpdir(), 'mm-burn-t-'))
  try {
    const r = await prepareAudioCdBurn(await image(dir2, true))
    assert.equal(r.ok, false)
    assert.match(r.problems[0]!, /hidden before track 1/)
  } finally {
    await rm(dir2, { recursive: true, force: true })
  }
})

test('parseBurnLine: events are validated and normalised', () => {
  assert.equal(parseBurnLine('hello'), null)
  assert.equal(parseBurnLine('MMBURN {bad'), null)
  assert.deepEqual(parseBurnLine('MMBURN {"phase":"progress","percent":140}'), { phase: 'progress', percent: 100 })
  assert.deepEqual(parseBurnLine('MMBURN {"phase":"drives","drives":{"id":"X1","name":"","paths":"E:\\\\","rawCd":true,"media":"odd"}}'), {
    phase: 'drives', drives: [{ id: 'X1', name: 'CD writer', paths: ['E:\\'], rawCd: true, media: 'unknown' }]
  })
  assert.deepEqual(parseBurnLine('MMBURN {"phase":"error","message":"Put a blank CD-R in the drive.","code":"no-media"}'), { phase: 'error', message: 'Put a blank CD-R in the drive.', code: 'no-media' })
})

/** Fake powershell child: replays stdout chunks, then closes with `code`. */
function fakeSpawn(chunks: string[], code = 0, seen?: { args?: string[]; plan?: unknown; killed?: boolean }): (exe: string, args: string[]) => BurnChild {
  return (_exe, args) => {
    const child = new EventEmitter() as EventEmitter & BurnChild
    const stdout = new EventEmitter()
    const stderr = new EventEmitter()
    Object.assign(child, { stdout, stderr, kill: () => { if (seen) seen.killed = true; setImmediate(() => child.emit('close', null)); return true } })
    if (seen) seen.args = args
    setImmediate(async () => {
      if (seen) seen.plan = JSON.parse(await readFile(args[args.indexOf('-PlanPath') + 1]!, 'utf8'))
      for (const c of chunks) { if (seen?.killed) return; stdout.emit('data', Buffer.from(c)); await new Promise((r) => setImmediate(r)) }
      if (!seen?.killed) child.emit('close', code)
    })
    return child
  }
}

test('runner (simulated child): progress split across chunks, plan handed over, temp folder removed', async () => {
  const seen: { args?: string[]; plan?: unknown } = {}
  const events: string[] = []
  const plan = { bin: 'C:\\x\\A.bin', tracks: [{ number: 1, offset: 352800, bytes: 705600 }], sectors: 300 }
  const r = await runBurnScript({ mode: 'burn', plan, recorderId: 'REC', eject: true }, {
    spawn: fakeSpawn(['MMBURN {"phase":"prep', 'aring"}\r\nMMBURN {"phase":"progress","percent":0}\nnoise\nMMBURN {"phase":"writing"}\n', 'MMBURN {"phase":"progress","percent":50}\nMMBURN {"phase":"finishing"}\nMMBURN {"phase":"done"}'], 0, seen),
    onEvent: (e) => events.push(e.phase === 'progress' ? `p${e.percent}` : e.phase)
  })
  assert.equal(r.ok, true, r.error ?? '')
  assert.deepEqual(events, ['preparing', 'p0', 'writing', 'p50', 'finishing', 'done'])
  assert.deepEqual(seen.plan, { mode: 'burn', plan, recorderId: 'REC', eject: true })
  assert.ok(seen.args!.includes('-File') && seen.args!.includes('-NonInteractive'))
  const scriptPath = seen.args![seen.args!.indexOf('-File') + 1]!
  await assert.rejects(readFile(scriptPath), /ENOENT/)
})

test('runner (simulated child): script errors, exit codes, cancel before writing, no cancel while writing', async () => {
  const err = await runBurnScript({ mode: 'drives' }, { spawn: fakeSpawn(['MMBURN {"phase":"error","code":"not-blank","message":"The disc in the drive is not blank."}\n'], 2) })
  assert.deepEqual([err.ok, err.code, err.error], [false, 'not-blank', 'The disc in the drive is not blank.'])
  const exit = await runBurnScript({ mode: 'drives' }, { spawn: fakeSpawn([], 1) })
  assert.match(exit.error!, /exit 1/)

  const ac = new AbortController()
  const seen: { killed?: boolean } = {}
  const plan = { bin: 'A.bin', tracks: [], sectors: 0 }
  const cancelled = await runBurnScript({ mode: 'image', plan }, {
    spawn: fakeSpawn(['MMBURN {"phase":"preparing"}\n', 'MMBURN {"phase":"done"}\n'], 0, seen),
    onEvent: (e) => { if (e.phase === 'preparing') ac.abort() },
    signal: ac.signal
  })
  assert.equal(cancelled.cancelled, true)
  assert.equal(seen.killed, true)

  const ac2 = new AbortController()
  const seen2: { killed?: boolean } = {}
  const kept = await runBurnScript({ mode: 'burn', plan, recorderId: 'R', eject: false }, {
    spawn: fakeSpawn(['MMBURN {"phase":"writing"}\n', 'MMBURN {"phase":"done"}\n'], 0, seen2),
    onEvent: (e) => { if (e.phase === 'writing') ac2.abort() },
    signal: ac2.signal
  })
  assert.equal(kept.ok, true)
  assert.equal(seen2.killed, undefined)

  const drives = await listCdBurners({ spawn: fakeSpawn(['MMBURN {"phase":"drives","drives":[]}\n']) })
  assert.deepEqual(drives, { ok: true, drives: [] })
})

test('script: blank media only, never erases, raw sector types, catalog + ISRC handed to IMAPI2', () => {
  assert.match(BURN_SCRIPT, /MediaPhysicallyBlank/)
  assert.ok(!/MsftDiscFormat2Erase|\.EraseMedia/i.test(BURN_SCRIPT), 'the script must not erase media')
  assert.match(BURN_SCRIPT, /MsftRawCDImageCreator/)
  assert.match(BURN_SCRIPT, /MediaCatalogNumber/)
  assert.match(BURN_SCRIPT, /\.ISRC = /)
  assert.match(BURN_SCRIPT, /DisableGaplessAudio = \$false/)
})

// Real IMAPI2 on this machine, without a drive: builds the raw disc-at-once image from a written BIN/CUE and lists
// writers (read-only). Opt-in because it starts Windows PowerShell and compiles the stream helper (~3 s).
const realImapi = process.platform === 'win32' && process.env['MM_IMAPI2_TESTS'] === '1'
test('real IMAPI2 (opt-in MM_IMAPI2_TESTS=1): result image matches the plan; drive list query works', { skip: !realImapi }, async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'mm-burn-real-'))
  try {
    const prep = await prepareAudioCdBurn(await image(dir))
    assert.equal(prep.ok, true)
    const r = await runBurnScript({ mode: 'image', plan: prep.plan! })
    assert.equal(r.ok, true, JSON.stringify(r.events.filter((e) => e.phase === 'error')))
    const img = r.events.find((e) => e.phase === 'image') as Extract<(typeof r.events)[number], { phase: 'image' }>
    console.log('IMAPI2 image:', JSON.stringify(img), 'plan sectors:', prep.plan!.sectors)
    assert.equal(img.startOfLeadout, prep.plan!.sectors)
    assert.ok(img.imageBytes > 0)
    const drives = await listCdBurners()
    console.log('IMAPI2 drives:', JSON.stringify(drives))
    assert.equal(drives.ok, true, drives.error ?? '')
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
