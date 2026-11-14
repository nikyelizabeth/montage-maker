// check: oneoff owner=cache-bench retire-after=never
// Mirage media cache / intermediate benchmark (RESEARCH-mirage-media-cache-and-intermediate, Stage 1).
// PROTOTYPE ONLY: not shipped, no export format, no project format. Uses the self-built vendor/ffmpeg.
// Parts (npm run cache:bench -- --part <codecs|seek|panels|share|scrub> [--size WxH] [--seconds N] [--noise N] [--tag t]):
//   codecs  encode fps, size, SSIM/PSNR vs an FFV1 reference, decode fps, decode CPU (utime+stime / rtime) and peak RSS
//           (ffmpeg -benchmark), plus the "MMFC" prototype container (zstd/deflate per frame + frame index, Node zlib).
//   seek    frame-accurate single-frame fetch latency, forward step / backward step / random, per candidate.
//           ffmpeg rows are one process per fetch (open + probe + seek + decode) minus an empty-spawn baseline;
//           MMFC rows are in-process (index lookup + read + decompress). Both are reported, with the caveat.
//   panels  N = 4/9/16/25 parallel decoders of one 540p clip (separate processes; MMFC in worker threads), all-out:
//           per-stream fps and whether every panel holds realtime.
//   share   16 panels of ONE source: 16 independent decodes vs 1 decode + split (same offset, today's export) vs
//           1 decode + split + per-panel offsets (a decoded-frame cache in the filter graph): time, CPU, peak RSS.
// Results: planning/reports/cache-bench-<part>-<tag>.json + .md. Temp files in %TEMP%, removed at the end.
import { spawn, spawnSync } from 'node:child_process'
import { closeSync, existsSync, mkdirSync, openSync, readdirSync, readSync, rmSync, statSync, writeFileSync, writeSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import zlib from 'node:zlib'
import { Worker } from 'node:worker_threads'

const root = process.cwd()
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d }
const part = arg('part', 'codecs')
// 3514kb: --part scrub = in-app scrub latency, <video> proxy vs MMFC frame cache (scrub-latency.mjs).
if (part === 'scrub') { await import('./scrub-latency.mjs'); process.exit(0) }
const FF = [path.join(root, 'vendor', 'ffmpeg', 'ffmpeg.exe'), path.join(root, 'dist', 'win-unpacked', 'resources', 'ffmpeg', 'ffmpeg.exe')].find(existsSync)
if (!FF) { console.error('No self-built ffmpeg found (vendor/ffmpeg or dist).'); process.exit(1) }
const fps = 30
const size = arg('size', part === 'panels' || part === 'share' ? '960x540' : '1920x1080')
const [W, H] = size.split('x').map(Number)
const seconds = Number(arg('seconds', part === 'share' ? '10' : '4'))
const noise = Number(arg('noise', '6'))
const frames = seconds * fps
const only = arg('only', null)
const tmp = path.join(os.tmpdir(), `mm-cache-bench-${process.pid}`)
mkdirSync(tmp, { recursive: true })

const ff = (args) => {
  const t0 = process.hrtime.bigint()
  const r = spawnSync(FF, ['-hide_banner', '-nostdin', '-y', ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  return { code: r.status, ms: Number(process.hrtime.bigint() - t0) / 1e6, err: r.stderr || '' }
}
const ffAsync = (args) => new Promise((resolve) => {
  const t0 = process.hrtime.bigint()
  const p = spawn(FF, ['-hide_banner', '-nostdin', '-y', ...args], { stdio: ['ignore', 'ignore', 'pipe'] })
  let err = ''
  p.stderr.on('data', (d) => { err += d; if (err.length > 1e6) err = err.slice(-2e5) })
  p.on('close', (code) => resolve({ code, ms: Number(process.hrtime.bigint() - t0) / 1e6, err }))
})
// -benchmark lines: "bench: utime=0.578s stime=0.062s rtime=0.312s" and "bench: maxrss=123456KiB"
const bench = (err) => {
  const t = /utime=([\d.]+)s stime=([\d.]+)s rtime=([\d.]+)s/.exec(err), m = /maxrss=(\d+)/.exec(err)
  return { cores: t ? +((+t[1] + +t[2]) / +t[3]).toFixed(2) : null, cpuS: t ? +(+t[1] + +t[2]).toFixed(2) : null, maxRssMB: m ? Math.round(+m[1] / 1024) : null }
}
const lastErr = (e) => { const l = e.trim().split(/\r?\n/), bad = l.filter((x) => /error|invalid|fail|not found|unrecognized|cannot|no such/i.test(x)); return (bad.length ? bad.slice(-3) : l.slice(-2)).join(' | ').slice(0, 400) }
const sizeOf = (p) => {
  if (!p.includes('%')) return existsSync(p) ? statSync(p).size : 0
  const dir = path.dirname(p), pre = path.basename(p).split('%')[0]
  return readdirSync(dir).filter((f) => f.startsWith(pre)).reduce((s, f) => s + statSync(path.join(dir, f)).size, 0)
}
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? +s[Math.floor(s.length / 2)].toFixed(2) : null }
const p95 = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? +s[Math.min(s.length - 1, Math.ceil(s.length * 0.95) - 1)].toFixed(2) : null }

