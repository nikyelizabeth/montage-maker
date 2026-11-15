import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { destroyScratch, resetScratch, scratchPath, scratchRouting, setScratchRoot } from '../src/main/scratch'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { cleanJ2k, j2kOutputExt, j2kPixFmt, j2kProblem, j2kSequenceName, j2kVideoFilter, J2K_DEFAULTS, j2kSizeRatio, j2kResultLine, scaleJ2kSize, type J2kOptions } from '../src/shared/jpeg2000'
import {
  advancedExportFormats, DEFAULT_FORMAT, EXPORT_FORMATS, exportFormat, exportOutputExt, formatAvailability, formatBackends, hdrRefusal, j2kRequestProblem,
  offeredExportFormats, resolveExportFormatId, workflowCategory
} from '../src/shared/exportFormats'
import { formatEncodeArgs, J2K_INTERMEDIATE_ARGS, PROBE_NAMES } from '../src/main/encoderArgs'
import { CPU_ENCODER } from '../src/shared/perf'
import { j2kPartPath, j2kTranscodeArgs, writeJ2kMaster } from '../src/main/jpeg2000Export'
import * as store from '../src/renderer/src/store/project'
import { editExportDraft, getExportDraft, resolveExport } from '../src/renderer/src/store/exportRequest'
import { DEFAULT_RENDER_SETTINGS } from '../src/shared/types'

const J2K = exportFormat('j2k-master')
const opts = (o: Partial<J2kOptions>): J2kOptions => ({ ...J2K_DEFAULTS, ...o })

test('estimate (3514mb1a): quality and bit depth change the J2K size; sound and the default stay', () => {
  assert.equal(j2kSizeRatio(J2K_DEFAULTS), 1, 'the estimate prior is 12-bit lossless')
  assert.ok(j2kSizeRatio(opts({ mode: 'visually-lossless' })) < 1)
  assert.ok(Math.abs(j2kSizeRatio(opts({ mode: 'visually-lossless' })) - 0.58) < 0.01, 'measured cp3: 103-105 MB vs 181 MB')
  assert.ok(j2kSizeRatio(opts({ depth: 8 })) < j2kSizeRatio(J2K_DEFAULTS))
  assert.ok(j2kSizeRatio(opts({ depth: 16 })) > 1)
  assert.equal(j2kSizeRatio(opts({ colour: 'xyz', depth: 8 })), 1, 'X′Y′Z′ is always 12-bit')
  // A fileSize-shaped estimate: 80 MB picture + 8 MB sound.
  const s = { low: 60e6, mid: 88e6, high: 130e6, videoBytes: { low: 52e6, mid: 80e6, high: 122e6 }, audioBytes: 8e6, kind: 'content' as const }
  assert.equal(scaleJ2kSize(s, 1), s)
  const vl = scaleJ2kSize(s, j2kSizeRatio(opts({ mode: 'visually-lossless' })))
  const b8 = scaleJ2kSize(s, j2kSizeRatio(opts({ depth: 8 })))
  assert.ok(vl.mid < s.mid && b8.mid < s.mid && vl.low < s.low && vl.high < s.high)
  assert.ok(Math.abs(vl.mid - (88e6 - 80e6 + 80e6 * 0.58)) < 1, 'only the picture part scales')
  assert.equal(vl.audioBytes, 8e6)
  assert.equal(vl.kind, 'content')
})

test('result line (3514mb1a): names the sequence folder and its WAV, or the MXF file; nothing for other outputs', () => {
  const seq = j2kResultLine('C:\\Out\\Film_j2k')!
  assert.equal(seq.kind, 'sequence')
  assert.equal(seq.name, 'Film_j2k')
  assert.match(seq.text, /^Folder Film_j2k \(one picture file per frame, plus Film\.wav\)$/)
  const silent = j2kResultLine('C:\\Out\\Film_j2k', { hasSound: false })!
  assert.equal(silent.kind, 'sequence')
  assert.match(silent.text, /^Folder Film_j2k \(one picture file per frame\)$/)
  assert.doesNotMatch(silent.text, /\.wav/)
  const mxf = j2kResultLine('C:/Out/Film.mxf')!
  assert.equal(mxf.kind, 'mxf')
  assert.match(mxf.text, /^MXF file Film\.mxf/)
  assert.equal(j2kResultLine('C:\\Out\\Film.mp4'), null)
  assert.equal(j2kResultLine('C:\\Out\\_j2k'), null)
})

