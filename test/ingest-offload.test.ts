import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, readdirSync, rmSync, utimesSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { runOffload, scanSource, PROTECTED_OFFLOAD_REFUSAL } from '../src/main/ingest/offload'
import { ejectAfterVerify } from '../src/main/ingest/eject'
import { ejectAllowed, organisedPath, dayFolder, isMediaName } from '../src/shared/ingest/types'

function fixture(): { root: string; card: string; a: string; b: string; snap: () => string } {
  const root = mkdtempSync(join(tmpdir(), 'mm-ingest-'))
  const card = join(root, 'card')
  const a = join(root, 'a')
  const b = join(root, 'b')
  for (const d of [card, a, b]) mkdirSync(d, { recursive: true })
  mkdirSync(join(card, 'DCIM', '100CAM'), { recursive: true })
  writeFileSync(join(card, 'DCIM', '100CAM', 'C0001.MP4'), Buffer.alloc(3 * 1024 * 1024 + 17, 7))
  writeFileSync(join(card, 'DCIM', '100CAM', 'C0002.MP4'), Buffer.from('second clip'))
  writeFileSync(join(card, 'DCIM', '100CAM', 'C0002.THM'), 'thumb')
  utimesSync(join(card, 'DCIM', '100CAM', 'C0001.MP4'), new Date(2026, 5, 3, 12), new Date(2026, 5, 3, 12))
  const snap = (): string => {
    const out: string[] = []
    const walk = (d: string, r: string): void => {
      for (const e of readdirSync(d, { withFileTypes: true })) {
        const p = join(d, e.name)
        if (e.isDirectory()) walk(p, `${r}/${e.name}`)
        else out.push(`${r}/${e.name}:${readFileSync(p).toString('base64').length}`)
      }
    }
    walk(card, '')
    return out.sort().join('|')
  }
  return { root, card, a, b, snap }
}

test('scan keeps camera media only', async () => {
  const f = fixture()
  const m = await scanSource(f.card)
  assert.deepEqual(m.files.map((x) => x.rel), ['DCIM/100CAM/C0001.MP4', 'DCIM/100CAM/C0002.MP4'])
  rmSync(f.root, { recursive: true, force: true })
})

test('dual destination copy verifies, writes reports, allows eject, source untouched', async () => {
  const f = fixture()
  const before = f.snap()
  const r = await runOffload({ source: f.card, destinations: [f.a, f.b], organise: 'camera-day-reel', camera: 'A cam' })
  assert.equal(r.allVerified, true)
  assert.equal(r.totals.verified, 2)
  assert.equal(f.snap(), before)
  for (const d of [f.a, f.b]) {
    const p = join(d, 'A cam', '2026-06-03', '100CAM', 'C0001.MP4')
    assert.ok(existsSync(p), p)
    assert.equal(readFileSync(p).length, 3 * 1024 * 1024 + 17)
    assert.ok(readdirSync(d).some((n) => n.startsWith('ingest-report-') && n.endsWith('.txt')))
  }
  assert.equal(ejectAllowed(r), true)
  let ejected = ''
  const e = await ejectAfterVerify(r, async (root) => ((ejected = root), { ok: true }))
  assert.equal(e.ok, true)
  assert.equal(ejected, f.card)
  rmSync(f.root, { recursive: true, force: true })
})