// ---------- candidates: [label, encode args, ext ('%' suffix = image sequence), notes] ----------
const PROXY_H264 = ['-c:v', 'libx264', '-preset', 'veryfast', '-tune', 'fastdecode', '-crf', '26', '-g', '12', '-keyint_min', '12', '-sc_threshold', '0', '-pix_fmt', 'yuv420p']
const C = [
  ['H.264 proxy (current: veryfast fastdecode crf26 g12 420)', PROXY_H264, 'mp4', 'current preview proxy settings (src/main/proxies.ts), here at full test size'],
  ['VP9 alpha proxy (current: realtime crf30 g12 yuva420p)', ['-c:v', 'libvpx-vp9', '-pix_fmt', 'yuva420p', '-auto-alt-ref', '0', '-deadline', 'realtime', '-cpu-used', '8', '-crf', '30', '-b:v', '0', '-g', '12', '-row-mt', '1'], 'webm', 'current alpha proxy'],
  ['H.264 all-intra crf18 fastdecode 420', ['-c:v', 'libx264', '-preset', 'veryfast', '-tune', 'fastdecode', '-crf', '18', '-g', '1', '-pix_fmt', 'yuv420p'], 'mp4', ''],
  ['MJPEG q3 422 (ffmpeg native jpeg)', ['-c:v', 'mjpeg', '-q:v', '3', '-pix_fmt', 'yuvj422p'], 'mov', 'libjpeg-turbo not in build; native encoder'],
  ['UT Video 420 8-bit (lossless)', ['-c:v', 'utvideo', '-pix_fmt', 'yuv420p'], 'mkv', ''],
  ['UT Video RGBA 8-bit (lossless, alpha)', ['-c:v', 'utvideo', '-pix_fmt', 'gbrap'], 'mkv', 'alpha'],
  ['MagicYUV 422 10-bit (lossless)', ['-c:v', 'magicyuv', '-pix_fmt', 'yuv422p10'], 'mkv', ''],
  ['FFV1 v3 444 10-bit slices16 g1 (lossless vs ref)', ['-c:v', 'ffv1', '-level', '3', '-slices', '16', '-slicecrc', '1', '-g', '1', '-pix_fmt', 'yuv444p10le'], 'mkv', 'slice CRC = corruption detection'],
  ['FFV1 v3 420 8-bit slices16 g1 coder1', ['-c:v', 'ffv1', '-level', '3', '-slices', '16', '-slicecrc', '1', '-g', '1', '-coder', '1', '-context', '0', '-pix_fmt', 'yuv420p'], 'mkv', ''],
  ['CineForm cfhd high 422 10-bit', ['-c:v', 'cfhd', '-quality', 'high', '-pix_fmt', 'yuv422p10le'], 'mov', ''],
  ['CineForm cfhd film3 RGBA 12-bit (alpha)', ['-c:v', 'cfhd', '-quality', 'film3', '-pix_fmt', 'gbrap12le'], 'mov', 'alpha'],
  ['DNxHR SQ 8-bit 422 (internal only)', ['-c:v', 'dnxhd', '-profile:v', 'dnxhr_sq', '-pix_fmt', 'yuv422p'], 'mov', ''],
  ['DNxHR HQX 10-bit 422 (internal only)', ['-c:v', 'dnxhd', '-profile:v', 'dnxhr_hqx', '-pix_fmt', 'yuv422p10le'], 'mov', ''],
  ['VC-2 / Dirac Pro (ffmpeg vc2) 422 10-bit 200M', ['-c:v', 'vc2', '-b:v', '200M', '-pix_fmt', 'yuv422p10le'], 'mkv', 'BBC; FFmpeg native encoder'],
  ['HAP (snappy DXT1)', ['-c:v', 'hap', '-format', 'hap'], 'mov', 'needs --enable-libsnappy'],
  ['HAP Alpha', ['-c:v', 'hap', '-format', 'hap_alpha'], 'mov', 'needs --enable-libsnappy'],
  ['HAP Q', ['-c:v', 'hap', '-format', 'hap_q'], 'mov', 'needs --enable-libsnappy'],
  ['JPEG XL lossless (libjxl) sequence', ['-c:v', 'libjxl', '-distance', '0', '-pix_fmt', 'rgb48le'], 'jxl%', 'needs --enable-libjxl'],
  ['JPEG XL visually lossless d1 (libjxl) sequence', ['-c:v', 'libjxl', '-distance', '1', '-pix_fmt', 'rgb24'], 'jxl%', 'needs --enable-libjxl'],
  ['QOI RGBA 8-bit sequence', ['-c:v', 'qoi', '-pix_fmt', 'rgba'], 'qoi%', 'MIT; alpha'],
  ['PNG RGB 8-bit sequence (reference image codec)', ['-c:v', 'png', '-pix_fmt', 'rgb24', '-compression_level', '1'], 'png%', ''],
  ['OpenEXR half zip1 sequence', ['-c:v', 'exr', '-compression', 'zip1', '-format', 'half', '-pix_fmt', 'gbrpf32le'], 'exr%', 'PIZ/DWA: ffmpeg encodes none/rle/zip1/zip16 only'],
  ['OpenEXR half zip16 sequence', ['-c:v', 'exr', '-compression', 'zip16', '-format', 'half', '-pix_fmt', 'gbrpf32le'], 'exr%', ''],
  ['OpenEXR half rle sequence', ['-c:v', 'exr', '-compression', 'rle', '-format', 'half', '-pix_fmt', 'gbrpf32le'], 'exr%', ''],
  ['AV1 all-intra libaom cpu-used 8 crf20 420 10-bit', ['-c:v', 'libaom-av1', '-usage', 'allintra', '-cpu-used', '8', '-crf', '20', '-row-mt', '1', '-tiles', '2x2', '-pix_fmt', 'yuv420p10le'], 'mkv', ''],
  ['AV1 all-intra SVT-AV1 preset 10 crf20 420 10-bit', ['-c:v', 'libsvtav1', '-preset', '10', '-crf', '20', '-g', '1', '-pix_fmt', 'yuv420p10le'], 'mkv', 'no dav1d in build: decode via libaom'],
  ['JPEG 2000 (ffmpeg native j2k) lossless 422 10-bit', ['-c:v', 'jpeg2000', '-pred', '1', '-pix_fmt', 'yuv422p10le'], 'mkv', 'note-only candidate'],
  ['Raw yuv422p10 (NUT)', ['-c:v', 'rawvideo', '-pix_fmt', 'yuv422p10le'], 'nut', 'uncompressed'],
  ['Raw RGBA 8-bit (NUT)', ['-c:v', 'rawvideo', '-pix_fmt', 'rgba'], 'nut', 'uncompressed, alpha'],
]
const PANEL_SET = /current|all-intra crf18|MJPEG|UT Video 420|FFV1 v3 420|CineForm cfhd high|DNxHR SQ/

