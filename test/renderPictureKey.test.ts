import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { encoderTag, evictionOrder, overlaysKey, pictureFamily, pictureFileName, pictureKey, PICTURE_VERSION, type PictureKeyInput } from '../src/main/pictureKey'

/** PERF-export-picture-stream-cache-remux (3514na) cp1: the picture stream's key. */
const base: PictureKeyInput = {
  mode: 'single',
  scenes: ['scene-a'],
  overlays: null,
  cut: null,
  frames: 600,
  fps: 30,
  width: 1920,
  height: 1080,
  format: { video: 'h264', container: 'mp4' },
  encoder: encoderTag('x264', ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-threads', '1']),
  quality: 'standard',
  hdrMeta: null
}
const k0 = pictureKey(base)

test('version 1, hex key, picture_ file name', () => {
  assert.equal(PICTURE_VERSION, 1)
  assert.match(k0, /^[0-9a-f]{40}$/)
  assert.equal(pictureFileName(k0, '.mp4'), `picture_${k0}.mp4`)
  assert.equal(pictureKey({ ...base }), k0, 'pure: same input, same key')
})

test('changes for picture, quality, encoder, overlay and range changes', () => {
  const changed: [string, Partial<PictureKeyInput>][] = [
    ['picture (scene key)', { scenes: ['scene-b'] }],
    ['scene order', { mode: 'scenes', scenes: ['a', 'b'] }],
    ['mode', { mode: 'scenes' }],
    ['quality', { quality: 'high' }],
    ['encoder', { encoder: encoderTag('nvenc', ['-c:v', 'h264_nvenc', '-cq', '21']) }],
    ['encoder setting', { encoder: encoderTag('x264', ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '17']) }],
    ['overlay', { overlays: 'ov-1' }],
    ['range', { cut: { f0: 30, f1: 300 } }],
    ['range end', { cut: { f0: 0, f1: 599 } }],
    ['frames', { frames: 601 }],
    ['fps', { fps: 25 }],
    ['size', { width: 1280, height: 720 }],
    ['video codec', { format: { video: 'hevc', container: 'mp4' } }],
    ['container family', { format: { video: 'h264', container: 'mkv' } }],
    ['HDR metadata', { hdrMeta: { maxCll: 1000 } }]
  ]
  const seen = new Set([k0])
  for (const [what, d] of changed) {
    const k = pictureKey({ ...base, ...d })
    assert.notEqual(k, k0, what)
    seen.add(k)
  }
  assert.equal(seen.size, changed.length + 1, 'every change gives its own key')
  assert.notEqual(pictureKey({ ...base, overlays: 'ov-1' }), pictureKey({ ...base, overlays: 'ov-2' }), 'overlay content')
})

test('does NOT change for an audio-only or same-family container change', () => {
  // The key has no audio input at all: a mix, audio codec or bitrate change can't reach it.
  assert.equal(pictureKey({ ...base, format: { video: 'h264', container: 'mov' } }), k0, 'mp4 -> mov')
  assert.equal(pictureKey({ ...base, format: { video: 'h264', container: 'm4v' as 'mp4' } }), k0, 'mp4 -> m4v')
  // Only `video` and `container` of the format are read: the label/audio codec of a format don't matter.
  const fmt = { id: 'mp4-h264', label: 'x', container: 'mp4', ext: '.mp4', video: 'h264', audio: 'aac', note: '' } as const
  assert.equal(pictureKey({ ...base, format: { ...fmt, audio: 'pcm' } as unknown as PictureKeyInput['format'] }), k0, 'audio codec')
  // Thread counts and the GPU's device number don't change the stream.
  assert.equal(base.encoder, encoderTag('x264', ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-threads', '8']))
  assert.equal(encoderTag('nvenc', ['-c:v', 'h264_nvenc', '-gpu', '0', '-cq', '21']), encoderTag('nvenc', ['-c:v', 'h264_nvenc', '-gpu', '1', '-cq', '21']))
  assert.equal(encoderTag('x264', ['-x265-params', 'log-level=error:pools=4']), encoderTag('x264', ['-x265-params', 'log-level=error:pools=12']))
})

test('only MP4/MOV keep a picture stream (Matroska/WebM keep the single pass)', () => {
  assert.equal(pictureFamily({ container: 'mp4' }), 'isobmff')
  assert.equal(pictureFamily({ container: 'mov' }), 'isobmff')
  assert.equal(pictureFamily({ container: 'mkv' }), null)
  assert.equal(pictureFamily({ container: 'webm' }), null)
})

test('cache cap evicts picture streams before segments and scenes', () => {
  const order = evictionOrder([
    { name: 'abc.mp4', mtime: 1 },
    { name: `picture_${k0}.mp4`, mtime: 5 },
    { name: 'scene_x.mp4', mtime: 2 },
    { name: 'picture_old.mp4', mtime: 3 }
  ]).map((f) => f.name)
  assert.deepEqual(order, ['picture_old.mp4', `picture_${k0}.mp4`, 'abc.mp4', 'scene_x.mp4'])
})

test('overlaysKey: independent of the work folder, follows written and read files', async () => {
  const root = mkdtempSync(join(tmpdir(), 'mm-pick-'))
  try {
    const ext = join(root, 'logo.png')
    writeFileSync(ext, 'logo-v1')
    const stats = new Map<string, { size: number; mtimeMs: number }>([[ext, { size: 7, mtimeMs: 1000 }]])
    const statOf = async (f: string): Promise<{ size: number; mtimeMs: number } | null> => stats.get(f) ?? null
    const run = async (name: string, text: string): Promise<string | null> => {
      const work = join(root, name)
      mkdirSync(join(work, 'text'), { recursive: true })
      const png = join(work, 'text', 't1_b0.png')
      const list = join(work, 'text', 'text_t1.txt')
      writeFileSync(png, text)
      writeFileSync(list, `file '${png.replace(/\\/g, '/')}'\nduration 1\n`)
      const plan = {
        inputs: ['-loop', '1', '-i', ext, '-f', 'concat', '-safe', '0', '-i', list],
        graph: (a: string, b: string, n: number) => `[${n}:v]scale=100:50[l];${a}[l]overlay=10:10${b}`
      }
      return overlaysKey(plan, work, [png, list], statOf, null)
    }
    const a = await run('render-aaa', 'hello')
    const b = await run('render-bbb', 'hello')
    assert.ok(a)
    assert.equal(a, b, 'another run (another work folder), same overlays: same key')
    assert.notEqual(await run('render-ccc', 'hello!'), a, 'a changed text image changes the key')
    stats.set(ext, { size: 7, mtimeMs: 2000 })
    assert.notEqual(await run('render-ddd', 'hello'), a, 'a changed layer file changes the key')
    assert.equal(await overlaysKey(null, root, [], statOf, null), null, 'no overlays: null')
    const gone = { inputs: ['-i', join(root, 'missing.png')], graph: () => '[in]null[out]' }
    assert.notEqual(await overlaysKey(gone, root, [], statOf, null), await overlaysKey(gone, root, [], statOf, null), 'an unreadable input never hits')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
