// check: oneoff owner=codec-audit retire-after=never
// Codec audit of the ACTUAL delivered binaries (RESEARCH-codec-alternatives-feasibility, CP1).
// Read-only: runs `-version`, `-encoders`, `-decoders`, `-muxers` on every ffmpeg/ffprobe it finds
// (packaged dist first, then vendor/, then the npm fallbacks), hashes Electron's ffmpeg.dll and
// scans it for codec name strings (heuristic only). Writes planning/reports/codec-audit.json + .md.
// Usage: npm run codec:audit [-- --dist <win-unpacked dir>]
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const root = process.cwd()
const argDist = process.argv.indexOf('--dist')
const dist = argDist > 0 ? process.argv[argDist + 1] : path.join(root, 'dist', 'win-unpacked')

// Codec implementations the feasibility study cares about (encoders or decoders).
const INTEREST = [
  'libx264', 'libopenh264', 'h264_nvenc', 'h264_qsv', 'h264_amf', 'h264_mf', 'h264_vulkan', 'h264',
  'libx265', 'hevc_nvenc', 'hevc_qsv', 'hevc_amf', 'hevc_mf', 'hevc_vulkan', 'hevc',
  'aac', 'aac_mf', 'libfdk_aac', 'mp3_mf', 'libmp3lame', 'ac3', 'eac3', 'libopus', 'opus', 'flac', 'alac',
  'pcm_s16le', 'pcm_s24le', 'pcm_f32le',
  'libaom-av1', 'libsvtav1', 'librav1e', 'libdav1d', 'av1_nvenc', 'av1_qsv', 'av1_amf', 'av1_mf', 'av1',
  'libvpx', 'libvpx-vp9', 'vp9_qsv', 'vp9',
  'prores', 'prores_ks', 'prores_aw', 'dnxhd', 'cfhd', 'ffv1', 'utvideo', 'huffyuv', 'ffvhuff', 'magicyuv',
  'mjpeg', 'jpeg2000', 'libopenjpeg', 'png', 'tiff', 'exr', 'dpx', 'qtrle', 'v210',
]
const MUXERS = ['mp4', 'mov', 'matroska', 'webm', 'mxf', 'mxf_opatom', 'avi', 'image2', 'wav', 'flac', 'ogg', 'opus']

const sha = (f) => createHash('sha256').update(readFileSync(f)).digest('hex')

function run(exe, args) {
  const r = spawnSync(exe, args, { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, timeout: 60_000 })
  return { code: r.status, out: (r.stdout || '') + (r.stderr || '') }
}

// Parse `-encoders` / `-decoders` lines: " V....D libx264  description"
function parseCodecList(text) {
  const map = {}
  let started = false
  for (const line of text.split(/\r?\n/)) {
    if (/^ -+$/.test(line)) { started = true; continue }
    if (!started) continue
    const m = /^ ([VASFXBD.]{6}) (\S+)\s+(.*)$/.exec(line)
    if (m) map[m[2]] = { flags: m[1], desc: m[3].trim() }
  }
  return map
}
function parseMuxers(text) {
  const set = new Set()
  for (const line of text.split(/\r?\n/)) {
    const m = /^ [D ]?E\s+(\S+)/.exec(line)
    if (m) for (const n of m[1].split(',')) set.add(n)
  }
  return set
}

function auditFfmpeg(label, exe) {
  if (!existsSync(exe)) return { label, path: exe, present: false }
  const st = statSync(exe)
  const v = run(exe, ['-hide_banner', '-version'])
  const versionLine = v.out.split(/\r?\n/)[0]
  const conf = (/configuration: (.*)/.exec(v.out) || [])[1] || ''
  const isProbe = /ffprobe/i.test(path.basename(exe))
  const base = { label, path: path.relative(root, exe), present: true, bytes: st.size, mtime: st.mtime.toISOString(), sha256: sha(exe), versionLine, configuration: conf.split(/\s+/).filter(Boolean) }
  if (isProbe) {
    const dec = parseCodecList(run(exe, ['-hide_banner', '-decoders']).out)
    return { ...base, decodersOfInterest: INTEREST.filter((c) => dec[c]), decoderCount: Object.keys(dec).length }
  }
  const enc = parseCodecList(run(exe, ['-hide_banner', '-encoders']).out)
  const dec = parseCodecList(run(exe, ['-hide_banner', '-decoders']).out)
  const mux = parseMuxers(run(exe, ['-hide_banner', '-muxers']).out)
  return {
    ...base,
    encoderCount: Object.keys(enc).length,
    decoderCount: Object.keys(dec).length,
    encoders: Object.fromEntries(INTEREST.map((c) => [c, enc[c] ? enc[c].desc : null])),
    decoders: Object.fromEntries(INTEREST.map((c) => [c, dec[c] ? dec[c].desc : null])),
    muxers: Object.fromEntries(MUXERS.map((m) => [m, mux.has(m)])),
    hwaccels: run(exe, ['-hide_banner', '-hwaccels']).out.split(/\r?\n/).slice(1).map((s) => s.trim()).filter(Boolean),
  }
}

// Heuristic string scan of Chromium's ffmpeg.dll: which codec names appear as NUL-terminated strings.
function auditDll(label, file) {
  if (!existsSync(file)) return { label, path: file, present: false }
  const buf = readFileSync(file)
  const names = ['h264', 'hevc', 'aac', 'mp3', 'vp8', 'vp9', 'av1', 'opus', 'vorbis', 'flac', 'theora', 'mpeg4', 'pcm_s16le', 'mov,mp4,m4a,3gp,3g2,mj2', 'matroska,webm', 'ogg', 'wav']
  const hits = {}
  for (const n of names) {
    const needle = Buffer.from(`\0${n}\0`, 'latin1')
    let count = 0, at = -1
    while ((at = buf.indexOf(needle, at + 1)) !== -1) count++
    hits[n] = count
  }
  return { label, path: path.relative(root, file), present: true, bytes: buf.length, sha256: sha(file), nulTerminatedNameHits: hits }
}