// ---------- MMFC prototype container: [magic 8][manifest len u32][manifest json][frames...][index: per frame u64 off,u32 len,u32 crc][index off u64][magic 8] ----------
const MAGIC = Buffer.from('MMFC0001')
const hasZstd = typeof zlib.zstdCompressSync === 'function'
const crc32 = typeof zlib.crc32 === 'function' ? zlib.crc32 : null
const compressors = () => {
  const list = []
  if (hasZstd) {
    list.push(['zstd-1', (b) => zlib.zstdCompressSync(b, { params: { [zlib.constants.ZSTD_c_compressionLevel]: 1 } }), (b) => zlib.zstdDecompressSync(b)])
    list.push(['zstd-3', (b) => zlib.zstdCompressSync(b, { params: { [zlib.constants.ZSTD_c_compressionLevel]: 3 } }), (b) => zlib.zstdDecompressSync(b)])
  }
  list.push(['deflate-1', (b) => zlib.deflateRawSync(b, { level: 1 }), (b) => zlib.inflateRawSync(b)])
  return list
}
const frameBytes = (pix, w, h) => (pix === 'rgba' ? w * h * 4 : pix === 'yuv420p' ? (w * h * 3) / 2 : pix === 'yuv422p10le' ? w * h * 4 : null)
function mmfcWrite(rawPath, out, pix, w, h, n, codec) {
  const [name, comp] = codec
  const fb = frameBytes(pix, w, h), buf = Buffer.alloc(fb), rfd = openSync(rawPath, 'r'), fd = openSync(out, 'w')
  const manifest = Buffer.from(JSON.stringify({ v: 1, w, h, pix, fps, frames: n, codec: name, crc: crc32 ? 'crc32' : 'none', timing: { base: `1/${fps}` }, colour: { primaries: 'bt709', transfer: 'bt709', range: 'tv' } }))
  const head = Buffer.alloc(12); MAGIC.copy(head); head.writeUInt32LE(manifest.length, 8)
  writeSync(fd, head); writeSync(fd, manifest)
  let off = 12 + manifest.length
  const index = Buffer.alloc(n * 16)
  const t0 = process.hrtime.bigint()
  for (let i = 0; i < n; i++) {
    readSync(rfd, buf, 0, fb, i * fb)
    const c = comp(buf)
    writeSync(fd, c)
    index.writeBigUInt64LE(BigInt(off), i * 16); index.writeUInt32LE(c.length, i * 16 + 8); index.writeUInt32LE(crc32 ? crc32(c) : 0, i * 16 + 12)
    off += c.length
  }
  const tail = Buffer.alloc(16); tail.writeBigUInt64LE(BigInt(off), 0); MAGIC.copy(tail, 8)
  writeSync(fd, index); writeSync(fd, tail)
  closeSync(fd); closeSync(rfd)
  return Number(process.hrtime.bigint() - t0) / 1e6
}
function mmfcOpen(file) {
  const fd = openSync(file, 'r'), st = statSync(file), tail = Buffer.alloc(16)
  readSync(fd, tail, 0, 16, st.size - 16)
  if (!tail.subarray(8).equals(MAGIC)) throw new Error('bad tail (truncated file: rebuild index by scanning)')
  const indexOff = Number(tail.readBigUInt64LE(0)), head = Buffer.alloc(12)
  readSync(fd, head, 0, 12, 0)
  const man = Buffer.alloc(head.readUInt32LE(8)); readSync(fd, man, 0, man.length, 12)
  const manifest = JSON.parse(man.toString())
  const index = Buffer.alloc(manifest.frames * 16); readSync(fd, index, 0, index.length, indexOff)
  return { fd, manifest, index }
}
function mmfcFrame(h, i, decomp) {
  const off = Number(h.index.readBigUInt64LE(i * 16)), len = h.index.readUInt32LE(i * 16 + 8), crc = h.index.readUInt32LE(i * 16 + 12)
  const b = Buffer.alloc(len); readSync(h.fd, b, 0, len, off)
  if (crc32 && crc32(b) !== crc) throw new Error(`frame ${i} CRC mismatch`)
  return decomp(b)
}

