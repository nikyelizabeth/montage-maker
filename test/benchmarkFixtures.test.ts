import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtempSync, readdirSync, readFileSync, rmSync, existsSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const generator = fileURLToPath(new URL('../scripts/benchmark-fixtures.mjs', import.meta.url))

test('benchmark generator creates deterministic fixtures only in its output directory', () => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'mm-benchmark-fixtures-'))
  const expected = ['gradient-checker.ppm', 'manifest.json', 'script-100-scenes.md', 'stereo-markers.wav']
  const sentinel = path.join(root, 'keep.txt')
  try {
    writeFileSync(sentinel, 'untouched\n')
    const run = (directory: string) => {
      const result = spawnSync(process.execPath, [generator, '--output', directory], {
        cwd: root, encoding: 'utf8', timeout: 30000
      })
      assert.ifError(result.error)
      assert.equal(result.status, 0, result.stderr)
      assert.equal(result.stderr, '')
      return JSON.parse(result.stdout)
    }
    const first = path.join(root, 'first')
    const second = path.join(root, 'second')
    const manifest = run(first)
    assert.deepEqual(run(second), manifest)
    assert.deepEqual(run(first), manifest, 'repeating into the same directory is idempotent')
    assert.equal(manifest.formatVersion, 1)
    assert.deepEqual(manifest.files.map((file: { name: string }) => file.name).sort(), expected.filter(name => name !== 'manifest.json'))
    for (const directory of [first, second]) {
      assert.deepEqual(readdirSync(directory).sort(), expected)
      assert.deepEqual(JSON.parse(readFileSync(path.join(directory, 'manifest.json'), 'utf8')), manifest)
    }
    for (const name of expected) {
      assert.deepEqual(readFileSync(path.join(first, name)), readFileSync(path.join(second, name)), name)
    }
    for (const file of manifest.files) {
      const bytes = readFileSync(path.join(first, file.name))
      assert.equal(bytes.length, file.byteLength, file.name)
      assert.equal(createHash('sha256').update(bytes).digest('hex'), file.sha256, file.name)
    }
    assert.equal(readFileSync(path.join(first, 'stereo-markers.wav')).length, 44 + 48000 * 4 * 2 * 2)
    assert.equal(readFileSync(path.join(first, 'gradient-checker.ppm')).length, Buffer.byteLength('P6\n256 144\n255\n') + 256 * 144 * 3)
    const document = readFileSync(path.join(first, 'script-100-scenes.md'), 'utf8')
    assert.equal(document.match(/^## Scene \d{3}$/gm)?.length, 100)
    assert.deepEqual(readdirSync(root).sort(), ['first', 'keep.txt', 'second'])
    assert.equal(readFileSync(sentinel, 'utf8'), 'untouched\n')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
  assert.equal(existsSync(root), false)
})
