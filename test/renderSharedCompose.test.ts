import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { containerArgs, formatEncodeArgs, withSuffix } from '../src/main/encoderArgs'
import { sharedOutputArgs } from '../src/main/sharedOutputs'
import { variantFilter, variantSize, type DeliverableVariant } from '../src/shared/estimate'
import { EXPORT_FORMATS } from '../src/shared/exportFormats'
import { CPU_ENCODER } from '../src/shared/perf'

/**
 * PERF-export-shared-compose-deliverables (3514nb) cp2, at the FFmpeg level with the export's own encoder and muxer
 * arguments (render.ts can't be loaded by this runner; `sharedComposeArgs` there is exactly `sharedOutputArgs` over the
 * finished-file graph): one compose split into 4 versions (main, 720p, 9:16 crop, 360p) gives, per version, the same
 * decoded video and audio as that version's separate export; one output with no filter is today's single-pass argument list.
 */
const root = join(import.meta.dirname, '..')
const ff = join(root, 'vendor/ffmpeg/ffmpeg.exe')
const run = (args: string[]): void => {
  execFileSync(ff, ['-hide_banner', '-loglevel', 'error', '-y', ...args], { windowsHide: true, maxBuffer: 64 << 20 })
}
const md5s = (file: string, stream: 'v' | 'a'): string[] =>
  execFileSync(ff, ['-hide_banner', '-loglevel', 'error', '-i', file, '-map', `0:${stream}`, '-f', 'framemd5', '-'], { encoding: 'utf8', windowsHide: true, maxBuffer: 64 << 20 })
    .split(/\r?\n/)
    .filter((l) => l && !l.startsWith('#'))
    .map((l) => l.split(',').pop()!.trim())
const size = (file: string): string =>
  execFileSync(join(root, 'vendor/ffmpeg/ffprobe.exe'), ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0:s=x', file], { encoding: 'utf8', windowsHide: true }).trim()

const fmt = EXPORT_FORMATS.find((f) => f.id === 'mp4-h264')!
const enc = formatEncodeArgs(fmt, CPU_ENCODER, { quality: 'standard', preset: 'veryfast', threads: 2 }, false, null)
const sec = (n: number): string => n.toFixed(6)

test('one output, no filter: exactly the single-pass arguments of today', () => {
  const graph = '[0:v]scale=320:180[p0];[1:v]scale=320:180[p1];[p0][p1]hstack[v]'
  const r = sharedOutputArgs(graph, [{ out: 'o.mp4', filter: '', enc }], { fps: 30, duration: sec(2), audioInput: 2, container: containerArgs(fmt) })
  const today = [
    '-filter_complex', withSuffix(graph, enc.filterSuffix), '-map', '[v]', '-map', '2:a', '-c:a', 'copy', '-r', '30', ...enc.codec, '-t', sec(2), ...containerArgs(fmt), 'o.mp4'
  ]
  assert.deepEqual(['-filter_complex', r.graph, ...r.outputs], today)
  assert.deepEqual(r.pre, enc.pre)
})

test('different encoder set-ups are refused (hardware outputs run alone)', () => {
  const other = { ...enc, pre: ['-hwaccel', 'cuda'] }
  assert.throws(() => sharedOutputArgs('[0:v]null[v]', [{ out: 'a', filter: '', enc }, { out: 'b', filter: '', enc: other }], { fps: 30, duration: '1', audioInput: null, container: [] }), /one after another/)
})

test('shared compose: each of 4 versions equals its separate export (decoded video + audio)', { skip: !existsSync(ff) && 'no vendor ffmpeg' }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'mm-shared-'))
  try {
    const fps = 30
    const W = 640
    const H = 360
    const n = 45
    // Two panel lanes (as the export's joined lanes: x264 CRF 18 MP4) composed side by side with a cut, plus the mix.
    const lanes = [join(dir, 'lane0.mp4'), join(dir, 'lane1.mp4')]
    run(['-f', 'lavfi', '-i', `testsrc2=size=320x360:rate=${fps}:duration=2`, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', lanes[0]])
    run(['-f', 'lavfi', '-i', `smptebars=size=320x360:rate=${fps}:duration=2`, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', lanes[1]])
    const audio = join(dir, 'mix.m4a')
    run(['-f', 'lavfi', '-i', `sine=frequency=440:sample_rate=48000:duration=${n / fps}`, '-ac', '2', '-c:a', 'aac', '-b:a', '192k', audio])
    const graph = `[0:v]setsar=1[p0];[1:v]setsar=1[p1];[p0][p1]hstack=inputs=2[vfull];[vfull]trim=start_frame=5:end_frame=${5 + n},setpts=PTS-STARTPTS[v]`
    const inputs = lanes.flatMap((f) => ['-i', f])
    const versions: DeliverableVariant[] = [{ kind: 'main' }, { kind: 'scale', height: 240 }, { kind: 'vertical' }, { kind: 'scale', height: 120 }]
    const opts = { fps, duration: sec(n / fps), audioInput: 2, container: containerArgs(fmt) }
    const argsFor = (outs: { out: string; filter: string }[]): string[] => {
      const r = sharedOutputArgs(graph, outs.map((o) => ({ ...o, enc })), opts)
      return [...r.pre, ...inputs, '-i', audio, '-filter_complex', r.graph, ...r.outputs]
    }
    // Separate exports, one after another (today's path for each version).
    const separate = versions.map((v, i) => {
      const out = join(dir, `separate_${i}.mp4`)
      const t0 = Date.now()
      run(argsFor([{ out, filter: variantFilter(v, W, H) }]))
      return { out, ms: Date.now() - t0 }
    })
    // One compose, split into every version.
    const shared = versions.map((_, i) => join(dir, `shared_${i}.mp4`))
    const t0 = Date.now()
    run(argsFor(versions.map((v, i) => ({ out: shared[i], filter: variantFilter(v, W, H) }))))
    const sharedMs = Date.now() - t0
    versions.forEach((v, i) => {
      const want = variantSize(v, W, H)
      assert.equal(size(shared[i]), `${want.width}x${want.height}`, `version ${i}: size`)
      const sv = md5s(separate[i].out, 'v')
      assert.equal(sv.length, n, `version ${i}: frames`)
      assert.deepEqual(md5s(shared[i], 'v'), sv, `version ${i}: decoded video identical to its separate export`)
      assert.deepEqual(md5s(shared[i], 'a'), md5s(separate[i].out, 'a'), `version ${i}: decoded audio identical`)
    })
    console.log(`4 versions: shared ${sharedMs} ms vs separate ${separate.reduce((s, x) => s + x.ms, 0)} ms; every version identical`)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