// ---------- reference + helpers ----------
const lavfi = (fmt) => ['-f', 'lavfi', '-i', `testsrc2=size=${size}:rate=${fps}:duration=${seconds}`, '-vf', `${noise ? `noise=alls=${noise}:allf=t,` : ''}format=${fmt}`]
function makeRef() {
  const ref = path.join(tmp, 'ref.mkv')
  const g = ff([...lavfi('yuv444p10le'), '-c:v', 'ffv1', '-level', '3', '-slices', '16', ref])
  if (g.code !== 0) { console.error(g.err.slice(-2000)); process.exit(1) }
  return ref
}
const outPath = (dir, ext) => (ext.endsWith('%') ? path.join(dir, `f%05d.${ext.slice(0, -1)}`) : path.join(dir, `out.${ext}`))
const inArgs = (out) => (out.includes('%') ? ['-framerate', String(fps), '-i', out] : ['-i', out])
function quality(out, ref) {
  const q = ff([...inArgs(out), '-i', ref, '-lavfi', `[0:v]format=yuv444p10le,setpts=N/TB/${fps}[a];[1:v]format=yuv444p10le,setpts=N/TB/${fps}[b];[a]split[a1][a2];[b]split[b1][b2];[a1][b1]ssim;[a2][b2]psnr`, '-f', 'null', '-'])
  const ssimY = /SSIM Y:([\d.]+)/.exec(q.err), ssim = /SSIM .*All:([\d.]+)/.exec(q.err), psnrY = /PSNR y:([\d.inf]+)/.exec(q.err), psnr = /PSNR .*average:([\d.inf]+)/.exec(q.err)
  const num = (m) => (m ? (m[1] === 'inf' ? 'inf' : +m[1]) : null)
  return { ssimY: ssimY ? +ssimY[1] : null, psnrY: num(psnrY), ssim: ssim ? +ssim[1] : null, psnr: num(psnr) }
}
function decodeRow(out) {
  const d = ff(['-benchmark', ...inArgs(out), '-f', 'null', '-'])
  const pf = /Stream #0:0[^\n]*Video: [^,]+(?:\([^)]*\))?, ([a-z0-9]+)/.exec(d.err)
  return { decodeFps: d.code === 0 ? +(frames / (d.ms / 1000)).toFixed(1) : null, decodePix: pf ? pf[1] : null, ...Object.fromEntries(Object.entries(bench(d.err)).map(([k, v]) => [`decode${k[0].toUpperCase()}${k.slice(1)}`, v])) }
}
const spawnBaseline = () => median(Array.from({ length: 7 }, () => ff(['-f', 'lavfi', '-i', 'color=s=16x16:d=0.1', '-frames:v', '1', '-f', 'null', '-']).ms))
function seekPlan() {
  const mid = Math.floor(frames / 2), rnd = []
  let s = 12345
  for (let i = 0; i < 12; i++) { s = (s * 1103515245 + 12345) % 2147483648; rnd.push(s % frames) }
  return { forward: Array.from({ length: 8 }, (_, i) => mid + i), backward: Array.from({ length: 8 }, (_, i) => mid - i), random: rnd }
}
function ffSeek(out, f) {
  if (out.includes('%')) return ff(['-i', out.replace('%05d', String(f + 1).padStart(5, '0')), '-frames:v', '1', '-f', 'null', '-']).ms
  // Accurate seek: -ss before -i decodes from the previous keyframe and drops frames up to the target.
  return ff(['-ss', (f / fps).toFixed(6), '-i', out, '-frames:v', '1', '-f', 'null', '-']).ms
}

