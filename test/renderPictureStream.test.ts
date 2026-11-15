import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { containerArgs, formatEncodeArgs } from '../src/main/encoderArgs'
import { EXPORT_FORMATS } from '../src/shared/exportFormats'
import { CPU_ENCODER } from '../src/shared/perf'

/**
 * PERF-export-picture-stream-cache-remux (3514na) cp2/cp3, at the FFmpeg level with the export's own encoder and muxer
 * arguments (render.ts itself can't be loaded by this runner): today's single pass (compose + encode + audio copy in one
 * FFmpeg) and the picture-stream path (picture-only encode, then `-c copy` mux with the mix) give the same decoded
 * video and audio, frame for frame; a changed mix is remuxed from the same picture without encoding again.
 */
const root = join(import.meta.dirname, '..')
const ff = join(root, 'vendor/ffmpeg/ffmpeg.exe')
const fp = join(root, 'vendor/ffmpeg/ffprobe.exe')
const run = (args: string[]): void => {
  execFileSync(ff, ['-hide_banner', '-loglevel', 'error', '-y', ...args], { windowsHide: true, maxBuffer: 64 << 20 })
}
const md5s = (file: string, stream: 'v' | 'a'): string[] =>
  execFileSync(ff, ['-hide_banner', '-loglevel', 'error', '-i', file, '-map', `0:${stream}`, '-f', 'framemd5', '-'], { encoding: 'utf8', windowsHide: true, maxBuffer: 64 << 20 })
    .split(/\r?\n/)
    .filter((l) => l && !l.startsWith('#'))
    .map((l) => l.split(',').pop()!.trim())
const frames = (file: string): number =>
  Number(execFileSync(fp, ['-v', 'error', '-count_packets', '-select_streams', 'v:0', '-show_entries', 'stream=nb_read_packets', '-of', 'csv=p=0', file], { encoding: 'utf8', windowsHide: true }).trim())

const fmt = EXPORT_FORMATS.find((f) => f.id === 'mp4-h264')!
const enc = formatEncodeArgs(fmt, CPU_ENCODER, { quality: 'standard', preset: 'veryfast', threads: 2 }, false, null)
const sec = (n: number): string => n.toFixed(6)

