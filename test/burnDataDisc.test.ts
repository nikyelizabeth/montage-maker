import assert from 'node:assert/strict'
import test from 'node:test'
import { EventEmitter } from 'node:events'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import type { BurnChild } from '../src/main/burnAudioCd'
import { DATA_BURN_SCRIPT, FSI, dataDiscLabel, listDataBurners, planDataDisc, prepareDataDiscBurn, runDataBurnScript, writeDataDiscIso, type DataDiscItem } from '../src/main/burnDataDisc'

const ALL = FSI.iso9660 | FSI.joliet | FSI.udf
const f = (p: string, bytes = 10): DataDiscItem => ({ path: p, src: `C:\\src\\${p}`, dir: false, bytes })
const d = (p: string): DataDiscItem => ({ path: p, src: `C:\\src\\${p}`, dir: true, bytes: 0 })

test('label: 16 safe characters, fallback MONTAGE', () => {
  assert.equal(dataDiscLabel('Summer Edit 2026'), 'Summer Edit 2026')
  assert.equal(dataDiscLabel('Été: final/cut v2 extra'), '_t__ final_cut v')
  assert.equal(dataDiscLabel('   '), 'MONTAGE')
  assert.equal(dataDiscLabel(undefined), 'MONTAGE')
})

test('plan: folders parents first, all three file systems, size estimate and smallest disc', () => {
  const r = planDataDisc([d('Show'), d('Show/Clips/Day 2'), d('Show/Clips'), f('Show/Clips/a.mp4', 5000), f('Show/Clips/Day 2/b.wav', 2049), f('notes.txt', 1)], 'Show')
  assert.equal(r.ok, true, r.problems.join())
  const p = r.plan!
  assert.deepEqual(p.dirs, ['Show', 'Show\\Clips', 'Show\\Clips\\Day 2'])
  assert.deepEqual(p.files.map((x) => x.path), ['Show\\Clips\\a.mp4', 'Show\\Clips\\Day 2\\b.wav', 'notes.txt'])
  assert.equal(p.fileSystems, ALL)
  assert.equal(p.totalBytes, 7050)
  assert.equal(p.estimateBytes, (3 + 2 + 1) * 2048 + 2 * 1024 * 1024 + 3 * 4 * 2048 + 3 * (2048 + 3 * 256))
  assert.equal(p.fits, 'cd')
  assert.equal(p.label, 'Show')
  assert.deepEqual(r.warnings, [])
})

test('plan: UDF only for 4 GiB files, long names and deep folders; disc size picks DVD/BD', () => {
  const big = planDataDisc([f('film.mov', 4 * 1024 ** 3)])
  assert.equal(big.plan!.fileSystems, FSI.udf)
  assert.match(big.warnings.join(), /UDF only because a file is 4 GB/)
  assert.equal(big.plan!.fits, 'dvd')
  assert.equal(planDataDisc([f('x'.repeat(65))]).plan!.fileSystems, FSI.udf)
  const deep = ['a', 'a/b', 'a/b/c', 'a/b/c/d', 'a/b/c/d/e', 'a/b/c/d/e/f', 'a/b/c/d/e/f/g', 'a/b/c/d/e/f/g/h']
  assert.equal(planDataDisc([...deep.map(d), f('a/b/c/d/e/f/g/h/i.txt')]).plan!.fileSystems, FSI.udf)
  assert.equal(planDataDisc([...deep.slice(0, 7).map(d), f('a/b/c/d/e/f/g/i.txt')]).plan!.fileSystems, ALL)
  assert.equal(planDataDisc([f('a.bin', 1_000_000_000)]).plan!.fits, 'dvd')
  assert.equal(planDataDisc([f('a.bin', 20_000_000_000)]).plan!.fits, 'bd')
})

test('plan: refuses empty input, duplicates, bad and over-long names, missing folders, too large', () => {
  assert.match(planDataDisc([]).problems[0]!, /Add files/)
  assert.match(planDataDisc([d('Empty')]).problems[0]!, /empty/)
  assert.match(planDataDisc([f('Clip.mp4'), f('clip.MP4')]).problems.join(), /chosen twice/)
  assert.match(planDataDisc([f('a:b')]).problems.join(), /not a valid name/)
  assert.match(planDataDisc([f('x'.repeat(128))]).problems.join(), /longer than 127/)
  assert.match(planDataDisc([f('Gone/a.txt')]).problems.join(), /folder of "Gone\/a.txt" is missing/)
  assert.match(planDataDisc([f('huge', 60_000_000_000)]).problems.join(), /larger than a dual-layer Blu-ray/)
  assert.match(planDataDisc([f('a')], 'Bad*Label').warnings.join(), /written as "Bad_Label"/)
})