const results = []
const meta = { generated: new Date().toISOString(), part, size, fps, seconds, frames, noise, ffmpeg: path.relative(root, FF), node: process.version, zstd: hasZstd, crc32: !!crc32, cpu: os.cpus()[0]?.model, threads: os.cpus().length, ramGB: Math.round(os.totalmem() / 2 ** 30) }
const pick = (list) => list.filter(([l]) => !only || new RegExp(only, 'i').test(l))

if (part === 'codecs' || part === 'seek') {
  const ref = makeRef()
  const base = part === 'seek' ? spawnBaseline() : null
  if (base !== null) meta.spawnBaselineMs = base
  const plan = seekPlan()
  for (const [label, args, ext, note] of pick(C)) {
    const dir = path.join(tmp, `c${results.length}`); mkdirSync(dir, { recursive: true })
    const out = outPath(dir, ext)
    const e = ff(['-benchmark', '-i', ref, ...args, '-an', out])
    const row = { label, note, ok: e.code === 0 }
    if (!row.ok) { row.error = lastErr(e.err); results.push(row); console.log(JSON.stringify(row)); continue }
    if (part === 'codecs') {
      Object.assign(row, { encodeFps: +(frames / (e.ms / 1000)).toFixed(1), encodeCores: bench(e.err).cores, bytes: sizeOf(out) })
      row.mbps = +((row.bytes * 8) / seconds / 1e6).toFixed(1)
      row.mbPerFrame = +(row.bytes / frames / 1e6).toFixed(2)
      Object.assign(row, decodeRow(out), quality(out, ref))
    } else {
      for (const [k, list] of Object.entries(plan)) {
        const ms = list.map((f) => ffSeek(out, f) - base)
        row[`${k}Med`] = median(ms); row[`${k}P95`] = p95(ms)
      }
    }
    results.push(row); console.log(JSON.stringify(row))
    rmSync(dir, { recursive: true, force: true })
  }
  // MMFC prototype rows
  for (const pix of ['rgba', 'yuv420p', 'yuv422p10le']) {
    const raw = path.join(tmp, `raw-${pix}.raw`)
    const r = ff(['-i', ref, '-pix_fmt', pix, '-f', 'rawvideo', raw])
    if (r.code !== 0) { results.push({ label: `MMFC raw ${pix}`, ok: false, error: lastErr(r.err) }); continue }
    for (const codec of compressors()) {
      const label = `MMFC prototype ${codec[0]} per-frame + index, ${pix} (lossless)`
      if (only && !new RegExp(only, 'i').test(label)) continue
      const file = path.join(tmp, `mm-${pix}-${codec[0]}.mmfc`)
      const encMs = mmfcWrite(raw, file, pix, W, H, frames, codec)
      const row = { label, note: `Node ${process.version} zlib; crc32 ${crc32 ? 'per frame' : 'n/a'}`, ok: true }
      const h = mmfcOpen(file)
      if (part === 'codecs') {
        const fb = frameBytes(pix, W, H), rfd = openSync(raw, 'r'), want = Buffer.alloc(fb)
        let exact = true
        const t0 = process.hrtime.bigint()
        for (let i = 0; i < frames; i++) { const got = mmfcFrame(h, i, codec[2]); if (i % 10 === 0) { readSync(rfd, want, 0, fb, i * fb); if (!got.equals(want)) exact = false } }
        const decMs = Number(process.hrtime.bigint() - t0) / 1e6
        closeSync(rfd)
        Object.assign(row, { encodeFps: +(frames / (encMs / 1000)).toFixed(1), encodeCores: 1, bytes: statSync(file).size })
        row.mbps = +((row.bytes * 8) / seconds / 1e6).toFixed(1)
        row.mbPerFrame = +(row.bytes / frames / 1e6).toFixed(2)
        Object.assign(row, { decodeFps: +(frames / (decMs / 1000)).toFixed(1), decodePix: pix, decodeCores: 1, bitExactVsInput: exact, rawMBPerFrame: +(fb / 1e6).toFixed(2), ratio: +((fb * frames) / row.bytes).toFixed(2) })
        Object.assign(row, rawQuality(raw, pix, ref))
      } else {
        for (const [k, list] of Object.entries(plan)) {
          const ms = list.map((f) => { const t0 = process.hrtime.bigint(); mmfcFrame(h, f, codec[2]); return Number(process.hrtime.bigint() - t0) / 1e6 })
          row[`${k}Med`] = median(ms); row[`${k}P95`] = p95(ms)
        }
        row.note += '; in-process (no spawn)'
      }
      closeSync(h.fd)
      results.push(row); console.log(JSON.stringify(row))
      rmSync(file, { force: true })
    }
    rmSync(raw, { force: true })
  }
}

