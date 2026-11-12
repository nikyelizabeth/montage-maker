import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { FFMPEG, FFPROBE } from '../src/main/ffmpeg'

test('FFMPEG/FFPROBE resolve to existing executables', () => {
  assert.ok(existsSync(FFMPEG), `missing FFMPEG at ${FFMPEG}`)
  assert.ok(existsSync(FFPROBE), `missing FFPROBE at ${FFPROBE}`)
})

test('prefers self-built vendor or artifacts binaries when present', () => {
  const vendor = path.join(process.cwd(), 'vendor', 'ffmpeg', 'ffmpeg.exe')
  const artifacts = path.join(process.cwd(), 'artifacts', 'ffmpeg', 'bin', 'ffmpeg.exe')
  if (!existsSync(vendor) && !existsSync(artifacts)) {
    // Fallback path still valid for clones without build:ffmpeg.
    assert.match(FFMPEG.replace(/\\/g, '/'), /ffmpeg-static|ffmpeg\.exe/)
    return
  }
  const norm = FFMPEG.replace(/\\/g, '/')
  assert.ok(
    norm.includes('/vendor/ffmpeg/') || norm.includes('/artifacts/ffmpeg/bin/'),
    `expected self-built path, got ${FFMPEG}`
  )
  assert.equal(path.basename(FFMPEG), 'ffmpeg.exe')
  assert.equal(path.basename(FFPROBE), 'ffprobe.exe')
})