test('missing destination: refused before any copy, source untouched', async () => {
  const f = fixture()
  const before = f.snap()
  const r = await runOffload({ source: f.card, destinations: [f.a, join(f.root, 'unplugged')] })
  assert.match(r.refused ?? '', /isn't available/)
  assert.equal(r.allVerified, false)
  assert.equal(readdirSync(f.a).length, 0)
  assert.equal(f.snap(), before)
  assert.equal((await ejectAfterVerify(r, async () => ({ ok: true }))).ok, false)
  rmSync(f.root, { recursive: true, force: true })
})

test('checksum mismatch: bad copy removed, report fails, eject refused', async () => {
  const f = fixture()
  const before = f.snap()
  const r = await runOffload({
    source: f.card, destinations: [f.a, f.b],
    afterWrite: ({ destIndex, tmpPath, rel }) => {
      if (destIndex === 1 && rel.endsWith('C0002.MP4')) writeFileSync(tmpPath, 'corrupt')
    }
  })
  assert.equal(r.allVerified, false)
  const bad = r.files.find((x) => x.rel.endsWith('C0002.MP4'))!
  assert.equal(bad.dest[0]!.status, 'verified')
  assert.equal(bad.dest[1]!.status, 'mismatch')
  assert.equal(existsSync(join(f.b, 'DCIM', '100CAM', 'C0002.MP4')), false)
  assert.equal(existsSync(join(f.b, 'DCIM', '100CAM', 'C0002.MP4.mmpart')), false)
  assert.equal(f.snap(), before)
  assert.equal(ejectAllowed(r), false)
  assert.equal((await ejectAfterVerify(r, async () => ({ ok: true }))).ok, false)
  assert.match(readFileSync(join(f.a, readdirSync(f.a).find((n) => n.endsWith('.txt'))!), 'utf8'), /NOT fully verified/)
  rmSync(f.root, { recursive: true, force: true })
})

test('partial copy: destination fails mid-run, other destination kept, not all verified', async () => {
  const f = fixture()
  const before = f.snap()
  // Block the second file's folder on destination B by putting a file where the folder must go.
  mkdirSync(join(f.b, 'DCIM'), { recursive: true })
  writeFileSync(join(f.b, 'DCIM', '100CAM'), 'i am a file, not a folder')
  const r = await runOffload({ source: f.card, destinations: [f.a, f.b] })
  assert.equal(r.allVerified, false)
  assert.ok(r.files.every((x) => x.dest[0]!.status === 'verified'))
  assert.ok(r.files.every((x) => x.dest[1]!.status === 'missing-dest'))
  assert.equal(f.snap(), before)
  assert.equal(ejectAllowed(r), false)
  rmSync(f.root, { recursive: true, force: true })
})

test('cancel mid-copy: partial removed, source untouched, eject refused', async () => {
  const f = fixture()
  const before = f.snap()
  const ac = new AbortController()
  const r = await runOffload({ source: f.card, destinations: [f.a, f.b], signal: ac.signal, onChunk: () => ac.abort() })
  assert.equal(r.cancelled, true)
  assert.equal(r.allVerified, false)
  const left = (d: string): string[] => {
    const out: string[] = []
    const walk = (p: string): void => {
      for (const e of readdirSync(p, { withFileTypes: true })) (e.isDirectory() ? walk(join(p, e.name)) : out.push(e.name))
    }
    walk(d)
    return out.filter((n) => !n.startsWith('ingest-report-'))
  }
  assert.deepEqual(left(f.a), [])
  assert.deepEqual(left(f.b), [])
  assert.equal(f.snap(), before)
  assert.equal(ejectAllowed(r), false)
  rmSync(f.root, { recursive: true, force: true })
})

test('protected project: refused, nothing written', async () => {
  const f = fixture()
  const r = await runOffload({ source: f.card, destinations: [f.a], protectedActive: true })
  assert.equal(r.refused, PROTECTED_OFFLOAD_REFUSAL)
  assert.equal(readdirSync(f.a).length, 0)
  rmSync(f.root, { recursive: true, force: true })
})

test('existing different file is never overwritten; identical is already-there', async () => {
  const f = fixture()
  mkdirSync(join(f.a, 'DCIM', '100CAM'), { recursive: true })
  writeFileSync(join(f.a, 'DCIM', '100CAM', 'C0002.MP4'), 'something else')
  const r1 = await runOffload({ source: f.card, destinations: [f.a] })
  assert.equal(readFileSync(join(f.a, 'DCIM', '100CAM', 'C0002.MP4'), 'utf8'), 'something else')
  assert.equal(r1.files.find((x) => x.rel.endsWith('C0002.MP4'))!.dest[0]!.status, 'exists-different')
  assert.equal(r1.allVerified, false)
  const g = fixture()
  await runOffload({ source: g.card, destinations: [g.a] })
  const r2 = await runOffload({ source: g.card, destinations: [g.a] })
  assert.equal(r2.allVerified, true)
  assert.ok(r2.files.every((x) => x.dest[0]!.status === 'already-there'))
  rmSync(f.root, { recursive: true, force: true })
  rmSync(g.root, { recursive: true, force: true })
})

test('destination on the card is refused', async () => {
  const f = fixture()
  const r = await runOffload({ source: f.card, destinations: [join(f.card, 'DCIM')] })
  assert.match(r.refused ?? '', /on the card/)
  rmSync(f.root, { recursive: true, force: true })
})

test('organise paths use only card metadata', () => {
  const file = { rel: 'DCIM/100CAM/C1.MP4', size: 1, mtimeMs: new Date(2026, 0, 9, 8).getTime() }
  assert.equal(dayFolder(file.mtimeMs), '2026-01-09')
  assert.equal(organisedPath(file, 'none', 'x'), 'DCIM/100CAM/C1.MP4')
  assert.equal(organisedPath(file, 'day', 'x'), '2026-01-09/C1.MP4')
  assert.equal(organisedPath(file, 'camera-day-reel', 'Cam: B'), 'Cam_ B/2026-01-09/100CAM/C1.MP4')
  assert.equal(organisedPath(file, 'camera-day-reel', null), '2026-01-09/100CAM/C1.MP4')
  assert.equal(isMediaName('a.THM'), false)
})