// Quality of a raw MMFC input vs the reference: read the rawvideo file with explicit geometry.
function rawQuality(raw, pix, ref) {
  const q = ff(['-f', 'rawvideo', '-pix_fmt', pix, '-s', size, '-r', String(fps), '-i', raw, '-i', ref, '-lavfi', `[0:v]format=yuv444p10le,setpts=N/TB/${fps}[a];[1:v]format=yuv444p10le,setpts=N/TB/${fps}[b];[a]split[a1][a2];[b]split[b1][b2];[a1][b1]ssim;[a2][b2]psnr`, '-f', 'null', '-'])
  const ssimY = /SSIM Y:([\d.]+)/.exec(q.err), psnrY = /PSNR y:([\d.inf]+)/.exec(q.err)
  return { ssimY: ssimY ? +ssimY[1] : null, psnrY: psnrY ? (psnrY[1] === 'inf' ? 'inf' : +psnrY[1]) : null }
}

if (part === 'panels') {
  const ref = makeRef()
  const NS = (arg('n', '4,9,16,25')).split(',').map(Number)
  const cands = pick(C.filter(([l]) => PANEL_SET.test(l)))
  const workerSrc = `
    const { workerData, parentPort } = require('node:worker_threads'); const fs = require('node:fs'); const zlib = require('node:zlib')
    const { file, frames } = workerData; const fd = fs.openSync(file, 'r'); const st = fs.statSync(file); const tail = Buffer.alloc(16)
    fs.readSync(fd, tail, 0, 16, st.size - 16); const io = Number(tail.readBigUInt64LE(0)); const index = Buffer.alloc(frames * 16); fs.readSync(fd, index, 0, index.length, io)
    const dec = workerData.codec.startsWith('zstd') ? (b) => zlib.zstdDecompressSync(b) : (b) => zlib.inflateRawSync(b)
    const t0 = process.hrtime.bigint()
    for (let i = 0; i < frames; i++) { const off = Number(index.readBigUInt64LE(i * 16)), len = index.readUInt32LE(i * 16 + 8); const b = Buffer.alloc(len); fs.readSync(fd, b, 0, len, off); dec(b) }
    parentPort.postMessage(Number(process.hrtime.bigint() - t0) / 1e6)`
  const runWorkers = (file, codec, n) => Promise.all(Array.from({ length: n }, () => new Promise((res, rej) => { const w = new Worker(workerSrc, { eval: true, workerData: { file, frames, codec } }); w.on('message', res); w.on('error', rej) })))
  const files = []
  for (const [label, args, ext] of cands) {
    const dir = path.join(tmp, `p${files.length}`); mkdirSync(dir, { recursive: true })
    const out = outPath(dir, ext)
    const e = ff(['-i', ref, ...args, '-an', out])
    files.push({ label, out, ok: e.code === 0, err: lastErr(e.err), mbps: e.code === 0 ? +((sizeOf(out) * 8) / seconds / 1e6).toFixed(1) : null })
  }
  for (const pix of ['yuv420p', 'rgba']) {
    const raw = path.join(tmp, `praw-${pix}.raw`)
    ff(['-i', ref, '-pix_fmt', pix, '-f', 'rawvideo', raw])
    const codec = compressors()[0]
    const file = path.join(tmp, `p-${pix}.mmfc`)
    mmfcWrite(raw, file, pix, W, H, frames, codec)
    rmSync(raw, { force: true })
    files.push({ label: `MMFC prototype ${codec[0]} ${pix} (worker threads)`, out: file, ok: true, mmfc: codec[0], mbps: +((statSync(file).size * 8) / seconds / 1e6).toFixed(1) })
  }
  for (const f of files) {
    if (!f.ok) { results.push({ label: f.label, ok: false, error: f.err }); continue }
    for (const n of NS) {
      const t0 = process.hrtime.bigint()
      let per
      if (f.mmfc) per = await runWorkers(f.out, f.mmfc, n)
      else per = (await Promise.all(Array.from({ length: n }, () => ffAsync(['-threads', '1', '-i', f.out, '-f', 'null', '-'])))).map((r) => (r.code === 0 ? r.ms : Infinity))
      const wall = Number(process.hrtime.bigint() - t0) / 1e6
      const fpsPer = per.map((ms) => frames / (ms / 1000))
      const row = { label: f.label, panels: n, ok: true, minStreamFps: +Math.min(...fpsPer).toFixed(1), medianStreamFps: median(fpsPer), aggregateFps: +((frames * n) / (wall / 1000)).toFixed(0), realtime: Math.min(...fpsPer) >= fps, diskMBps: +((f.mbps * n) / 8).toFixed(0) }
      results.push(row); console.log(JSON.stringify(row))
    }
  }
}