const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'))
const build = pkg.build || {}
const electronVersion = (() => { try { return JSON.parse(readFileSync(path.join(root, 'node_modules', 'electron', 'package.json'), 'utf8')).version } catch { return null } })()

const ffmpegs = [
  ['packaged resources/ffmpeg/ffmpeg.exe (used first at runtime)', path.join(dist, 'resources', 'ffmpeg', 'ffmpeg.exe')],
  ['packaged resources/ffmpeg/ffprobe.exe (used first at runtime)', path.join(dist, 'resources', 'ffmpeg', 'ffprobe.exe')],
  ['packaged app.asar.unpacked ffmpeg-static (fallback, still shipped?)', path.join(dist, 'resources', 'app.asar.unpacked', 'node_modules', 'ffmpeg-static', 'ffmpeg.exe')],
  ['packaged app.asar.unpacked ffprobe-static x64 (fallback, still shipped?)', path.join(dist, 'resources', 'app.asar.unpacked', 'node_modules', 'ffprobe-static', 'bin', 'win32', 'x64', 'ffprobe.exe')],
  ['packaged app.asar.unpacked ffprobe-static ia32 (fallback, still shipped?)', path.join(dist, 'resources', 'app.asar.unpacked', 'node_modules', 'ffprobe-static', 'bin', 'win32', 'ia32', 'ffprobe.exe')],
  ['vendor/ffmpeg/ffmpeg.exe (dev tree, packaging source)', path.join(root, 'vendor', 'ffmpeg', 'ffmpeg.exe')],
]
const dlls = [
  ['packaged Electron ffmpeg.dll', path.join(dist, 'ffmpeg.dll')],
  ['node_modules/electron/dist/ffmpeg.dll', path.join(root, 'node_modules', 'electron', 'dist', 'ffmpeg.dll')],
]

const report = {
  generated: new Date().toISOString(),
  dist: path.relative(root, dist),
  distExeMtime: ['Montage Mirage.exe', 'Montage Maker.exe'].map((n) => path.join(dist, n)).filter((f) => existsSync(f)).map((f) => `${path.basename(f)} ${statSync(f).mtime.toISOString()}`)[0] || null,
  electronVersion,
  builderConfig: {
    asarUnpack: build.asarUnpack || null,
    electronDist: build.electronDist || null,
    files: build.files || null,
    winExtraResources: (build.win && build.win.extraResources) || build.extraResources || null,
  },
  ffmpeg: ffmpegs.map(([l, f]) => auditFfmpeg(l, f)),
  chromium: dlls.map(([l, f]) => auditDll(l, f)),
}

const outJson = path.join(root, 'planning', 'reports', 'codec-audit.json')
writeFileSync(outJson, JSON.stringify(report, null, 2))

// Compact markdown matrix: implementation x binary.
const present = report.ffmpeg.filter((b) => b.present && b.encoders)
let md = `# Codec audit of delivered binaries\n\nGenerated ${report.generated} by \`npm run codec:audit\`. Dist: \`${report.dist}\` (exe mtime ${report.distExeMtime}). Electron ${electronVersion}.\n\n`
md += '## Binaries\n\n| Binary | Present | Version | Bytes | sha256 (12) |\n|---|---|---|---|---|\n'
for (const b of report.ffmpeg) md += `| ${b.label} | ${b.present ? 'yes' : 'no'} | ${b.versionLine || ''} | ${b.bytes || ''} | ${b.sha256 ? b.sha256.slice(0, 12) : ''} |\n`
for (const d of report.chromium) md += `| ${d.label} | ${d.present ? 'yes' : 'no'} | Electron ${electronVersion} | ${d.bytes || ''} | ${d.sha256 ? d.sha256.slice(0, 12) : ''} |\n`
md += '\n## Encoder (E) / decoder (D) availability per ffmpeg binary\n\n| Codec impl | ' + present.map((b, i) => `#${i + 1}`).join(' | ') + ' |\n|---|' + present.map(() => '---').join('|') + '|\n'
for (const c of INTEREST) md += `| ${c} | ` + present.map((b) => `${b.encoders[c] ? 'E' : '-'}${b.decoders[c] ? 'D' : '-'}`).join(' | ') + ' |\n'
md += '\n' + present.map((b, i) => `#${i + 1} = ${b.label}`).join('  \n') + '\n'
md += '\n## Muxers\n\n| Muxer | ' + present.map((b, i) => `#${i + 1}`).join(' | ') + ' |\n|---|' + present.map(() => '---').join('|') + '|\n'
for (const m of MUXERS) md += `| ${m} | ` + present.map((b) => (b.muxers[m] ? 'yes' : '-')).join(' | ') + ' |\n'
md += '\n## Configure flags\n\n'
for (const b of report.ffmpeg.filter((x) => x.present)) md += `- **${b.label}**: \`${b.configuration.join(' ')}\`\n`
md += '\n## Chromium ffmpeg.dll codec-name string hits (heuristic, NOT a decoder list)\n\n'
for (const d of report.chromium.filter((x) => x.present)) md += `- **${d.label}**: ${Object.entries(d.nulTerminatedNameHits).map(([k, v]) => `${k}=${v}`).join(', ')}\n`
writeFileSync(path.join(root, 'planning', 'reports', 'codec-audit.md'), md)
console.log(md)