test('format entry: advanced-only, private-only, lossless-master category, FFV1 MOV intermediate; defaults untouched', () => {
  assert.equal(DEFAULT_FORMAT, 'mp4-h264')
  assert.equal(J2K.id, 'j2k-master')
  assert.equal(J2K.label, 'JPEG 2000 master')
  assert.equal(workflowCategory(J2K), 'lossless-master')
  // Normal view, setup wizard and Split tool lists never show it; the Advanced view does in private builds only.
  assert.ok(!offeredExportFormats({ hevcEncode: true }).some((f) => f.id === 'j2k-master'))
  assert.deepEqual(offeredExportFormats({ hevcEncode: true }).map((f) => f.id), EXPORT_FORMATS.filter((f) => f.id !== 'j2k-master').map((f) => f.id))
  assert.ok(advancedExportFormats({ hevcEncode: true, jpeg2000Encode: true }).some((f) => f.id === 'j2k-master'))
  assert.ok(!advancedExportFormats({ hevcEncode: false, jpeg2000Encode: false }).some((f) => f.id === 'j2k-master'))
  // A saved J2K format in a public-safe build exports as the default.
  assert.equal(resolveExportFormatId('j2k-master', { hevcEncode: false, jpeg2000Encode: false }).id, DEFAULT_FORMAT)
  assert.equal(resolveExportFormatId('j2k-master', { hevcEncode: true, jpeg2000Encode: true }).id, 'j2k-master')
  // Registry: implemented, private only.
  assert.equal(formatBackends(J2K, { profile: 'private', os: 'win', present: null }).video.backend?.encoder, 'jpeg2000')
  assert.equal(formatBackends(J2K, { profile: 'public-safe', os: 'win', present: null }).video.backend, null)
  // The pipeline's file is FFV1 (validated as such); other formats' arguments unchanged.
  const a = formatEncodeArgs(J2K, CPU_ENCODER, { quality: 'standard', preset: 'veryfast', threads: 4 }, false)
  assert.deepEqual(a.codec, J2K_INTERMEDIATE_ARGS('4'))
  assert.equal(PROBE_NAMES.jpeg2000, 'ffv1')
  assert.deepEqual(formatEncodeArgs(exportFormat('mov-prores'), CPU_ENCODER, { quality: 'standard', preset: 'veryfast', threads: 4 }, false).codec, ['-c:v', 'prores_ks', '-profile:v', '2', '-pix_fmt', 'yuv422p10le', '-threads', '4'])
  assert.match(hdrRefusal(J2K, { transfer: 'pq' } as never)!, /SDR/)
})

test('Colour option / reason use prime marks X′Y′Z′ (3514mb1c N4)', () => {
  const reason = j2kProblem({ ...J2K_DEFAULTS, colour: 'xyz', depth: 16 })!
  assert.match(reason, /X′Y′Z′/)
  assert.equal(reason.includes("X'Y'Z'"), false)
})

