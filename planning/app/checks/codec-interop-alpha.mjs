// check: oneoff owner=codec-interop-alpha retire-after=never
// Alpha-proxy colour matrix check (RESEARCH-codec-sources-noprop-dll-headroom, 3514ec2 CP4).
// Question: Chromium draws the app's VP9 yuva420p alpha proxy with BT.601 while opaque HD files are drawn as BT.709.
// Does the preview of an alpha clip over a background differ from the exported frame of the same composite?
// Run: npm run codec:interop -- --alpha-matrix --dir <dir> [--electron <path>] [--tag <name>]
// Everything is made in <dir> from lavfi sources (no project, no app profile). No product code is changed.
//   source   : 1280x720 testsrc2 frame, RGBA, alpha 50% everywhere, stored lossless (qtrle ARGB .mov) = an RGB alpha original
//   proxy    : made with the exact args of src/main/proxies.ts make() (alpha branch): scale, format=yuva420p, libvpx-vp9 ...
//   preview  : Chromium canvas filled with the background colour, then drawImage(<video> of the proxy) = layer over background
//   export   : FFmpeg overlay of the original over the background with format=rgb (as src/main/overlays.ts), then
//              format=yuv420p + libx264 (as encoderArgs libx264; SDR export is untagged), read back by Chromium and FFmpeg
//   truth    : the same RGB overlay, read back as RGBA before any YUV step
// Metric: first frame, 64x36 area average, mean abs RGB difference 0-255 (same as codec:interop). Comparing against the
// RGB truth (not an FFmpeg decode) puts the floor at ~0.5-1 (see the BT.709-tagged export row).
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const root = process.cwd()
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d }
const dir = path.resolve(arg('dir', path.join(os.tmpdir(), 'mm-alpha-matrix')))
const tag = arg('tag', 'alpha-matrix')
mkdirSync(dir, { recursive: true })
const FF = [path.join(root, 'vendor', 'ffmpeg', 'ffmpeg.exe'), path.join(root, 'dist', 'win-unpacked', 'resources', 'ffmpeg', 'ffmpeg.exe')].find(existsSync)
if (!FF) { console.error('No self-built ffmpeg found (vendor/ffmpeg or dist).'); process.exit(1) }
const ELECTRON = path.resolve(arg('electron', path.join(root, 'node_modules', 'electron', 'dist', 'electron.exe')))
if (/Programs[\\/]Montage Maker/i.test(ELECTRON)) { console.error('Refusing to run the installed app.'); process.exit(1) }
const run = (bin, args, opts = {}) => spawnSync(bin, args, { encoding: opts.encoding ?? 'utf8', maxBuffer: 256 * 1024 * 1024, timeout: opts.timeout ?? 120000, env: opts.env ?? process.env, windowsHide: true })
const ff = (args, encoding) => run(FF, ['-hide_banner', '-nostdin', '-y', ...args], { encoding })
const must = (r, what) => { if (r.status !== 0) { console.error(`${what} FAILED: ${(r.stderr || '').toString().trim().split(/\r?\n/).slice(-2).join(' | ')}`); process.exit(1) } return r }

const W = 64, H = 36
const BG = arg('bg', '0x4060a0') // a mid blue-grey: every channel has room to shift both ways
const BGRGB = [parseInt(BG.slice(2, 4), 16), parseInt(BG.slice(4, 6), 16), parseInt(BG.slice(6, 8), 16)]
const P = (n) => path.join(dir, n)
const thumbArgs = (matrix) => `scale=${W}:${H}:flags=area${matrix ? `:in_color_matrix=${matrix}` : ''},format=rgba`
const ffThumb = (f, matrix) => { const r = ff(['-i', f, '-frames:v', '1', '-vf', thumbArgs(matrix), '-f', 'rawvideo', '-'], 'buffer'); return r.status === 0 && r.stdout.length === W * H * 4 ? r.stdout : null }
const diff = (a, b) => { if (!a || !b) return null; let s = 0, n = 0, mx = 0; for (let i = 0; i < a.length; i += 4) for (let k = 0; k < 3; k++) { const d = Math.abs(a[i + k] - b[i + k]); s += d; n++; if (d > mx) mx = d } return { mean: +(s / n).toFixed(2), max: mx } }
const fmt = (d) => d ? `${d.mean} (max ${d.max})` : 'n/a'

// ---------- 1. sources ----------
const src = P('alpha-source-qtrle-argb.mov')
must(ff(['-f', 'lavfi', '-i', 'testsrc2=size=1280x720:rate=30:duration=1,format=rgba,colorchannelmixer=aa=0.5', '-c:v', 'qtrle', '-pix_fmt', 'argb', src]), 'source')
const opaqueSrc = P('opaque-source-png-rgb.mov')
must(ff(['-f', 'lavfi', '-i', 'testsrc2=size=1280x720:rate=30:duration=1,format=rgb24', '-c:v', 'png', opaqueSrc]), 'opaque source')