test('single pass vs picture stream + copy mux: same decoded video and audio (2 scenes, overlay, range)', { skip: !existsSync(ff) && 'no vendor ffmpeg' }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'mm-pic-'))
  try {
    // Two "scene composites" (panel streams laid side by side), 30 fps, as the export's segments are: x264 CRF 18 in MP4.
    // Both carry the same colour tags, as the export's segments do (same encoder): lavfi sources tag themselves differently
    // (testsrc2 untagged, smptebars bt470bg), and FFmpeg 9 re-initialises the filter graph at that join, which restarts
    // trim's frame counter (range-only cut: 33 frames instead of 54). Not a product path.
    const fps = 30
    const sceneA = join(dir, 'scene_a.mp4')
    const sceneB = join(dir, 'scene_b.mp4')
    for (const [file, src] of [[sceneA, 'testsrc2=size=160x120:rate=30:duration=1.5'], [sceneB, 'smptebars=size=160x120:rate=30:duration=1.0']] as const) {
      run(['-f', 'lavfi', '-i', src, '-f', 'lavfi', '-i', src.replace(/^\w+/, 'rgbtestsrc'), '-filter_complex', '[0:v][1:v]hstack,setparams=range=tv:colorspace=bt709:color_primaries=bt709:color_trc=bt709[v]', '-map', '[v]', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', '-video_track_timescale', '90000', file])
    }
    const joined = join(dir, 'scenes.mp4')
    const list = join(dir, 'list.txt')
    execFileSync('node', ['-e', `require('fs').writeFileSync(${JSON.stringify(list)}, "file '${sceneA.replace(/\\/g, '/')}'\\nfile '${sceneB.replace(/\\/g, '/')}'\\n")`])
    run(['-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', joined])
    const total = 75
    const mix = (name: string, hz: number, len: number): string => {
      const f = join(dir, name)
      run(['-f', 'lavfi', '-i', `sine=frequency=${hz}:sample_rate=48000:duration=${len}`, '-ac', '2', '-c:a', 'aac', '-b:a', '192k', f])
      return f
    }
    // An overlay (a logo still) and a range, laid over the joined scenes: the multi-scene final encode.
    const logo = join(dir, 'logo.png')
    run(['-f', 'lavfi', '-i', 'color=c=red@0.6:size=40x20,format=rgba', '-frames:v', '1', logo])
    const cases = [
      { name: 'whole', cut: null as null | { f0: number; f1: number }, overlay: false },
      { name: 'overlay+range', cut: { f0: 10, f1: 64 }, overlay: true }
    ]
    for (const c of cases) {
      const n = c.cut ? c.cut.f1 - c.cut.f0 : total
      const outLen = n / fps
      const audio = mix(`mix_${c.name}.m4a`, 440, outLen)
      const extra = c.overlay ? ['-loop', '1', '-i', logo] : []
      let graph = c.overlay ? '[1:v]format=rgba[l];[0:v][l]overlay=8:8:shortest=1[v]' : '[0:v]null[v]'
      if (c.cut) graph = `${graph.replace(/\[v\]$/, '[vfull]')};[vfull]trim=start_frame=${c.cut.f0}:end_frame=${c.cut.f1},setpts=PTS-STARTPTS[v]`
      const audioIn = 1 + (c.overlay ? 1 : 0)
      // Today: one FFmpeg, picture encoded and the mix copied in.
      const today = join(dir, `today_${c.name}.mp4`)
      run([...enc.pre, '-i', joined, ...extra, '-i', audio, '-filter_complex', graph, '-map', '[v]', '-map', `${audioIn}:a`, '-c:a', 'copy', '-r', String(fps), ...enc.codec, '-t', sec(outLen), ...containerArgs(fmt), today])
      // Picture stream: the same encode without the mix (picture only), then a stream copy with the mix.
      const picture = join(dir, `picture_${c.name}.mp4`)
      run([...enc.pre, '-i', joined, ...extra, '-filter_complex', graph, '-map', '[v]', '-an', '-r', String(fps), ...enc.codec, '-t', sec(outLen), ...containerArgs(fmt), picture])
      assert.equal(frames(picture), n, `${c.name}: the picture stream has exactly the frames that go into the file`)
      const muxed = join(dir, `muxed_${c.name}.mp4`)
      run(['-i', picture, '-i', audio, '-map', '0:v', '-map', '1:a', '-c', 'copy', '-t', sec(outLen), ...containerArgs(fmt), muxed])
      const v0 = md5s(today, 'v')
      assert.equal(v0.length, n, `${c.name}: today's file frames`)
      assert.deepEqual(md5s(muxed, 'v'), v0, `${c.name}: decoded video identical`)
      assert.deepEqual(md5s(muxed, 'a'), md5s(today, 'a'), `${c.name}: decoded audio identical`)

      // cp3: only the mix changes -> remux from the same picture (no encode) equals a full single pass with the new mix.
      const audio2 = mix(`mix2_${c.name}.m4a`, 660, outLen)
      const today2 = join(dir, `today2_${c.name}.mp4`)
      run([...enc.pre, '-i', joined, ...extra, '-i', audio2, '-filter_complex', graph, '-map', '[v]', '-map', `${audioIn}:a`, '-c:a', 'copy', '-r', String(fps), ...enc.codec, '-t', sec(outLen), ...containerArgs(fmt), today2])
      const remuxed = join(dir, `remuxed_${c.name}.mp4`)
      const t0 = Date.now()
      run(['-i', picture, '-i', audio2, '-map', '0:v', '-map', '1:a', '-c', 'copy', '-t', sec(outLen), ...containerArgs(fmt), remuxed])
      const remuxMs = Date.now() - t0
      assert.deepEqual(md5s(remuxed, 'v'), md5s(today2, 'v'), `${c.name}: remuxed video identical to a full render with the new mix`)
      assert.deepEqual(md5s(remuxed, 'a'), md5s(today2, 'a'), `${c.name}: remuxed audio identical`)
      assert.notDeepEqual(md5s(remuxed, 'a'), md5s(muxed, 'a'), `${c.name}: the new mix is really in it`)
      console.log(`${c.name}: ${n} frames, video+audio identical; remux ${remuxMs} ms`)
    }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