test('options: cleanJ2k repairs X′Y′Z′, names, refusals', () => {
  assert.deepEqual(cleanJ2k(undefined), J2K_DEFAULTS)
  assert.deepEqual(cleanJ2k({ colour: 'xyz', depth: 8, fileType: 'jp2', wrapper: 'sequence' }), { mode: 'lossless', depth: 12, colour: 'xyz', wrapper: 'sequence', fileType: 'j2c' })
  assert.deepEqual(cleanJ2k({ mode: 'bogus', depth: 11, wrapper: 'zip' }), J2K_DEFAULTS)
  assert.equal(j2kOutputExt({ wrapper: 'sequence' }), '_j2k')
  assert.equal(exportOutputExt(J2K, { j2k: opts({ wrapper: 'mxf' }) }), '.mxf')
  assert.equal(exportOutputExt(J2K, null), '_j2k')
  assert.equal(exportOutputExt(exportFormat('mp4-h264'), { j2k: opts({ wrapper: 'mxf' }) }), '.mp4')
  assert.equal(j2kSequenceName('Film (2)_j2k'), 'Film (2)')
  assert.equal(j2kPartPath('C:/o/Film.mxf', { wrapper: 'mxf' }), 'C:/o/Film.part.mxf')
  assert.equal(j2kPartPath('C:/o/Film_j2k', { wrapper: 'sequence' }), 'C:/o/Film_j2k.part')
  assert.match(j2kRequestProblem(J2K, { scope: 'range', split: { mode: 'equal', count: 2, over: 'all' } })!, /equal parts/)
  assert.match(j2kRequestProblem(J2K, { scope: 'full', versions: [{ kind: 'vertical' }] })!, /versions/)
  assert.equal(j2kRequestProblem(exportFormat('mp4-h264'), { scope: 'range', split: { mode: 'equal', count: 2, over: 'all' } }), null)
  const seq = j2kTranscodeArgs('in.mov', join('o', 'Film_j2k.part'), J2K_DEFAULTS, '', true)
  assert.ok(seq.includes(join('o', 'Film_j2k.part', 'Film_%06d.jp2')) && seq.includes(join('o', 'Film_j2k.part', 'Film.wav')))
  assert.ok(!j2kTranscodeArgs('in.mov', 'o.part.mxf', opts({ wrapper: 'mxf' }), '', false).includes('0:a:0'))
})

test('export draft: J2K options go into the request only for the J2K format; no versions; equal parts refused', () => {
  const p = store.emptyProject({ ...DEFAULT_RENDER_SETTINGS, layout: 2 })
  const media = [{ id: 'm0', path: 'C:/x/0.jpg', name: '0.jpg', kind: 'image' as const, naturalDuration: null, width: 1920, height: 1080, durationOverride: null, filter: 'inherit' as const, panels: [] }]
  store.load({ ...p, media }, 'C:/j2k.montage.json')
  store.edit('seed', (d) => void (d.media = media as never))
  const h264 = store.getState().project
  editExportDraft({ j2k: opts({ wrapper: 'mxf', depth: 16 }) })
  assert.equal(resolveExport(h264, getExportDraft()).request.j2k, undefined)
  const j = { ...h264, render: { ...h264.render, format: 'j2k-master' as const } }
  let r = resolveExport(j, getExportDraft())
  assert.deepEqual(r.request.j2k, opts({ wrapper: 'mxf', depth: 16 }))
  assert.deepEqual(r.versionOffer, [])
  assert.equal(r.problem, null)
  editExportDraft({ scope: 'range', split: { mode: 'equal', count: 2, over: 'all' } })
  r = resolveExport(j, getExportDraft())
  assert.match(r.problem ?? '', /equal parts/)
  // Availability: a format-test cache from before JPEG 2000 existed doesn't hold it back; a failed row does.
  assert.equal(formatAvailability(J2K, [], false).ok, true)
  assert.equal(formatAvailability(J2K, [{ id: 'j2k-master@cpu', format: 'j2k-master', encoder: 'x264', testId: null, device: 0, ok: false, reason: 'x' }], false).ok, false)
})

// ---------- real FFmpeg ----------

const root = process.cwd()
const FF = join(root, 'vendor/ffmpeg/ffmpeg.exe')
const FP = join(root, 'vendor/ffmpeg/ffprobe.exe')
const real = { skip: !(existsSync(FF) && existsSync(FP)) && 'no vendor ffmpeg/ffprobe' }
const ff = (args: string[]): Buffer => execFileSync(FF, ['-hide_banner', '-loglevel', 'error', '-y', ...args], { windowsHide: true, maxBuffer: 1 << 28 })
const md5s = (args: string[]): string[] =>
  ff([...args, '-f', 'framemd5', '-']).toString('utf8').split(/\r?\n/).filter((l) => l && !l.startsWith('#')).map((l) => l.split(',').pop()!.trim())
