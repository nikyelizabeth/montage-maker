// check: oneoff owner=codec-bench retire-after=never
// Codec alternatives benchmark (RESEARCH-codec-alternatives-feasibility, CP3).
// Encodes one synthetic reference (testsrc2 + temporal noise, so it is not trivially compressible)
// with each candidate encoder in the SHIPPED self-built ffmpeg, then measures encode wall time,
// realtime factor, size/bitrate, SSIM + PSNR against the reference, and decode speed.
// Usage: npm run codec:bench -- --set <video1080|video4k|pro1080|images|audio> [--seconds N] [--fps 30|60]
// Results: planning/reports/codec-bench-<set>-<WxH>p<fps>.json + .md. Temp files live in %TEMP% and are removed.
import { spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const root = process.cwd()
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d }
const set = arg('set', 'video1080')
const fps = Number(arg('fps', '30'))
// --ff overrides the binary (e.g. the gyan ffmpeg-static build, the only one with Media Foundation encoders).
const FF = [arg('ff', null), path.join(root, 'vendor', 'ffmpeg', 'ffmpeg.exe'), path.join(root, 'dist', 'win-unpacked', 'resources', 'ffmpeg', 'ffmpeg.exe')].filter(Boolean).find(existsSync)
if (!FF) { console.error('No self-built ffmpeg found (vendor/ffmpeg or dist).'); process.exit(1) }

const SETS = {
  video1080: { size: '1920x1080', seconds: 10 },
  video4k: { size: '3840x2160', seconds: 4 },
  pro1080: { size: '1920x1080', seconds: 6 },
  images: { size: '1920x1080', seconds: 2 },
  mf1080: { size: '1920x1080', seconds: 10 },
  audio: { size: null, seconds: 60 },
}
const conf0 = SETS[set]
if (!conf0) { console.error(`unknown set ${set}`); process.exit(1) }
// --size WxH overrides the set's size (long-form 4K runs of pro1080/video1080 rows, 3514ec CP4).
const conf = { ...conf0, size: arg('size', conf0.size) }
// --direct: long-form mode. No FFV1 reference file (it would be 9-35 GB); encoders read the lavfi source live and
// quality metrics are skipped. A "source only" row measures what generating the source costs by itself.
// --sink null: encode into the null muxer (encoder speed only, no file, no decode row) for very large outputs.
const direct = process.argv.includes('--direct')
const sinkNull = arg('sink', '') === 'null'
const seconds = Number(arg('seconds', String(conf.seconds)))

