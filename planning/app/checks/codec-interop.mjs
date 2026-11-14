// check: oneoff owner=codec-interop retire-after=never
// Codec interop check (RESEARCH-codec-alternatives-sources-and-interop, 3514ec CP2 + CP3).
// Tests every media file under --dir (e.g. the output of `npm run codec:bench -- --set pro1080 --keep <dir>`)
// in: (1) the shipped self-built ffprobe, (2) VLC (dummy interface, scene-filter snapshot of the first frames),
// (3) Electron/Chromium <video>/<audio> + decodeAudioData, in an isolated temp profile.
// Colour: each tool's first frame is area-downscaled to 64x36 RGBA and compared (mean abs diff, 0-255) with
// FFmpeg's decode of the same file using the BT.709 and BT.601 matrices; "709"/"601" says which it matches.
// Alpha: --make-extra adds clips whose alpha is 50% everywhere; a tool keeps alpha when mean alpha is ~128.
// Usage: npm run codec:interop -- --dir <dir> [--make-extra] [--electron <path to electron.exe>] [--no-vlc] [--tag <name>]
// Never point --electron at the installed app; use node_modules/electron or an isolated copy of dist.
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync, readFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

// 3514ec2 CP4: `--alpha-matrix` runs the alpha-proxy preview-vs-export colour check instead (codec-interop-alpha.mjs).
if (process.argv.includes('--alpha-matrix')) { await import('./codec-interop-alpha.mjs'); process.exit(0) }
// 3514ec2 CP3 (item 39): `--headroom` runs the audio-headroom-while-previewing check (codec-headroom.mjs).
if (process.argv.includes('--headroom')) { await import('./codec-headroom.mjs'); process.exit(0) }

const root = process.cwd()
const arg =(k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d }
const flag = (k) => process.argv.includes(`--${k}`)
const dir = arg('dir', null) ? path.resolve(arg('dir', null)) : null
if (!dir) { console.error('--dir <dir> required'); process.exit(1) }
mkdirSync(dir, { recursive: true })
const tag = arg('tag', 'default')
const FF = [path.join(root, 'vendor', 'ffmpeg', 'ffmpeg.exe'), path.join(root, 'dist', 'win-unpacked', 'resources', 'ffmpeg', 'ffmpeg.exe')].find(existsSync)
const FP = FF && FF.replace(/ffmpeg\.exe$/, 'ffprobe.exe')
if (!FF || !existsSync(FP)) { console.error('No self-built ffmpeg/ffprobe found (vendor/ffmpeg or dist).'); process.exit(1) }
const VLC = ['C:/Program Files/VideoLAN/VLC/vlc.exe', 'C:/Program Files (x86)/VideoLAN/VLC/vlc.exe'].find(existsSync)
const ELECTRON = path.resolve(arg('electron', path.join(root, 'node_modules', 'electron', 'dist', 'electron.exe')))
if (/Programs[\\/]Montage Maker/i.test(ELECTRON)) { console.error('Refusing to run the installed app.'); process.exit(1) }

const run = (bin, args, opts = {}) => spawnSync(bin, args, { encoding: opts.encoding ?? 'utf8', maxBuffer: 256 * 1024 * 1024, timeout: opts.timeout ?? 120000, env: opts.env ?? process.env, windowsHide: true })
const ff = (args, encoding) => run(FF, ['-hide_banner', '-nostdin', '-y', ...args], { encoding })