const probe = (file: string, what = 'stream=codec_name,nb_read_packets'): string =>
  execFileSync(FP, ['-v', 'error', '-count_packets', '-show_entries', what, '-of', 'csv=p=0', file], { encoding: 'utf8', windowsHide: true }).trim().replace(/\r\n/g, '\n')

/** A 3-frame FFV1 intermediate with sound, made with the pipeline's own arguments (yuv420p, like the montage graph). */
function intermediate(dir: string): string {
  const f = join(dir, 'j2k-intermediate.mov')
  ff([
    '-f', 'lavfi', '-i', 'testsrc2=size=320x240:rate=25', '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=48000',
    '-map', '0:v', '-map', '1:a', '-frames:v', '3', '-pix_fmt', 'yuv420p', ...J2K_INTERMEDIATE_ARGS('2'), '-c:a', 'pcm_s24le', '-t', '0.12', f
  ])
  return f
}
const withDir = async (fn: (dir: string) => Promise<void>): Promise<void> => {
  const dir = mkdtempSync(join(tmpdir(), 'mm-j2k export,dir-'))
  try { await fn(dir) } finally { rmSync(dir, { recursive: true, force: true }) }
}
const run = (dir: string, input: string, target: string, o: J2kOptions, audio = true): Promise<number> => {
  const work = join(dir, 'work')
  mkdirSync(work, { recursive: true })
  return writeJ2kMaster(input, target, o, { signal: new AbortController().signal, work, seconds: 0.12, frames: 3, audio })
}

test('real: sequence (.jp2, 12-bit 5/3) — folder with 3 frames + 24-bit WAV, decode bit-exact to the intermediate', real, () => withDir(async (dir) => {
  const input = intermediate(dir)
  const target = join(dir, 'Film_j2k')
  const progress: number[] = []
  const work = join(dir, 'work')
  mkdirSync(work)
  const bytes = await writeJ2kMaster(input, target, J2K_DEFAULTS, { signal: new AbortController().signal, work, seconds: 0.12, frames: 3, audio: true, onProgress: (f) => progress.push(f) })
  assert.deepEqual(readdirSync(target).sort(), ['Film.wav', 'Film_000001.jp2', 'Film_000002.jp2', 'Film_000003.jp2'])
  assert.ok(bytes > 0 && !existsSync(`${target}.part`))
  assert.equal(probe(join(target, 'Film.wav'), 'stream=codec_name,sample_rate'), 'pcm_s24le,48000')
  const filter = j2kVideoFilter(J2K_DEFAULTS)
  assert.deepEqual(md5s(['-framerate', '25', '-i', join(target, 'Film_%06d.jp2'), '-pix_fmt', j2kPixFmt(J2K_DEFAULTS)]), md5s(['-i', input, '-map', '0:v', '-vf', filter]))
  assert.ok(readdirSync(work).length === 0, 'LUT folder removed')
}))

const sealedReal = { skip: real.skip || (!/mmenc_header/.test(execFileSync(FF, ['-hide_banner', '-h', 'protocol=mmenc'], { encoding: 'utf8', windowsHide: true })) && 'ffmpeg has no mmenc: write support') }

