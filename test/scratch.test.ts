import assert from 'node:assert/strict'
import { mkdtempSync, readdirSync, readFileSync, existsSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { after, before, describe, it } from 'node:test'

const tmp = mkdtempSync(path.join(os.tmpdir(), 'mm-scratch-'))
process.env['TEMP'] = tmp
process.env['TMP'] = tmp
process.env['TMPDIR'] = tmp

const MARKER = Buffer.from('PLAINTEXT-MARKER-0123456789-ABCDEFGH')

const walk = (dir: string): string[] =>
  !existsSync(dir)
    ? []
    : readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]))

describe('ephemeral encrypted scratch', () => {
  let s: typeof import('../src/main/scratch')
  before(async () => {
    s = await import('../src/main/scratch')
  })
  after(async () => {
    await s.destroyScratch()
  })

  it('writes encrypted bytes that read back, and never leaves the marker on disk', async () => {
    const f = await s.scratchPath('.jpg')
    await s.scratchWrite(f, Buffer.concat([MARKER, Buffer.alloc(200_000, 7)]))
    const raw = readFileSync(f)
    assert.equal(raw.indexOf(MARKER), -1)
    assert.equal((await s.scratchRead(f)).subarray(0, MARKER.length).equals(MARKER), true)
    const r = await s.openScratch(f)
    assert.equal((await r.read(0, MARKER.length - 1)).equals(MARKER), true)
    await r.close()
  })

  it('streams through a writer in pieces', async () => {
    const f = await s.scratchPath('.mp4')
    const w = await s.scratchWriter(f)
    await w.write(MARKER)
    await w.write(Buffer.alloc(150_000, 1))
    await w.finish()
    for (const file of walk(s.scratchRoot())) assert.equal(readFileSync(file).indexOf(MARKER), -1)
    assert.equal((await s.scratchRead(f)).length, MARKER.length + 150_000)
  })

  it('after destroy an old file cannot be opened, an open reader stops, and the folder is gone', async () => {
    const f = await s.scratchPath('.bin')
    await s.scratchWrite(f, MARKER)
    const r = await s.openScratch(f)
    await s.destroyScratch()
    await assert.rejects(() => s.openScratch(f), /closed/)
    await assert.rejects(() => s.scratchRead(f), /closed/)
    await assert.rejects(() => r.read(0, 3))
    assert.equal(existsSync(s.scratchRoot()), false)
    assert.equal(s.scratchActive(), false)
  })

  it('a new session after reset uses a different key and cannot open the old file', async () => {
    s.resetScratch()
    const a = await s.scratchPath('.x')
    await s.scratchWrite(a, MARKER)
    const before = readFileSync(a)
    await s.destroyScratch()
    s.resetScratch()
    const b = await s.scratchPath('.x')
    await s.scratchWrite(b, MARKER)
    await assert.rejects(() => s.openScratch(a))
    assert.notEqual(before.length, 0)
  })
})