if (part === 'share') {
  // One 540p H.264 proxy (current settings) of a 10 s clip; 16 panels in a 4x4 grid of 240x135 tiles.
  const src = path.join(tmp, 'proxy.mp4')
  const g = ff([...lavfi('yuv420p'), ...PROXY_H264, src])
  if (g.code !== 0) { console.error(g.err.slice(-2000)); process.exit(1) }
  const N = Number(arg('n', '16')), dur = 5, step = 0.25
  // Even tile sizes like src/shared/montage/layouts.ts: odd 135-px rows crashed xstack (0xC0000374) once a tile
  // started at odd y=405 in 4:2:0 (13+ panels); the app's xstack graph always uses even cells, so it is not exposed.
  const tile = 'scale=240:134:flags=bilinear'
  // Explicit layout like src/main/sceneGraph.ts.
  const layout = Array.from({ length: N }, (_, i) => `${(i % 4) * 240}_${Math.floor(i / 4) * 134}`).join('|')
  const grid = (ins) => `${ins}xstack=inputs=${N}:layout=${layout}${process.argv.includes('--nofill') ? '' : ':fill=black'}[o]`
  const lbl = (i) => `[t${i}]`
  const cases = [
    ['16 independent decodes, offsets i*0.25 s (separate inputs)', [...Array.from({ length: N }, (_, i) => ['-ss', (i * step).toFixed(2), '-t', String(dur), '-i', src]).flat(), '-filter_complex', Array.from({ length: N }, (_, i) => `[${i}:v]${tile}${lbl(i)}`).join(';') + ';' + grid(Array.from({ length: N }, (_, i) => lbl(i)).join(''))]],
    ['1 decode + split 16, same offset (today\'s export per scene)', ['-t', String(dur), '-i', src, '-filter_complex', `[0:v]split=${N}${Array.from({ length: N }, (_, i) => `[s${i}]`).join('')};` + Array.from({ length: N }, (_, i) => `[s${i}]${tile}${lbl(i)}`).join(';') + ';' + grid(Array.from({ length: N }, (_, i) => lbl(i)).join(''))]],
    ['1 decode + split 16, offsets i*0.25 s (frames held in graph = decoded-frame cache)', ['-t', String(dur + (N - 1) * step), '-i', src, '-filter_complex', `[0:v]${tile},split=${N}${Array.from({ length: N }, (_, i) => `[s${i}]`).join('')};` + Array.from({ length: N }, (_, i) => `[s${i}]trim=start=${(i * step).toFixed(2)}:duration=${dur},setpts=PTS-STARTPTS${lbl(i)}`).join(';') + ';' + grid(Array.from({ length: N }, (_, i) => lbl(i)).join(''))]],
    ['1 decode, loop: first 1 s decoded once and repeated 5x per panel via loop filter (segment cache)', ['-t', '1', '-i', src, '-filter_complex', `[0:v]${tile},loop=loop=4:size=${fps}:start=0,split=${N}${Array.from({ length: N }, (_, i) => `[s${i}]`).join('')};` + grid(Array.from({ length: N }, (_, i) => `[s${i}]`).join(''))]],
    ['16 independent decodes of the same 1 s loop, each looped 5x (-stream_loop 4)', [...Array.from({ length: N }, () => ['-stream_loop', '4', '-t', '5', '-i', src]).flat(), '-filter_complex', Array.from({ length: N }, (_, i) => `[${i}:v]trim=duration=1,setpts=PTS-STARTPTS,${tile},loop=loop=4:size=${fps}:start=0${lbl(i)}`).join(';') + ';' + grid(Array.from({ length: N }, (_, i) => lbl(i)).join(''))]],
  ]
  for (const [label, args] of pick(cases)) {
    const r = ff([...(process.argv.includes('--nobench') ? [] : ['-benchmark']), ...args, '-map', '[o]', '-frames:v', String(dur * fps), ...(arg('sinkcodec', null) ? ['-c:v', arg('sinkcodec', null)] : []), '-f', 'null', '-'])
    const row = { label, ok: r.code === 0, wallMs: Math.round(r.ms), outFps: +((dur * fps) / (r.ms / 1000)).toFixed(1), ...bench(r.err) }
    if (!row.ok) row.error = lastErr(r.err)
    if (process.argv.includes('--debug')) console.log(`exit ${r.code}\n` + r.err.split(/\r?\n/).slice(-15).join('\n'))
    results.push(row); console.log(JSON.stringify(row))
  }
}

const tag = `${part}-${H}p${noise === 6 ? '' : `-noise${noise}`}${arg('tag', null) ? `-${arg('tag', null)}` : ''}`
const outDir = path.join(root, 'planning', 'reports')
writeFileSync(path.join(outDir, `cache-bench-${tag}.json`), JSON.stringify({ meta, results }, null, 2))
const cols = [...new Set(results.flatMap((r) => Object.keys(r)))].filter((k) => !['label', 'note'].includes(k))
let md = `# cache:bench ${tag}\n\n\`${JSON.stringify(meta)}\`\n\n| Candidate | ${cols.join(' | ')} |\n|---|${cols.map(() => '---').join('|')}|\n`
for (const r of results) md += `| ${r.label} | ${cols.map((c) => (r[c] === undefined ? '' : String(r[c]).replace(/\|/g, '/'))).join(' | ')} |\n`
writeFileSync(path.join(outDir, `cache-bench-${tag}.md`), md)
rmSync(tmp, { recursive: true, force: true })
console.log(md)