test('real: protected content — the intermediate is sealed scratch (no plain file), the master equals the one made from a plain intermediate', sealedReal, () => withDir(async (dir) => {
  const scratchDir = join(dir, 'scratch')
  setScratchRoot(() => scratchDir)
  resetScratch()
  try {
    const plain = intermediate(dir)
    const part = await scratchPath('.mov')
    const route = scratchRouting(part, join(dir, 'work'), async () => undefined, FF)
    // The same arguments the pipeline gives (`containerArgs` adds faststart for MOV); the route must make them sealable.
    await route.run([
      '-f', 'lavfi', '-i', 'testsrc2=size=320x240:rate=25', '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=48000',
      '-map', '0:v', '-map', '1:a', '-frames:v', '3', '-pix_fmt', 'yuv420p', ...J2K_INTERMEDIATE_ARGS('2'), '-c:a', 'pcm_s24le', '-t', '0.12', '-movflags', '+faststart', part
    ])
    assert.equal(readFileSync(part).subarray(0, 6).toString(), 'MMENC2')
    const target = join(dir, 'Reel.mxf')
    const work = join(dir, 'work')
    mkdirSync(work, { recursive: true })
    const o = opts({ wrapper: 'mxf', depth: 10 })
    await route.read(part, (url) => writeJ2kMaster(url, target, o, { signal: new AbortController().signal, work, seconds: 0.12, frames: 3, audio: true }))
    assert.equal(probe(target, 'stream=codec_name'), 'jpeg2000\npcm_s24le')
    assert.deepEqual(md5s(['-i', target, '-map', '0:v', '-pix_fmt', j2kPixFmt(o)]), md5s(['-i', plain, '-map', '0:v', '-vf', j2kVideoFilter(o)]))
    // Nothing plain of the intermediate: the only intermediate is the MMENC2 scratch file, none in the work folder.
    assert.deepEqual(readdirSync(work), [])
    assert.deepEqual(readdirSync(scratchDir).filter((f) => !f.endsWith('.mov')), [])
  } finally {
    await destroyScratch()
    resetScratch()
  }
}))

test('real: MXF (10-bit 5/3) — one file, JPEG 2000 + PCM 24-bit, bit-exact; replace keeps other files in a sequence folder', real, () => withDir(async (dir) => {
  const input = intermediate(dir)
  const o = opts({ wrapper: 'mxf', depth: 10 })
  const target = join(dir, 'Reel.mxf')
  await run(dir, input, target, o)
  assert.equal(probe(target, 'stream=codec_name'), 'jpeg2000\npcm_s24le')
  assert.deepEqual(md5s(['-i', target, '-map', '0:v', '-pix_fmt', j2kPixFmt(o)]), md5s(['-i', input, '-map', '0:v', '-vf', j2kVideoFilter(o)]))
  // Replace: an earlier sequence folder keeps a file the user put there; our old frames are replaced.
  const seq = join(dir, 'Old_j2k')
  mkdirSync(seq)
  writeFileSync(join(seq, 'notes.txt'), 'mine')
  writeFileSync(join(seq, 'Old_000009.jp2'), 'stale')
  await run(dir, input, seq, opts({ fileType: 'j2c', depth: 8 }), false)
  assert.deepEqual(readdirSync(seq).sort(), ['Old_000001.j2c', 'Old_000002.j2c', 'Old_000003.j2c', 'notes.txt'])
}))

test('real: X′Y′Z′ (.j2c) and visually lossless MXF are written; a wrong frame count leaves nothing behind', real, () => withDir(async (dir) => {
  const input = intermediate(dir)
  await run(dir, input, join(dir, 'Cine_j2k'), cleanJ2k({ colour: 'xyz', wrapper: 'sequence' }))
  assert.equal(readdirSync(join(dir, 'Cine_j2k')).filter((f) => f.endsWith('.j2c')).length, 3)
  await run(dir, input, join(dir, 'Small.mxf'), opts({ wrapper: 'mxf', mode: 'visually-lossless' }))
  assert.equal(probe(join(dir, 'Small.mxf'), 'stream=codec_name,nb_read_packets'), 'jpeg2000,3\npcm_s24le,3')
  const work = join(dir, 'work')
  await assert.rejects(writeJ2kMaster(input, join(dir, 'Bad.mxf'), opts({ wrapper: 'mxf' }), { signal: new AbortController().signal, work, seconds: 0.12, frames: 4, audio: true }), /3 frames instead of 4/)
  assert.ok(!existsSync(join(dir, 'Bad.mxf')) && !existsSync(join(dir, 'Bad.part.mxf')))
  // Cancel: nothing left.
  const ac = new AbortController()
  ac.abort()
  await assert.rejects(writeJ2kMaster(input, join(dir, 'Stop_j2k'), J2K_DEFAULTS, { signal: ac.signal, work, seconds: 0.12, frames: 3, audio: true }), /cancelled/)
  assert.ok(!existsSync(join(dir, 'Stop_j2k')) && !existsSync(join(dir, 'Stop_j2k.part')))
}))
