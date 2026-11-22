import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mkdtemp, readFile, rm, writeFile, readdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import sharp from 'sharp'
import { exportStill, openStill } from '../src/main/imageStudio'
import { PROTECTED_PREFIX } from '../src/shared/library'

sharp.cache(false) // Windows: cached file handles would block deleting the temp dir

const open = async (f: string) => sharp(f)

async function fixture(): Promise<{ dir: string; src: string }> {
  const dir = await mkdtemp(path.join(tmpdir(), 'mm-img-'))
  const src = path.join(dir, 'src.png')
  await sharp({ create: { width: 8, height: 6, channels: 3, background: '#336699' } }).png().toFile(src)
  return { dir, src }
}

test('exports PNG/JPEG/WebP as new files; source bytes unchanged; second export to the same name refused', async () => {
  const { dir, src } = await fixture()
  try {
    const before = await readFile(src)
    for (const [fmt, ext] of [['png', '.png'], ['jpeg', '.jpg'], ['webp', '.webp']] as const) {
      const out = path.join(dir, `out${ext}`)
      const r = await exportStill(src, out, { format: fmt, quality: 80 }, open)
      assert.deepEqual(r, { ok: true, path: out }, fmt)
      const meta = await sharp(out).metadata()
      assert.equal(meta.format, fmt)
      assert.equal(meta.width, 8)
      const again = await exportStill(src, out, { format: fmt, quality: 80 }, open)
      assert.equal(again.ok, false, `${fmt}: second export refused`)
    }
    assert.ok(before.equals(await readFile(src)), 'source bytes unchanged')
    assert.deepEqual((await readdir(dir)).sort(), ['out.jpg', 'out.png', 'out.webp', 'src.png'], 'no .part left over')
    const opened = await openStill(src, open)
    assert.ok(opened.ok && opened.width === 8 && opened.preview.startsWith('data:image/jpeg;base64,'))
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('refuses the source path and protected paths', async () => {
  const { dir, src } = await fixture()
  try {
    assert.equal((await exportStill(src, src, { format: 'png' }, open)).ok, false)
    const r = await exportStill(`${PROTECTED_PREFIX}00000000-0000-4000-8000-000000000000.png`, path.join(dir, 'p-edit.png'), { format: 'png' }, open)
    assert.equal(r.ok, false)
    assert.match(r.ok ? '' : r.reason, /protected/i)
    assert.deepEqual((await readdir(dir)).sort(), ['src.png'], 'nothing written for a protected source')
    await writeFile(path.join(dir, 'note.txt'), 'x')
    assert.equal((await exportStill(path.join(dir, 'note.txt'), path.join(dir, 'n.png'), { format: 'png' }, open)).ok, false)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
