import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
// @ts-expect-error plain .mjs helper without types
import { findStrayFfmpeg } from '../scripts/dist-tree-check.mjs'
import { chooseTool } from '../src/shared/toolResolve'

test('bundled candidate wins over the fallback', () => {
  assert.equal(chooseTool('ffmpeg', ['a', 'b'], (p) => p === 'b', '/x/node_modules/ffmpeg-static/ffmpeg'), 'b')
})

test('dev: falls back to the npm binary when nothing bundled exists', () => {
  assert.equal(chooseTool('ffmpeg', ['a'], () => false, '/x/node_modules/ffmpeg-static/ffmpeg'), '/x/node_modules/ffmpeg-static/ffmpeg')
})

test('packaged: missing bundled tool is a clear error, not a silent fallback', () => {
  assert.throws(
    () => chooseTool('ffprobe', ['a'], () => false, 'C:/app/resources/app.asar/node_modules/ffprobe-static/bin/win32/x64/ffprobe.exe'),
    /Bundled ffprobe is missing/
  )
})

test('dist tree check flags stray npm ffmpeg/ffprobe binaries only', () => {
  const clean = mkdtempSync(join(tmpdir(), 'mm-dist-'))
  mkdirSync(join(clean, 'resources', 'ffmpeg'), { recursive: true })
  writeFileSync(join(clean, 'resources', 'ffmpeg', 'ffmpeg.exe'), 'x')
  mkdirSync(join(clean, 'resources', 'app.asar.unpacked', 'node_modules', 'ffmpeg-static'), { recursive: true })
  writeFileSync(join(clean, 'resources', 'app.asar.unpacked', 'node_modules', 'ffmpeg-static', 'index.js'), 'x')
  assert.deepEqual(findStrayFfmpeg(clean), [])

  const dirty = mkdtempSync(join(tmpdir(), 'mm-dist-'))
  const nm = join(dirty, 'resources', 'app.asar.unpacked', 'node_modules')
  mkdirSync(join(nm, 'ffmpeg-static'), { recursive: true })
  writeFileSync(join(nm, 'ffmpeg-static', 'ffmpeg.exe'), 'x')
  mkdirSync(join(nm, 'ffprobe-static', 'bin', 'win32', 'x64'), { recursive: true })
  writeFileSync(join(nm, 'ffprobe-static', 'bin', 'win32', 'x64', 'ffprobe.exe'), 'x')
  assert.equal(findStrayFfmpeg(dirty).length, 2)
  assert.deepEqual(findStrayFfmpeg(join(dirty, 'nope')), [])
})