// ---------- 2. proxies: exactly src/main/proxies.ts make() (alpha + opaque branches) ----------
const PROXY_SHORT = 720
const side = (dim) => `trunc(min(${PROXY_SHORT}\\,${dim})/2)*2`
const proxyScale = `scale=w=if(gt(ih\\,iw)\\,${side('iw')}\\,-2):h=if(gt(ih\\,iw)\\,-2\\,${side('ih')}):flags=bilinear`
const alphaProxy = P('proxy-app-vp9-yuva420p.webm')
must(ff(['-i', src, '-an', '-sn', '-dn', '-vf', `${proxyScale},format=yuva420p,setsar=1`, '-c:v', 'libvpx-vp9', '-pix_fmt', 'yuva420p', '-auto-alt-ref', '0', '-deadline', 'realtime', '-cpu-used', '8', '-crf', '30', '-b:v', '0', '-g', '12', '-row-mt', '1', '-threads', '2', '-fps_mode', 'vfr', alphaProxy]), 'app alpha proxy')
// Candidate fix (NOT in the product): convert with the BT.709 matrix and tag the stream BT.709.
const alphaProxy709 = P('proxy-candidate-vp9-yuva420p-bt709-tagged.webm')
must(ff(['-i', src, '-an', '-sn', '-dn', '-vf', `${proxyScale}:out_color_matrix=bt709:out_range=tv,format=yuva420p,setsar=1`, '-c:v', 'libvpx-vp9', '-pix_fmt', 'yuva420p', '-auto-alt-ref', '0', '-deadline', 'realtime', '-cpu-used', '8', '-crf', '30', '-b:v', '0', '-g', '12', '-row-mt', '1', '-threads', '2', '-fps_mode', 'vfr', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', alphaProxy709]), 'candidate alpha proxy')
const opaqueProxy = P('proxy-app-x264-opaque-rgb-source.mp4')
must(ff(['-i', opaqueSrc, '-an', '-sn', '-dn', '-vf', `${proxyScale},format=yuv420p,setsar=1`, '-c:v', 'libx264', '-preset', 'veryfast', '-tune', 'fastdecode', '-crf', '26', '-g', '12', '-keyint_min', '12', '-sc_threshold', '0', '-fps_mode', 'vfr', '-movflags', '+faststart', '-threads', '2', opaqueProxy]), 'opaque proxy')

// ---------- 3. export of the composite + truth ----------
const bgIn = ['-f', 'lavfi', '-i', `color=c=${BG}:size=1280x720:rate=30:duration=1`]
const graph = `[0:v]format=rgba[bg];[bg][1:v]overlay=x=0:y=0:format=rgb:shortest=1`
const truth = must(ff([...bgIn, '-i', src, '-filter_complex', `${graph},${thumbArgs(null)}`, '-frames:v', '1', '-f', 'rawvideo', '-'], 'buffer'), 'truth').stdout
const exported = P('export-x264-yuv420p-untagged.mp4')
must(ff([...bgIn, '-i', src, '-filter_complex', `${graph},format=yuv420p,setsar=1`, '-c:v', 'libx264', '-preset', 'fast', '-crf', '16', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', exported]), 'export')
const exp709 = P('export-x264-yuv420p-bt709-tagged.mp4') // what a 709-tagged SDR export would look like (reference only)
must(ff([...bgIn, '-i', src, '-filter_complex', `${graph},scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,setsar=1`, '-c:v', 'libx264', '-preset', 'fast', '-crf', '16', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-movflags', '+faststart', exp709]), 'export 709')
const opaqueTruth = must(ff(['-i', opaqueSrc, '-frames:v', '1', '-vf', thumbArgs(null), '-f', 'rawvideo', '-'], 'buffer'), 'opaque truth').stdout

// ---------- 4. Chromium: preview composite + export playback ----------
const work = P('alpha-work'); rmSync(work, { recursive: true, force: true }); mkdirSync(work, { recursive: true })
const items = [
  { id: 'preview-app-proxy', file: alphaProxy, bg: BGRGB },
  { id: 'preview-candidate-709-proxy', file: alphaProxy709, bg: BGRGB },
  { id: 'export-untagged', file: exported, bg: null },
  { id: 'export-709-tagged', file: exp709, bg: null },
  { id: 'opaque-app-proxy', file: opaqueProxy, bg: null },
]
const listFile = path.join(work, 'list.json'), outFile = path.join(work, 'out.json'), html = path.join(work, 'p.html'), main = path.join(work, 'main.cjs')
writeFileSync(listFile, JSON.stringify(items))
writeFileSync(html, '<!doctype html><meta charset="utf-8"><body style="margin:0;background:#000"></body>')
writeFileSync(main, `
const { app, BrowserWindow } = require('electron')
const fs = require('fs')
const [list, out, page, profile] = process.argv.slice(-4)
app.setPath('userData', profile)
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required')
app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, width: 800, height: 600, webPreferences: { nodeIntegration: true, contextIsolation: false } })
  await win.loadFile(page)
  const results = []
  for (const it of JSON.parse(fs.readFileSync(list, 'utf8'))) results.push(await win.webContents.executeJavaScript('(' + grab.toString() + ')(' + JSON.stringify(it) + ')').catch((e) => ({ error: String(e) })))
  fs.writeFileSync(out, JSON.stringify({ versions: process.versions, results }))
  app.quit()
})
async function grab(it) {
  const { pathToFileURL } = require('url')
  const W = ${W}, H = ${H}
  const v = document.createElement('video'); v.muted = true; v.preload = 'auto'; v.src = pathToFileURL(it.file).href
  const ev = await Promise.race([new Promise((r) => { v.onloadeddata = () => r('ok'); v.onerror = () => r('error') }), new Promise((r) => setTimeout(() => r('timeout'), 15000))])
  if (ev !== 'ok') return { id: it.id, error: ev }
  const w = v.videoWidth, h = v.videoHeight
  const c = document.createElement('canvas'); c.width = w; c.height = h
  const g = c.getContext('2d')
  if (it.bg) { g.fillStyle = 'rgb(' + it.bg.join(',') + ')'; g.fillRect(0, 0, w, h) } else g.clearRect(0, 0, w, h)
  g.drawImage(v, 0, 0, w, h)
  const d = g.getImageData(0, 0, w, h).data, o = new Array(W * H * 4).fill(0), bx = w / W, by = h / H
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const s = [0, 0, 0, 0]; let n = 0
    for (let yy = Math.floor(y * by); yy < Math.floor((y + 1) * by); yy++) for (let xx = Math.floor(x * bx); xx < Math.floor((x + 1) * bx); xx++) { const i = (yy * w + xx) * 4; for (let k = 0; k < 4; k++) s[k] += d[i + k]; n++ }
    for (let k = 0; k < 4; k++) o[(y * W + x) * 4 + k] = Math.round(s[k] / Math.max(1, n))
  }
  return { id: it.id, w, h, thumb: o }
}
`)
const profile = path.join(os.tmpdir(), `mm-alpha-matrix-electron-${process.pid}`)
const env = { ...process.env }; delete env.ELECTRON_RUN_AS_NODE
const er = run(ELECTRON, [main, listFile, outFile, html, profile], { timeout: 5 * 60000, env })
rmSync(profile, { recursive: true, force: true })
if (!existsSync(outFile)) { console.error(`electron run failed (${er.status ?? er.error?.code}) ${(er.stderr || '').slice(-300)}`); process.exit(1) }
const out = JSON.parse(readFileSync(outFile, 'utf8'))
const cr = Object.fromEntries(out.results.map((r) => [r.id, r.thumb ? Buffer.from(r.thumb) : null]))
for (const r of out.results) if (r.error) console.error(`chromium ${r.id}: ${r.error}`)

// ---------- 5. table ----------
const ffExp = { 709: ffThumb(exported, 'bt709'), 601: ffThumb(exported, 'bt601') }
const rows = [
  ['Preview: app alpha proxy over background (Chromium)', 'truth (RGB overlay)', diff(cr['preview-app-proxy'], truth)],
  ['Export (untagged x264, as shipped) shown in Chromium', 'truth (RGB overlay)', diff(cr['export-untagged'], truth)],
  ['**Preview (app alpha proxy) vs export shown in Chromium**', 'same app, same frame', diff(cr['preview-app-proxy'], cr['export-untagged'])],
  ['Export decoded by FFmpeg with BT.601', 'truth', diff(ffExp[601], truth)],
  ['Export decoded by FFmpeg with BT.709', 'truth', diff(ffExp[709], truth)],
  ['Preview: candidate BT.709-converted + tagged alpha proxy (Chromium)', 'truth', diff(cr['preview-candidate-709-proxy'], truth)],
  ['Candidate 709 proxy preview vs untagged export in Chromium', 'same frame', diff(cr['preview-candidate-709-proxy'], cr['export-untagged'])],
  ['Export with BT.709 tags (reference, not shipped) shown in Chromium', 'truth', diff(cr['export-709-tagged'], truth)],
  ['Opaque RGB source, app x264 proxy (untagged) in Chromium', 'opaque truth', diff(cr['opaque-app-proxy'], opaqueTruth)],
]
const meta = { generated: new Date().toISOString(), tag, ffmpeg: path.relative(root, FF), electron: ELECTRON, versions: `Electron ${out.versions.electron}, Chromium ${out.versions.chrome}`, background: BG }
let md = `# codec:interop --alpha-matrix ${tag}\n\n${JSON.stringify(meta)}\n\nFirst frame, 64x36 area average, mean abs RGB diff 0-255 (max per channel in brackets). Floor of this method ~0.5-1 (the BT.709-tagged export row: correct conversion + tag, Chromium vs RGB truth); the ~6 floor of codec:interop applies only to Chromium-vs-FFmpeg-decode comparisons.\n\n| Compared | Against | Mean diff (max) |\n|---|---|---|\n`
for (const [a, b, d] of rows) md += `| ${a} | ${b} | ${fmt(d)} |\n`
writeFileSync(P(`codec-interop-${tag}.md`), md)
writeFileSync(path.join(root, 'planning', 'reports', `codec-interop-${tag}.md`), md)
console.log(md)