// ---------- extra samples: alpha, audio containers, tagged colour ----------
if (flag('make-extra')) {
  const ex = path.join(dir, 'extra')
  mkdirSync(ex, { recursive: true })
  const alphaSrc = ['-f', 'lavfi', '-i', 'testsrc2=size=1280x720:rate=30:duration=2,format=rgba,colorchannelmixer=aa=0.5']
  const vSrc = ['-f', 'lavfi', '-i', 'testsrc2=size=1920x1080:rate=30:duration=2']
  const aSrc = ['-f', 'lavfi', '-i', 'sine=f=440:sample_rate=48000:duration=2', '-ac', '2']
  const jobs = [
    ['alpha-cfhd-gbrap12le.mov', [...alphaSrc, '-c:v', 'cfhd', '-quality', 'film3', '-pix_fmt', 'gbrap12le']],
    ['alpha-prores4444-current-master.mov', [...alphaSrc, '-c:v', 'prores_ks', '-profile:v', '4', '-pix_fmt', 'yuva444p10le']],
    ['alpha-vp9-yuva420p.webm', [...alphaSrc, '-c:v', 'libvpx-vp9', '-deadline', 'realtime', '-cpu-used', '8', '-crf', '30', '-b:v', '0', '-pix_fmt', 'yuva420p', '-auto-alt-ref', '0']],
    ['alpha-utvideo-gbrap.mkv', [...alphaSrc, '-c:v', 'utvideo', '-pix_fmt', 'gbrap']],
    ['alpha-qtrle-argb.mov', [...alphaSrc, '-c:v', 'qtrle', '-pix_fmt', 'argb']],
    ['alpha-png-rgba/f00001.png', [...alphaSrc, '-frames:v', '1', '-c:v', 'png', '-pix_fmt', 'rgba']],
    ['alpha-exr-rgba/f00001.exr', [...alphaSrc, '-frames:v', '1', '-c:v', 'exr', '-compression', 'zip1', '-format', 'half', '-pix_fmt', 'gbrapf32le']],
    ['tagged-h264-bt709.mp4', [...vSrc, '-c:v', 'libx264', '-crf', '18', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv']],
    ['tagged-dnxhr-hqx-bt709.mov', [...vSrc, '-c:v', 'dnxhd', '-profile:v', 'dnxhr_hqx', '-pix_fmt', 'yuv422p10le', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv']],
    ['tagged-ffv1-bt709.mkv', [...vSrc, '-c:v', 'ffv1', '-level', '3', '-pix_fmt', 'yuv422p10le', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv']],
    ['tagged-cfhd-422-bt709.mov', [...vSrc, '-c:v', 'cfhd', '-quality', 'film3', '-pix_fmt', 'yuv422p10le', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv']],
    ['audio-aac.m4a', [...aSrc, '-c:a', 'aac', '-b:a', '192k']],
    ['audio-opus.opus', [...aSrc, '-c:a', 'libopus', '-b:a', '128k']],
    ['audio-opus-in-mp4.mp4', [...aSrc, '-c:a', 'libopus', '-b:a', '128k']],
    ['audio-opus-in-webm.webm', [...aSrc, '-c:a', 'libopus', '-b:a', '128k']],
    ['audio-mp3.mp3', [...aSrc, '-c:a', 'libmp3lame', '-b:a', '192k']],
    ['audio-mp3-in-mp4.mp4', [...aSrc, '-c:a', 'libmp3lame', '-b:a', '192k']],
    ['audio-flac.flac', [...aSrc, '-c:a', 'flac']],
    ['audio-flac-in-mp4.mp4', [...aSrc, '-c:a', 'flac', '-strict', '-2']],
    ['audio-ac3.ac3', [...aSrc, '-c:a', 'ac3', '-b:a', '384k']],
    ['audio-pcm24.wav', [...aSrc, '-c:a', 'pcm_s24le']],
    ['audio-pcm24-in-mov.mov', [...aSrc, '-c:a', 'pcm_s24le']],
  ]
  for (const [name, args] of jobs) {
    const out = path.join(ex, name)
    mkdirSync(path.dirname(out), { recursive: true })
    const r = ff([...args, out])
    console.log(`extra ${name}: ${r.status === 0 ? 'ok' : 'FAILED ' + (r.stderr || '').trim().split(/\r?\n/).slice(-1)[0]}`)
  }
}

// ---------- collect files (image sequences: first file of each folder) ----------
const EXT = /\.(mov|mxf|mkv|mp4|webm|m4a|opus|flac|mp3|ac3|wav|png|tif|tiff|exr|dpx)$/i
const files = []
const walk = (d) => {
  const names = readdirSync(d).sort()
  const seen = new Set()
  for (const n of names) {
    const p = path.join(d, n)
    if (statSync(p).isDirectory()) { if (n !== 'interop-work') walk(p); continue }
    if (!EXT.test(n)) continue
    const ext = path.extname(n).toLowerCase()
    if (/\.(png|tif|tiff|exr|dpx)$/.test(ext)) { if (seen.has(ext)) continue; seen.add(ext) }
    files.push(p)
  }
}
walk(dir)
const work = path.join(dir, 'interop-work')
rmSync(work, { recursive: true, force: true })
mkdirSync(work, { recursive: true })

// ---------- helpers ----------
const W = 64, H = 36
const probe = (f) => {
  const r = run(FP, ['-v', 'error', '-show_entries', 'stream=codec_type,codec_name,profile,pix_fmt,codec_tag_string,color_space,color_range,sample_rate,channels', '-of', 'json', f])
  try { return JSON.parse(r.stdout).streams ?? [] } catch { return [] }
}
// RGBA 64x36 of the first frame of `f` as decoded by FFmpeg (matrix applied to YUV input only).
const ffThumb = (f, matrix) => {
  const vf = `scale=${W}:${H}:flags=area${matrix ? `:in_color_matrix=${matrix}` : ''},format=rgba`
  const r = ff(['-i', f, '-frames:v', '1', '-vf', vf, '-f', 'rawvideo', '-'], 'buffer')
  return r.status === 0 && r.stdout.length === W * H * 4 ? r.stdout : null
}
const diff = (a, b) => { if (!a || !b) return null; let s = 0, n = 0; for (let i = 0; i < a.length; i += 4) { s += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]); n += 3 } return +(s / n).toFixed(2) }
const alphaMean = (a) => { if (!a) return null; let s = 0; for (let i = 3; i < a.length; i += 4) s += a[i]; return Math.round(s / (a.length / 4)) }
const colourVerdict = (thumb, r709, r601) => {
  const d709 = diff(thumb, r709), d601 = diff(thumb, r601)
  if (d709 == null) return { d709, d601, colour: 'n/a' }
  // Closer matrix + both distances. Calibration (3514ec): Chromium drawing a tagged BT.709 H.264 file sits ~6 from
  // FFmpeg's 709 decode (chroma upsampling/scaling differences), so only a best distance > 12 is called OFF.
  const best = d601 != null && d601 < d709 ? ['601', d601] : ['709', d709]
  return { d709, d601, colour: `${best[1] > 12 ? 'OFF ' : ''}${best[0]} (709 ${d709} / 601 ${d601})` }
}

// ---------- ffprobe + references ----------
const rows = files.map((f) => {
  const streams = probe(f)
  const v = streams.find((s) => s.codec_type === 'video'), a = streams.find((s) => s.codec_type === 'audio')
  const row = { file: path.relative(dir, f), kind: v ? 'video' : 'audio', codec: v ? `${v.codec_name}${v.profile ? ' ' + v.profile : ''} ${v.pix_fmt ?? ''} [${v.codec_tag_string}]`.trim() : a ? `${a.codec_name} ${a.sample_rate}Hz ${a.channels}ch` : 'unknown', tagged: v ? `${v.color_space ?? '-'}/${v.color_range ?? '-'}` : '' }
  if (v) {
    row._r709 = ffThumb(f, 'bt709'); row._r601 = ffThumb(f, 'bt601')
    row.ffAlpha = alphaMean(row._r709)
  }
  row.ffprobe = streams.length ? 'opened' : 'NOT opened'
  return row
})

// ---------- VLC ----------
if (VLC && !flag('no-vlc')) {
  rows.forEach((row, i) => {
    const f = path.join(dir, row.file)
    const snap = path.join(work, `vlc-${i}`)
    mkdirSync(snap, { recursive: true })
    const log = path.join(work, `vlc-${i}.log`)
    const args = ['--intf=dummy', '--dummy-quiet', '--no-one-instance', '--no-qt-privacy-ask', '--aout=dummy', '--avcodec-hw=none', '--play-and-exit', '--rate=4', '--verbose=2', '--file-logging', `--logfile=${log}`]
    if (row.kind === 'video') args.push('--vout=dummy', '--video-filter=scene', '--scene-format=png', `--scene-path=${snap}`, '--scene-prefix=s', '--scene-ratio=1', '--scene-replace')
    if (/\.(png|tif|tiff|exr|dpx)$/i.test(f)) args.push('--image-duration=1')
    const r = run(VLC, [...args, f], { timeout: 60000 })
    const txt = existsSync(log) ? readFileSync(log, 'utf8') : ''
    const dec = [...txt.matchAll(/using (?:video |audio )?decoder module "([^"]+)"/g)].map((m) => m[1])
    const bad = /no suitable decoder|is not supported|cannot open|could not decode|unidentified codec|Codec `[^']+' \([^)]*\) is not supported/i.exec(txt)
    const first = /Received first picture|first picture|buffering done/i.test(txt) || /decoder.*(?:audio output|Audio output)/.test(txt)
    row.vlcDecoder = dec.length ? [...new Set(dec)].join('+') : '-'
    row.vlc = r.error ? `timeout/error ${r.error.code ?? ''}` : bad ? `NOT: ${bad[0].slice(0, 60)}` : dec.length ? 'opened+decoded' : 'NOT decoded'
    if (row.kind === 'video') {
      const png = path.join(snap, 's.png')
      row.vlcSnap = existsSync(png)
      if (row.vlcSnap) {
        const t = ff(['-i', png, '-frames:v', '1', '-vf', `scale=${W}:${H}:flags=area,format=rgba`, '-f', 'rawvideo', '-'], 'buffer')
        const thumb = t.status === 0 && t.stdout.length === W * H * 4 ? t.stdout : null
        Object.assign(row, Object.fromEntries(Object.entries(colourVerdict(thumb, row._r709, row._r601)).map(([k, val]) => [`vlc_${k}`, val])))
      } else row.vlc_colour = first ? 'no snapshot' : 'no picture'
    }
  })
} else rows.forEach((r) => { r.vlc = VLC ? 'skipped' : 'VLC not installed' })

// ---------- Electron / Chromium ----------
if (existsSync(ELECTRON)) {
  const profile = path.join(os.tmpdir(), `mm-codec-interop-electron-${process.pid}`)
  const listFile = path.join(work, 'electron-list.json'), outFile = path.join(work, 'electron-out.json')
  writeFileSync(listFile, JSON.stringify(rows.map((r) => ({ file: path.join(dir, r.file), kind: r.kind }))))
  const html = path.join(work, 'probe.html')
  writeFileSync(html, '<!doctype html><meta charset="utf-8"><body></body>')
  const main = path.join(work, 'electron-main.cjs')
  writeFileSync(main, `
const { app, BrowserWindow } = require('electron')
const fs = require('fs')
const [list, out, page, profile] = process.argv.slice(-4)
app.setPath('userData', profile)
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required')
app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, width: 800, height: 600, webPreferences: { nodeIntegration: true, contextIsolation: false, webSecurity: true } })
  await win.loadFile(page)
  const items = JSON.parse(fs.readFileSync(list, 'utf8'))
  const results = []
  for (const it of items) {
    const r = await win.webContents.executeJavaScript('(' + probe.toString() + ')(' + JSON.stringify(it) + ')').catch((e) => ({ error: String(e) }))
    results.push(r)
  }
  fs.writeFileSync(out, JSON.stringify({ versions: process.versions, results }))
  app.quit()
})
async function probe(it) {
  const { pathToFileURL } = require('url')
  const fs = require('fs')
  const url = pathToFileURL(it.file).href
  const isImg = /\\.(png|tif|tiff|exr|dpx)$/i.test(it.file)
  const timeout = (ms) => new Promise((res) => setTimeout(() => res('timeout'), ms))
  const W = 64, H = 36
  const thumbOf = (el, w, h) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h
    const g = c.getContext('2d'); g.clearRect(0, 0, w, h); g.drawImage(el, 0, 0, w, h)
    const d = g.getImageData(0, 0, w, h).data, o = new Array(W * H * 4).fill(0)
    const bx = w / W, by = h / H
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const s = [0, 0, 0, 0]; let n = 0
      for (let yy = Math.floor(y * by); yy < Math.floor((y + 1) * by); yy++) for (let xx = Math.floor(x * bx); xx < Math.floor((x + 1) * bx); xx++) { const i = (yy * w + xx) * 4; s[0] += d[i]; s[1] += d[i + 1]; s[2] += d[i + 2]; s[3] += d[i + 3]; n++ }
      for (let k = 0; k < 4; k++) o[(y * W + x) * 4 + k] = Math.round(s[k] / Math.max(1, n))
    }
    return o
  }
  if (isImg) {
    const img = new Image(); img.src = url
    const ok = await Promise.race([img.decode().then(() => true, () => false), timeout(10000)])
    return ok === true ? { el: 'img', ok: true, w: img.naturalWidth, h: img.naturalHeight, thumb: thumbOf(img, img.naturalWidth, img.naturalHeight) } : { el: 'img', ok: false, error: ok === 'timeout' ? 'timeout' : 'decode failed' }
  }
  const el = document.createElement(it.kind === 'video' ? 'video' : 'audio')
  el.muted = true; el.preload = 'auto'; el.src = url
  const res = { el: el.tagName.toLowerCase(), canPlayType: '' }
  const ev = await Promise.race([new Promise((r) => { el.onloadeddata = () => r('loadeddata'); el.onerror = () => r('error') }), timeout(15000)])
  res.event = ev
  if (ev !== 'loadeddata') { res.ok = false; res.error = el.error ? el.error.code + ' ' + (el.error.message || '') : ev; }
  else {
    res.duration = +el.duration.toFixed(2)
    if (it.kind === 'video') {
      res.w = el.videoWidth; res.h = el.videoHeight
      if (el.videoWidth) res.thumb = thumbOf(el, el.videoWidth, el.videoHeight)
    }
    const t0 = el.currentTime
    await el.play().catch(() => {})
    await timeout(700)
    res.advanced = el.currentTime > t0
    el.pause()
    res.ok = !!res.advanced && (it.kind !== 'video' || el.videoWidth > 0)
  }
  el.removeAttribute('src'); el.load()
  if (it.kind === 'audio') {
    try {
      const buf = fs.readFileSync(it.file)
      const ctx = new AudioContext()
      const ab = await ctx.decodeAudioData(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength))
      res.decodeAudioData = 'ok ' + ab.numberOfChannels + 'ch ' + ab.sampleRate
      ctx.close()
    } catch (e) { res.decodeAudioData = 'FAILED ' + (e && e.message || e) }
  }
  return res
}
`)
  const env = { ...process.env }
  delete env.ELECTRON_RUN_AS_NODE
  const r = run(ELECTRON, [main, listFile, outFile, html, profile], { timeout: 20 * 60000, env })
  if (existsSync(outFile)) {
    const out = JSON.parse(readFileSync(outFile, 'utf8'))
    rows.versions = out.versions
    out.results.forEach((res, i) => {
      const row = rows[i]
      row.chromium = res.ok ? 'plays' : `NOT: ${res.error ?? res.event ?? 'no frames'}`
      if (res.decodeAudioData) row.chromiumDecodeAudio = res.decodeAudioData
      if (res.thumb) {
        const t = Buffer.from(res.thumb)
        Object.assign(row, Object.fromEntries(Object.entries(colourVerdict(t, row._r709, row._r601)).map(([k, val]) => [`cr_${k}`, val])))
        row.crAlpha = alphaMean(t)
      }
    })
  } else rows.forEach((row) => { row.chromium = `electron run failed (${r.status ?? r.error?.code}) ${(r.stderr || '').slice(-200)}` })
  rmSync(profile, { recursive: true, force: true })
} else rows.forEach((row) => { row.chromium = 'electron not found' })

// ---------- report ----------
const versions = rows.versions ? `Electron ${rows.versions.electron}, Chromium ${rows.versions.chrome}` : 'Electron not run'
const vlcVer = VLC ? VLC : 'not installed'
const clean = rows.map(({ _r709, _r601, ...r }) => r)
const meta = { generated: new Date().toISOString(), tag, dir, ffmpeg: path.relative(root, FF), vlc: vlcVer, electron: ELECTRON, versions }
writeFileSync(path.join(dir, `codec-interop-${tag}.json`), JSON.stringify({ meta, rows: clean }, null, 2))
let md = `# codec:interop ${tag}\n\n${JSON.stringify(meta)}\n\n`
md += 'Colour = first frame, 64x36 area average, mean abs RGB diff (0-255) vs FFmpeg decode with the BT.709 / BT.601 matrix; the closer matrix is named, OFF when both are > 12. VLC colour is its scene-filter snapshot (VLC\'s own snapshot conversion), not what VLC shows on screen. Alpha = mean alpha 0-255 (extra alpha clips are 50% = ~128; 255 = alpha dropped).\n\n'
md += '| File | Codec (ffprobe) | Tagged | VLC | VLC decoder | VLC colour | Chromium (Electron) | Chromium colour | Chromium alpha | FFmpeg alpha | decodeAudioData |\n|---|---|---|---|---|---|---|---|---|---|---|\n'
for (const r of clean) md += `| ${r.file.replace(/\\/g, '/')} | ${r.codec} | ${r.tagged} | ${r.vlc} | ${r.vlcDecoder ?? ''} | ${r.vlc_colour ?? ''} | ${r.chromium} | ${r.cr_colour ?? ''} | ${r.crAlpha ?? ''} | ${r.ffAlpha ?? ''} | ${r.chromiumDecodeAudio ?? ''} |\n`
writeFileSync(path.join(dir, `codec-interop-${tag}.md`), md)
writeFileSync(path.join(root, 'planning', 'reports', `codec-interop-${tag}.md`), md)
console.log(md)
