import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { isRunWorkFolder, readsProtectedContent, renderDirs } from '../src/main/privateRender'
import { isInsideAny } from '../src/main/mediaProtocol'
import { recordedSource, withStreamTags, type SplitSource } from '../src/shared/split'

test('an export without protected content keeps the shared render cache and work folder', async () => {
  const shared = { cache: path.join('C:', 'data', 'render-cache'), work: async () => 'shared-work' }
  const d = renderDirs(shared)
  assert.equal(d, shared)
  assert.equal(d.cache, shared.cache)
  assert.equal(await d.work(), 'shared-work')
})

test('an export of protected content puts its clips, composites and work folder in its private folder only', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'mm-private-'))
  try {
    const priv = path.join(root, 'job-1')
    const shared = { cache: path.join(root, 'render-cache'), work: async () => path.join(root, 'shared-work') }
    const d = renderDirs(shared, priv)
    assert.equal(path.dirname(d.cache), priv)
    assert.notEqual(d.cache, shared.cache)
    const work = await d.work()
    assert.equal(path.dirname(work), priv)
    assert.ok(path.basename(work).startsWith('render-'))
    // Something like a segment, a composite and a lane file.
    await writeFile(path.join(work, 'lane_0_0.mp4'), 'x')
    await mkdir(d.cache, { recursive: true })
    await writeFile(path.join(d.cache, 'abc.mp4'), 'x')
    await writeFile(path.join(d.cache, 'scene_def.mp4'), 'x')
    // Nothing went to the shared places.
    assert.equal(existsSync(shared.cache), false)
    assert.equal(existsSync(path.join(root, 'shared-work')), false)
    // Removing the one folder removes all of it (what the job does when its run ends).
    await rm(priv, { recursive: true, force: true })
    assert.deepEqual(await readdir(root), [])
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('exports read protected content with a project password or any protected Library item', () => {
  const plain = { media: [{ path: 'C:\\clips\\a.mp4' }], audio: [], texts: ['a caption'] }
  assert.equal(readsProtectedContent(plain), false)
  assert.equal(readsProtectedContent(plain, null), false)
  assert.equal(readsProtectedContent(plain, 'ab'.repeat(16)), true)
  assert.equal(readsProtectedContent({ media: [{ path: 'mmlib:12345678-1234-1234-1234-123456789abc.mp4' }] }), true)
  assert.equal(readsProtectedContent({ layerMedia: [{ path: 'mmlib:12345678-1234-1234-1234-123456789abc.png' }] }), true)
  assert.equal(readsProtectedContent({ audio: [{ path: 'mmlib:12345678-1234-1234-1234-123456789abc.mp3' }] }), true)
})

test('start-up removes every export and sample work folder, and only those', () => {
  for (const n of ['render-AbC123', 'sample-x9Y8z7', 'split-subs-Qw12er']) assert.equal(isRunWorkFolder(n), true, n)
  for (const n of ['staging', 'library-out', 'loudness-abc', 'bench-abc', 'hwtest-abc', 'render-', 'renderx-abc', 'graph-1.txt']) {
    assert.equal(isRunWorkFolder(n), false, n)
  }
})

const source = (p: string): SplitSource => ({
  path: p,
  size: 10,
  mtimeMs: 1,
  format: 'matroska,webm',
  duration: 60,
  fps: 25,
  vfr: false,
  frames: 1500,
  start: 0,
  bitrate: null,
  streams: [
    { index: 0, type: 'video', codec: 'h264', title: 'Holiday at Grandma’s', language: 'und', width: 1920, height: 1080 },
    { index: 1, type: 'audio', codec: 'aac', title: 'Commentary by Sam', language: 'eng', channels: 2 },
    { index: 2, type: 'subtitle', codec: 'subrip', title: 'Names', language: 'Private notes in English' },
    { index: 3, type: 'subtitle', codec: 'ass', language: 'pt-BR' }
  ]
})

test('split jobs of protected items record no stream titles and only short language codes', () => {
  const rec = recordedSource(source('mmlib:12345678-1234-1234-1234-123456789abc.mkv'))
  assert.equal(JSON.stringify(rec).includes('Holiday'), false)
  assert.equal(JSON.stringify(rec).includes('Sam'), false)
  assert.equal(JSON.stringify(rec).includes('Private notes'), false)
  assert.deepEqual(
    rec.streams.map((s) => [s.title, s.language]),
    [
      [undefined, 'und'],
      [undefined, 'eng'],
      [undefined, undefined],
      [undefined, 'pt-BR']
    ]
  )
  assert.equal(rec.streams[0].width, 1920)
  assert.equal(rec.streams[1].channels, 2)
  // Ordinary files are recorded as they are.
  const plain = source('C:\\videos\\a.mkv')
  assert.equal(recordedSource(plain), plain)
})

test('a protected split gets its stream titles back from the file when it runs', () => {
  const full = source('mmlib:12345678-1234-1234-1234-123456789abc.mkv')
  const rec = recordedSource(full)
  const run = withStreamTags(rec, full)
  assert.deepEqual(
    run.streams.map((s) => [s.title, s.language]),
    full.streams.map((s) => [s.title, s.language])
  )
  // A stream that doesn't match any more keeps what was recorded.
  const changed = { ...full, streams: full.streams.map((s) => (s.index === 1 ? { ...s, codec: 'opus' } : s)) }
  assert.equal(withStreamTags(rec, changed).streams[1].title, undefined)
  // The record itself is unchanged.
  assert.equal(rec.streams[1].title, undefined)
})

test('the media protocol decrypts .mmenc files only inside the Library cache and object folders', () => {
  const root = path.resolve(tmpdir(), 'Lib')
  const roots = [path.join(root, 'cache'), path.join(root, 'objects')]
  assert.equal(isInsideAny(path.join(root, 'cache', 'abc', 'thumbs', 'x.jpg.mmenc'), roots), true)
  assert.equal(isInsideAny(path.join(root, 'objects', 'ab', 'abcdef'), roots), true)
  assert.equal(isInsideAny(path.join(root, 'cache'), roots), false)
  assert.equal(isInsideAny(path.join(root, 'cache', '..', 'manifest.mmenc'), roots), false)
  assert.equal(isInsideAny(path.join(root, 'cache2', 'x.mmenc'), roots), false)
  assert.equal(isInsideAny(path.join(tmpdir(), 'Downloads', 'x.mmenc'), roots), false)
  assert.equal(isInsideAny(path.join(root, 'cache', 'abc', '..', '..', '..', 'x.mmenc'), roots), false)
  if (process.platform === 'win32') assert.equal(isInsideAny(path.join(root, 'CACHE', 'a', 'x.mmenc').toUpperCase(), roots), true)
})
