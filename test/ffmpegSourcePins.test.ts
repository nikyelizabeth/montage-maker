import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

/**
 * FFmpeg corresponding-source pins (scripts/ffmpeg/versions.json): every source is pinned by sha256, SVT-AV1 4.3.0 to the
 * owner-requested download of 2026-11-14 (CURRENT-RULES 2026-11-14; artifacts/ffmpeg/src/DOWNLOADED-2026-11-14.txt), and every archive already cached in
 * artifacts/ffmpeg/src matches its pin (read-only: the build would delete a mismatching cached file).
 */
const root = join(import.meta.dirname, '..')
const versions = JSON.parse(readFileSync(join(root, 'scripts/ffmpeg/versions.json'), 'utf8')) as {
  ffmpeg: { version: string; url: string; sha256: string | null }
  libraries: { id: string; version: string; url: string; sha256: string | null; required: boolean }[]
}
const items = [{ id: 'ffmpeg', ...versions.ffmpeg }, ...versions.libraries]

/** Same naming as scripts/ffmpeg/build.mjs archiveName. */
function archiveName(url: string, id: string, version: string): string {
  const base = new URL(url).pathname.split('/').filter(Boolean).pop() || `${id}-${version}.tar.gz`
  return base === 'download' ? `${id}-${version}.tar.gz` : base
}

test('every FFmpeg source is pinned by sha256', () => {
  for (const it of items) assert.match(it.sha256 ?? '', /^[0-9a-f]{64}$/, `${it.id} has no sha256 pin`)
  assert.equal(versions.libraries.find((l) => l.id === 'svt-av1')?.sha256, '687da7bc19b7f1bc8a18325d4ce2a468ecb41e3e59a807a5bd3393c537c95363')
})

test('cached source archives match their pins', () => {
  let checked = 0
  for (const it of items) {
    const p = join(root, 'artifacts/ffmpeg/src', archiveName(it.url, it.id, it.version))
    if (!existsSync(p)) continue
    assert.equal(createHash('sha256').update(readFileSync(p)).digest('hex'), it.sha256, `${it.id}: ${p}`)
    checked++
  }
  console.log(`checked ${checked}/${items.length} cached archives`)
})