test('prepare: walks files and folders from disk, each at the disc root', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'mm-burnd-t-'))
  try {
    await mkdir(path.join(dir, 'Project', 'Media', 'empty'), { recursive: true })
    await writeFile(path.join(dir, 'Project', 'Media', 'clip.mp4'), Buffer.alloc(3000, 1))
    await writeFile(path.join(dir, 'Project', 'edit.montage.json'), '{}')
    await writeFile(path.join(dir, 'readme.txt'), 'hi')
    const r = await prepareDataDiscBurn([path.join(dir, 'Project'), path.join(dir, 'readme.txt')], 'Backup')
    assert.equal(r.ok, true, r.problems.join())
    assert.deepEqual(r.plan!.dirs, ['Project', 'Project\\Media', 'Project\\Media\\empty'])
    assert.deepEqual(r.plan!.files.map((x) => [x.path, x.bytes]), [['Project\\edit.montage.json', 2], ['Project\\Media\\clip.mp4', 3000], ['readme.txt', 2]])
    assert.equal(r.plan!.files[1]!.src, path.join(dir, 'Project', 'Media', 'clip.mp4'))
    const missing = await prepareDataDiscBurn([path.join(dir, 'nope')])
    assert.equal(missing.ok, false)
    assert.match(missing.problems[0]!, /"nope" cannot be read/)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

/** Fake powershell child: replays stdout chunks, then closes with `code`. */
function fakeSpawn(chunks: string[], code = 0, seen?: { plan?: unknown; script?: string }): (exe: string, args: string[]) => BurnChild {
  return (_exe, args) => {
    const child = new EventEmitter() as EventEmitter & BurnChild
    Object.assign(child, { stdout: new EventEmitter(), stderr: new EventEmitter(), kill: () => true })
    setImmediate(async () => {
      if (seen) {
        seen.plan = JSON.parse(await readFile(args[args.indexOf('-PlanPath') + 1]!, 'utf8'))
        seen.script = await readFile(args[args.indexOf('-File') + 1]!, 'utf8')
      }
      for (const c of chunks) { (child.stdout as EventEmitter).emit('data', Buffer.from(c)); await new Promise((r) => setImmediate(r)) }
      child.emit('close', code)
    })
    return child
  }
}

test('runner (simulated child): data script handed over, drives parsed, progress, errors use "disc burner"', async () => {
  const seen: { plan?: unknown; script?: string } = {}
  const drives = await listDataBurners({ spawn: fakeSpawn(['MMBURN {"phase":"data-drives","drives":{"id":"R1","name":"","paths":"E:\\\\","data":true,"media":"blank","mediaType":6,"freeBytes":4700372992}}\n'], 0, seen) })
  assert.deepEqual(drives, { ok: true, drives: [{ id: 'R1', name: 'Disc writer', paths: ['E:\\'], data: true, media: 'blank', mediaType: 6, freeBytes: 4700372992 }] })
  assert.deepEqual(seen.plan, { mode: 'data-drives' })
  assert.equal(seen.script, `\ufeff${DATA_BURN_SCRIPT}`)

  const plan = planDataDisc([f('a.txt', 100)]).plan!
  const events: string[] = []
  const ok = await runDataBurnScript({ mode: 'data-burn', plan, recorderId: 'R1', eject: false }, {
    spawn: fakeSpawn(['MMBURN {"phase":"preparing"}\nMMBURN {"phase":"writing"}\nMMBURN {"phase":"progress","percent":100}\n', 'MMBURN {"phase":"finishing"}\nMMBURN {"phase":"done"}\n'], 0, seen),
    onEvent: (e) => events.push(e.phase === 'progress' ? `p${e.percent}` : e.phase)
  })
  assert.equal(ok.ok, true)
  assert.deepEqual(events, ['preparing', 'writing', 'p100', 'finishing', 'done'])
  assert.deepEqual(seen.plan, { mode: 'data-burn', plan, recorderId: 'R1', eject: false })

  const notBlank = await runDataBurnScript({ mode: 'data-drives' }, { spawn: fakeSpawn(['MMBURN {"phase":"error","code":"not-blank","message":"The disc in the drive is not blank."}\n'], 2) })
  assert.deepEqual([notBlank.ok, notBlank.code], [false, 'not-blank'])
  const exit = await runDataBurnScript({ mode: 'data-drives' }, { spawn: fakeSpawn([], 3) })
  assert.match(exit.error!, /The disc burner stopped \(exit 3\)/)
  const img = await writeDataDiscIso(plan, 'C:\\out.iso', { spawn: fakeSpawn(['MMBURN {"phase":"data-image","blocks":180,"blockSize":2048,"fileSystems":7}\n'], 0, seen) })
  assert.deepEqual(img.events, [{ phase: 'data-image', blocks: 180, blockSize: 2048, fileSystems: 7 }])
  assert.deepEqual(seen.plan, { mode: 'data-image', plan, mediaType: 2, isoPath: 'C:\\out.iso' })
})

test('script: blank media only, never erases or appends, disc closed, changed files refused', () => {
  // physically blank only: "heuristically blank" can be true for a used rewritable disc whose data Windows does not know
  assert.match(DATA_BURN_SCRIPT, /MediaPhysicallyBlank\) \{ Fail 'not-blank'/)
  assert.ok(!/MediaHeuristicallyBlank/.test(DATA_BURN_SCRIPT), 'no heuristic blank check anywhere (drive list included)')
  assert.ok(!/MsftDiscFormat2Erase|EraseMedia|MultisessionInterfaces|ImportFileSystem/i.test(DATA_BURN_SCRIPT), 'the script must not erase or append to media')
  assert.match(DATA_BURN_SCRIPT, /ForceMediaToBeClosed = \$true/)
  assert.match(DATA_BURN_SCRIPT, /Fail 'changed'/)
  assert.match(DATA_BURN_SCRIPT, /FileMode\.CreateNew/)
})

// Real IMAPI2 on this machine, without a drive: builds the ISO from real files, reads it back. Opt-in (starts
// Windows PowerShell and compiles the stream helper).
const realImapi = process.platform === 'win32' && process.env['MM_IMAPI2_TESTS'] === '1'
test('real IMAPI2 (opt-in MM_IMAPI2_TESTS=1): ISO image holds every file; writer list query works', { skip: !realImapi }, async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'mm-burnd-real-'))
  try {
    const src = path.join(dir, 'src')
    await mkdir(path.join(src, 'Project', 'Media', 'Day 2'), { recursive: true })
    const clip = Buffer.alloc(300_000)
    for (let i = 0; i < clip.length; i++) clip[i] = (i * 7 + 3) & 0xff
    await writeFile(path.join(src, 'Project', 'Media', 'Day 2', 'clip.bin'), clip)
    await writeFile(path.join(src, 'Project', 'edit.montage.json'), '{"marker":"MM-DATA-DISC-FIXTURE"}')
    await mkdir(path.join(src, 'Project', 'Many'))
    for (let i = 0; i < 300; i++) await writeFile(path.join(src, 'Project', 'Many', `still-${String(i).padStart(3, '0')}-with-a-rather-long-descriptive-name.txt`), `frame ${i}`)
    const prep = await prepareDataDiscBurn([path.join(src, 'Project')], 'MM Fixture')
    assert.equal(prep.ok, true, prep.problems.join())
    const iso = path.join(dir, 'out.iso')
    const r = await writeDataDiscIso(prep.plan!, iso)
    assert.equal(r.ok, true, JSON.stringify(r.events.filter((e) => e.phase === 'error')))
    const ev = r.events.find((e) => e.phase === 'data-image') as { blocks: number; blockSize: number; fileSystems: number }
    console.log('IMAPI2 data image:', JSON.stringify(ev), 'estimate:', prep.plan!.estimateBytes)
    const bytes = await readFile(iso)
    assert.equal(bytes.length, ev.blocks * ev.blockSize)
    assert.ok(bytes.length <= prep.plan!.estimateBytes, 'the estimate must not be below the real image')
    assert.ok(bytes.indexOf(clip) > 0, 'clip data is in the image')
    assert.ok(bytes.indexOf(Buffer.from('MM-DATA-DISC-FIXTURE')) > 0)
    assert.ok(bytes.indexOf(Buffer.from('MM FIXTURE')) > 0 || bytes.indexOf(Buffer.from('MM_FIXTURE')) > 0 || bytes.indexOf(Buffer.from('M\0M\0 \0F\0')) > 0, 'volume label written')
    const again = await writeDataDiscIso(prep.plan!, iso)
    assert.equal(again.ok, false, 'an existing ISO is never overwritten')
    const drives = await listDataBurners()
    console.log('IMAPI2 data drives:', JSON.stringify(drives))
    assert.equal(drives.ok, true, drives.error ?? '')
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