// Candidate encoders per set: [label, args (after -i ref), extension, comparison pix_fmt]
const V = {
  video1080: [
    ['H.264 libx264 crf18 medium (current CPU default family)', ['-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p'], 'mp4'],
    ['H.264 h264_nvenc p5 cq19', ['-c:v', 'h264_nvenc', '-preset', 'p5', '-rc', 'vbr', '-cq', '19', '-b:v', '0', '-pix_fmt', 'yuv420p'], 'mp4'],
    ['H.264 h264_qsv (Intel)', ['-c:v', 'h264_qsv', '-global_quality', '19', '-pix_fmt', 'nv12'], 'mp4'],
    ['H.264 h264_amf (AMD)', ['-c:v', 'h264_amf', '-pix_fmt', 'yuv420p'], 'mp4'],
    ['HEVC libx265 crf20 medium', ['-c:v', 'libx265', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p', '-tag:v', 'hvc1'], 'mp4'],
    ['HEVC hevc_nvenc p5 cq21', ['-c:v', 'hevc_nvenc', '-preset', 'p5', '-rc', 'vbr', '-cq', '21', '-b:v', '0', '-pix_fmt', 'yuv420p', '-tag:v', 'hvc1'], 'mp4'],
    ['AV1 av1_nvenc p5 cq28', ['-c:v', 'av1_nvenc', '-preset', 'p5', '-rc', 'vbr', '-cq', '28', '-b:v', '0', '-pix_fmt', 'yuv420p'], 'mp4'],
    ['AV1 libaom-av1 crf30 cpu-used 8 (software)', ['-c:v', 'libaom-av1', '-crf', '30', '-b:v', '0', '-cpu-used', '8', '-row-mt', '1', '-tiles', '2x2', '-usage', 'realtime', '-pix_fmt', 'yuv420p'], 'mp4'],
    ['VP9 libvpx-vp9 crf31 realtime cpu-used 8', ['-c:v', 'libvpx-vp9', '-crf', '31', '-b:v', '0', '-deadline', 'realtime', '-cpu-used', '8', '-row-mt', '1', '-tile-columns', '2', '-pix_fmt', 'yuv420p'], 'webm'],
    ['VP9 libvpx-vp9 crf31 good cpu-used 4', ['-c:v', 'libvpx-vp9', '-crf', '31', '-b:v', '0', '-deadline', 'good', '-cpu-used', '4', '-row-mt', '1', '-tile-columns', '2', '-pix_fmt', 'yuv420p'], 'webm'],
  ],
  pro1080: [
    ['Edit master (prores_ks HQ 422 10-bit) — current', ['-c:v', 'prores_ks', '-profile:v', '3', '-pix_fmt', 'yuv422p10le'], 'mov'],
    ['DNxHR SQ 8-bit 422', ['-c:v', 'dnxhd', '-profile:v', 'dnxhr_sq', '-pix_fmt', 'yuv422p'], 'mov'],
    ['DNxHR HQ 8-bit 422', ['-c:v', 'dnxhd', '-profile:v', 'dnxhr_hq', '-pix_fmt', 'yuv422p'], 'mov'],
    ['DNxHR HQX 10-bit 422', ['-c:v', 'dnxhd', '-profile:v', 'dnxhr_hqx', '-pix_fmt', 'yuv422p10le'], 'mov'],
    ['DNxHR 444 10-bit', ['-c:v', 'dnxhd', '-profile:v', 'dnxhr_444', '-pix_fmt', 'yuv444p10le'], 'mov'],
    ['DNxHR HQ 8-bit 422 in MXF OP1a', ['-c:v', 'dnxhd', '-profile:v', 'dnxhr_hq', '-pix_fmt', 'yuv422p'], 'mxf'],
    ['CineForm cfhd film3 422 10-bit', ['-c:v', 'cfhd', '-quality', 'film3', '-pix_fmt', 'yuv422p10le'], 'mov'],
    ['CineForm cfhd high 422 10-bit', ['-c:v', 'cfhd', '-quality', 'high', '-pix_fmt', 'yuv422p10le'], 'mov'],
    ['CineForm cfhd film3 RGB 12-bit (gbrp12le)', ['-c:v', 'cfhd', '-quality', 'film3', '-pix_fmt', 'gbrp12le'], 'mov'],
    ['CineForm cfhd film3 RGBA 12-bit alpha (gbrap12le)', ['-c:v', 'cfhd', '-quality', 'film3', '-pix_fmt', 'gbrap12le'], 'mov'],
    ['FFV1 v3 422 10-bit slices16 crc (lossless)', ['-c:v', 'ffv1', '-level', '3', '-slices', '16', '-slicecrc', '1', '-g', '1', '-pix_fmt', 'yuv422p10le'], 'mkv'],
    ['UT Video 422 8-bit (lossless)', ['-c:v', 'utvideo', '-pix_fmt', 'yuv422p'], 'mkv'],
    ['MJPEG q2 (proxy candidate)', ['-c:v', 'mjpeg', '-q:v', '2', '-pix_fmt', 'yuvj422p'], 'mov'],
    ['H.264 intra libx264 crf12 422 10-bit in MOV (muxer tags ai13 AVC-Intra)', ['-c:v', 'libx264', '-preset', 'fast', '-crf', '12', '-g', '1', '-pix_fmt', 'yuv422p10le'], 'mov'],
    ['H.264 intra libx264 crf12 422 10-bit in MKV', ['-c:v', 'libx264', '-preset', 'fast', '-crf', '12', '-g', '1', '-pix_fmt', 'yuv422p10le'], 'mkv'],
    ['H.264 intra libx264 crf12 420 8-bit in MP4 (proxy candidate)', ['-c:v', 'libx264', '-preset', 'fast', '-crf', '12', '-g', '1', '-pix_fmt', 'yuv420p'], 'mp4'],
  ],
  images: [
    ['PNG 16-bit RGB sequence', ['-c:v', 'png', '-pix_fmt', 'rgb48be'], 'png%'],
    ['PNG 8-bit RGBA sequence', ['-c:v', 'png', '-pix_fmt', 'rgba'], 'png%'],
    ['TIFF 16-bit RGB deflate sequence', ['-c:v', 'tiff', '-compression_algo', 'deflate', '-pix_fmt', 'rgb48le'], 'tif%'],
    ['OpenEXR half float zip1 sequence', ['-c:v', 'exr', '-compression', 'zip1', '-format', 'half', '-pix_fmt', 'gbrpf32le'], 'exr%'],
    ['DPX 10-bit sequence', ['-c:v', 'dpx', '-pix_fmt', 'gbrp10le'], 'dpx%'],
  ],
}
V.mf1080 = [
  ['H.264 h264_mf (Windows Media Foundation) quality 80', ['-c:v', 'h264_mf', '-rate_control', 'quality', '-quality', '80', '-pix_fmt', 'nv12'], 'mp4'],
  ['H.264 h264_mf hw_encoding=1 (MFT on GPU)', ['-c:v', 'h264_mf', '-hw_encoding', '1', '-rate_control', 'quality', '-quality', '80', '-pix_fmt', 'nv12'], 'mp4'],
  ['H.264 h264_mf cbr 16M', ['-c:v', 'h264_mf', '-rate_control', 'cbr', '-b:v', '16M', '-pix_fmt', 'nv12'], 'mp4'],
  ['HEVC hevc_mf hw_encoding=1 (needs HEVC MFT)', ['-c:v', 'hevc_mf', '-hw_encoding', '1', '-rate_control', 'quality', '-quality', '80', '-pix_fmt', 'nv12'], 'mp4'],
  ['HEVC hevc_mf software (needs HEVC Video Extensions)', ['-c:v', 'hevc_mf', '-rate_control', 'quality', '-quality', '80', '-pix_fmt', 'nv12'], 'mp4'],
  ['H.264 libx264 crf18 medium (same binary, reference)', ['-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p'], 'mp4'],
]
V.video4k =V.video1080.filter(([l]) => !/good cpu-used 4|qsv|amf/.test(l))
const A = [
  ['AAC (FFmpeg native) 320k', ['-c:a', 'aac', '-b:a', '320k'], 'm4a'],
  ['Opus libopus 192k', ['-c:a', 'libopus', '-b:a', '192k'], 'opus'],
  ['FLAC level 5', ['-c:a', 'flac', '-compression_level', '5'], 'flac'],
  ['MP3 libmp3lame 320k', ['-c:a', 'libmp3lame', '-b:a', '320k'], 'mp3'],
  ['AC-3 640k', ['-c:a', 'ac3', '-b:a', '640k'], 'ac3'],
  ['WAV PCM 24-bit', ['-c:a', 'pcm_s24le'], 'wav'],
  ['Opus in MP4 (non-standard profile, playback compat untested)', ['-c:a', 'libopus', '-b:a', '192k'], 'mp4'],
]

// --keep <dir>: copy every encoded output to <dir>/<set>-NN-<label>/ (interop tests, 3514ec); reports then go to <dir> too.
const keep = arg('keep', null) ? path.resolve(arg('keep', null)) : null
if (keep) mkdirSync(keep, { recursive: true })
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60)
const tmp = path.join(os.tmpdir(), `mm-codec-bench-${process.pid}`)
mkdirSync(tmp, { recursive: true })
const ff = (args) => {
  const t0 = process.hrtime.bigint()
  const r = spawnSync(FF, ['-hide_banner', '-nostdin', '-y', ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  return { code: r.status, ms: Number(process.hrtime.bigint() - t0) / 1e6, err: r.stderr || '' }
}
const sizeOf = (p) => {
  if (!p.includes('%')) return existsSync(p) ? statSync(p).size : 0
  const dir = path.dirname(p), pre = path.basename(p).split('%')[0]
  return readdirSync(dir).filter((f) => f.startsWith(pre)).reduce((s, f) => s + statSync(path.join(dir, f)).size, 0)
}

const results = []
let ref = null
if (set === 'audio') {
  ref = path.join(tmp, 'ref.wav')
  // Music-like reference: two detuned sines + pink noise, 48 kHz stereo float.
  const g = ff(['-f', 'lavfi', '-i', `sine=f=220:sample_rate=48000:d=${seconds}`, '-f', 'lavfi', '-i', `sine=f=331:sample_rate=48000:d=${seconds}`, '-f', 'lavfi', '-i', `anoisesrc=c=pink:a=0.05:r=48000:d=${seconds}`,
    '-filter_complex', '[0][1][2]amix=inputs=3,aformat=channel_layouts=stereo', '-c:a', 'pcm_f32le', ref])
  if (g.code !== 0) { console.error(g.err.slice(-2000)); process.exit(1) }
  for (const [label, args, ext] of A) {
    const out = path.join(tmp, `a${results.length}.${ext}`)
    const e = ff(['-i', ref, ...args, out])
    const row = { label, ok: e.code === 0, encodeMs: Math.round(e.ms), bytes: e.code === 0 ? sizeOf(out) : 0 }
    if (!row.ok) row.error = e.err.trim().split(/\r?\n/).slice(-2).join(' | ')
    else row.kbps = Math.round((row.bytes * 8) / seconds / 1000)
    results.push(row)
    console.log(JSON.stringify(row))
  }
} else {
  ref = path.join(tmp, 'ref.mkv')
  const fmt = set === 'images' || set === 'pro1080' ? 'yuv444p10le' : 'yuv420p10le'
  const lavfi = ['-f', 'lavfi', '-i', `testsrc2=size=${conf.size}:rate=${fps}:duration=${seconds}`, '-vf', `noise=alls=6:allf=t,format=${fmt}`]
  const frames = seconds * fps
  if (direct) {
    const s = ff([...lavfi, '-f', 'null', '-'])
    const row = { label: 'source only (testsrc2 + noise, no encoder)', ok: s.code === 0, encodeMs: Math.round(s.ms), encodeFps: +(frames / (s.ms / 1000)).toFixed(1), realtimeX: +((seconds * 1000) / s.ms).toFixed(2) }
    results.push(row); console.log(JSON.stringify(row))
  } else {
    const g = ff([...lavfi, '-c:v', 'ffv1', '-level', '3', '-slices', '16', ref])
    if (g.code !== 0) { console.error(g.err.slice(-2000)); process.exit(1) }
  }
  const only = arg('only', null)
  for (const [label, args, ext] of V[set].filter(([l]) => !only || new RegExp(only, 'i').test(l))) {
    const seq = ext.endsWith('%')
    const dir = path.join(tmp, `v${results.length}`)
    mkdirSync(dir, { recursive: true })
    const out = seq ? path.join(dir, `f%05d.${ext.slice(0, -1)}`) : path.join(dir, `out.${ext}`)
    const src = direct ? lavfi : ['-i', ref]
    const e = ff([...src, ...args, '-an', ...(sinkNull ? ['-f', 'null', '-'] : [out])])
    const row = { label, ok: e.code === 0, encodeMs: Math.round(e.ms) }
    if (!row.ok) { row.error = e.err.trim().split(/\r?\n/).slice(-2).join(' | '); results.push(row); console.log(JSON.stringify(row)); continue }
    row.encodeFps = +(frames / (e.ms / 1000)).toFixed(1)
    row.realtimeX = +((seconds * 1000) / e.ms).toFixed(2)
    if (sinkNull) { row.sink = 'null'; results.push(row); console.log(JSON.stringify(row)); rmSync(dir, { recursive: true, force: true }); continue }
    row.bytes = sizeOf(out)
    row.mbps = +((row.bytes * 8) / seconds / 1e6).toFixed(2)
    const inp = seq ? ['-framerate', String(fps), '-i', out] : ['-i', out]
    const d = ff([...inp, '-f', 'null', '-'])
    row.decodeFps = d.code === 0 ? +(frames / (d.ms / 1000)).toFixed(1) : null
    if (direct) { results.push(row); console.log(JSON.stringify(row)); rmSync(dir, { recursive: true, force: true }); continue }
    // Quality vs reference in 4:4:4 10-bit so chroma subsampling losses count.
    const q = ff([...inp, '-i', ref, '-lavfi', '[0:v]format=yuv444p10le,setpts=N/TB/' + fps + '[a];[1:v]format=yuv444p10le,setpts=N/TB/' + fps + '[b];[a]split[a1][a2];[b]split[b1][b2];[a1][b1]ssim;[a2][b2]psnr', '-f', 'null', '-'])
    if (process.argv.includes('--debug')) console.log(q.err.split(/\r?\n/).filter((l) => /Stream|SSIM|PSNR|frame=|Error|Input/.test(l)).join('\n'))
    const ssim = /SSIM .*All:([\d.]+)/.exec(q.err), psnr = /PSNR .*average:([\d.inf]+)/.exec(q.err)
    const ssimY = /SSIM Y:([\d.]+)/.exec(q.err), psnrY = /PSNR y:([\d.inf]+)/.exec(q.err)
    row.ssimY = ssimY ? +ssimY[1] : null
    row.psnrY = psnrY ? (psnrY[1] === 'inf' ? 'inf' : +psnrY[1]) : null
    row.ssim = ssim ? +ssim[1] : null
    row.psnr = psnr ? (psnr[1] === 'inf' ? 'inf (lossless)' : +psnr[1]) : null
    results.push(row)
    console.log(JSON.stringify(row))
    if (keep) { const k = path.join(keep, `${set}-${String(results.length - 1).padStart(2, '0')}-${slug(label)}`); cpSync(dir, k, { recursive: true }); row.kept = k }
    rmSync(dir, { recursive: true, force: true })
  }
}

const cpu = os.cpus()[0]?.model, threads = os.cpus().length
const meta = { generated: new Date().toISOString(), set, size: conf.size, fps, seconds, ffmpeg: path.relative(root, FF), cpu, threads, source: set === 'audio' ? 'sine 220+331 Hz + pink noise, 48k stereo f32' : `lavfi testsrc2 + temporal noise (alls=6), FFV1 reference` }
const tag = (set === 'audio' ? 'audio' : `${set}-${conf.size.split('x')[1]}p${fps}`) + (direct ? `-long${seconds}s` : '') + (arg('tag', null) ? `-${arg('tag', null)}` : '')
meta.mode = direct ? `direct lavfi source${sinkNull ? ', null sink' : ''}` : 'FFV1 reference file'
const outDir = keep ?? path.join(root, 'planning', 'reports')
writeFileSync(path.join(outDir, `codec-bench-${tag}.json`), JSON.stringify({ meta, results }, null, 2))
let md = `# codec:bench ${tag}\n\n${JSON.stringify(meta)}\n\n`
if (set === 'audio') {
  md += '| Encoder | OK | Encode ms | Bytes | kbps |\n|---|---|---|---|---|\n'
  for (const r of results) md += `| ${r.label} | ${r.ok ? 'yes' : 'NO: ' + r.error} | ${r.encodeMs} | ${r.bytes ?? ''} | ${r.kbps ?? ''} |\n`
} else {
  md += 'Quality: Y-plane SSIM/PSNR vs the reference (the All/average columns also count 4:4:4 -> 4:2:x chroma loss).\n\n'
  md += '| Encoder | OK | Encode fps | x realtime | Mbit/s | SSIM Y | PSNR Y dB | SSIM All | PSNR avg | Decode fps |\n|---|---|---|---|---|---|---|---|---|---|\n'
  const c = (v) => v ?? ''
  for (const r of results) md += r.ok ? `| ${r.label} | yes | ${r.encodeFps} | ${r.realtimeX} | ${c(r.mbps)} | ${c(r.ssimY)} | ${c(r.psnrY)} | ${c(r.ssim)} | ${c(r.psnr)} | ${c(r.decodeFps)} |\n` : `| ${r.label} | NO: ${r.error} | | | | | | | | |\n`
}
writeFileSync(path.join(outDir, `codec-bench-${tag}.md`), md)
rmSync(tmp, { recursive: true, force: true })
console.log(md)
