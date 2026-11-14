#!/usr/bin/env node
/**
 * Read-only legal SBOM generator (DOCS-SBOM-licence-inventory).
 * Writes docs/legal/SBOM.md and docs/legal/SBOM.json from package-lock,
 * known native/vendor components, and optional live FFmpeg/Electron probes.
 *
 * Usage: node scripts/legal/sbom.mjs
 * Does not modify product code, binaries, or release scripts.
 * Engineering inventory only — not legal advice.
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = join(__dirname, '../..')
const require = createRequire(import.meta.url)
const generatedAt = new Date().toISOString()

const FLAG = {
  copyleft: 'copyleft',
  attribution: 'attribution-only',
  unknown: 'unknown/unverified',
  proprietary: 'proprietary',
  revenue: 'revenue-tiered',
  trademark: 'trademark-guidelines',
  patent: 'codec-patent-pool'
}

function sha256File(p) {
  if (!existsSync(p)) return null
  return createHash('sha256').update(readFileSync(p)).digest('hex')
}

function nameOf(path) {
  const i = path.lastIndexOf('node_modules/')
  return i < 0 ? path : path.slice(i + 'node_modules/'.length)
}

function licenceOf(entry) {
  const l = entry.license
  if (!l) return 'UNKNOWN'
  return typeof l === 'string' ? l : String(l.type ?? l)
}

function classifyNpmLicence(licence) {
  if (/UNKNOWN/i.test(licence)) return FLAG.unknown
  if (/\b(A?GPL|LGPL|MPL)\b/i.test(licence)) return FLAG.copyleft
  return FLAG.attribution
}

function npmProductionComponents(lock) {
  const out = []
  for (const [path, e] of Object.entries(lock.packages ?? {})) {
    if (!path || e.dev) continue
    const name = nameOf(path)
    const licence = licenceOf(e)
    out.push({
      id: `npm:${name}@${e.version ?? 'unknown'}`,
      name,
      version: e.version ?? 'unknown',
      category: 'npm-production',
      licence,
      flags: [classifyNpmLicence(licence)],
      source: e.resolved ?? path,
      notes: 'From package-lock.json production tree; also covered by npm run sbom -- --check'
    })
  }
  out.sort((a, b) => a.name.localeCompare(b.name) || a.version.localeCompare(b.version))
  return out
}

function probeFfmpeg(bin, label) {
  if (!bin || !existsSync(bin)) {
    return { available: false, path: bin ?? null, label }
  }
  let versionLines = []
  let buildconf = null
  try {
    const text = execFileSync(bin, ['-version'], { encoding: 'utf8', maxBuffer: 2e6 })
    versionLines = text.split(/\r?\n/).slice(0, 8)
    const conf = versionLines.find((l) => /configuration:/i.test(l))
    if (conf) buildconf = conf.replace(/^configuration:\s*/i, '')
  } catch (err) {
    return { available: true, path: bin, label, error: String(err?.message ?? err) }
  }
  return {
    available: true,
    path: bin,
    label,
    sha256: sha256File(bin),
    versionLines,
    buildconf,
    gpl: /--enable-gpl/.test(buildconf ?? ''),
    version3: /--enable-version3/.test(buildconf ?? '')
  }
}

function electronFfmpeg() {
  try {
    const electronDir = dirname(require.resolve('electron/package.json'))
    const dll = join(electronDir, 'dist', 'ffmpeg.dll')
    const pkg = JSON.parse(readFileSync(join(electronDir, 'package.json'), 'utf8'))
    const present = existsSync(dll)
    let stringHits = null
    if (present) {
      const buf = readFileSync(dll)
      const s = buf.toString('latin1')
      const keys = ['h264', 'H264', 'aac', 'AAC', 'hevc', 'HEVC', 'vp9', 'VP9', 'av1', 'AV1', 'opus', 'mp3']
      stringHits = Object.fromEntries(keys.map((k) => [k, (s.match(new RegExp(k, 'g')) || []).length]))
    }
    return {
      electronVersion: pkg.version,
      ffmpegDllPath: present ? dll : null,
      ffmpegDllSha256: present ? sha256File(dll) : null,
      ffmpegDllBytes: present ? readFileSync(dll).length : null,
      decoderStringHits: stringHits,
      notes: [
        'Packaged Chromium/Electron media stack uses this ffmpeg.dll (decode/playback), separate from app ffmpeg.exe/ffprobe.exe used for export/convert/probe.',
        'String hits are heuristic only — not a full decoder list. electron-builder can swap Electron\'s no-proprietary-codecs ffmpeg build (feasibility: task 3514e).',
        'Chromium also ships LICENSES.chromium.html alongside the DLL.'
      ]
    }
  } catch (err) {
    return { error: String(err?.message ?? err) }
  }
}

function sharpVersions() {
  try {
    const sharp = require('sharp')
    return sharp.versions
  } catch {
    return null
  }
}

function juceVersion() {
  const cmake = join(root, 'native/third_party/JUCE/CMakeLists.txt')
  if (!existsSync(cmake)) return null
  const m = /project\(JUCE VERSION ([\d.]+)/.exec(readFileSync(cmake, 'utf8'))
  return m?.[1] ?? 'unknown'
}

function staticComponents({ ffmpeg, ffprobe, electron, sharpVer, juceVer }) {
  const components = []

  components.push({
    id: 'runtime:electron',
    name: 'Electron (+ Chromium + Node)',
    version: electron.electronVersion ?? 'unknown',
    category: 'runtime-shell',
    licence: 'MIT (Electron); Chromium/Node carry own OSS licences in LICENSES.chromium.html',
    flags: [FLAG.attribution, FLAG.patent],
    source: 'npm electron (devDependency; packaged into app)',
    notes: 'Shell for the product. Packaged Chromium media may decode H.264/AAC etc. via ffmpeg.dll — patent questions are separate from MIT copyright.'
  })

  components.push({
    id: 'runtime:electron-ffmpeg-dll',
    name: 'Electron/Chromium ffmpeg.dll',
    version: electron.electronVersion ?? 'unknown',
    category: 'runtime-media',
    licence: 'FFmpeg stack inside Electron build (verify per Electron release notes); Electron MIT wraps distribution',
    flags: [FLAG.copyleft, FLAG.patent, FLAG.unknown],
    source: electron.ffmpegDllPath ?? 'node_modules/electron/dist/ffmpeg.dll',
    sha256: electron.ffmpegDllSha256 ?? null,
    bytes: electron.ffmpegDllBytes ?? null,
    decoderStringHits: electron.decoderStringHits ?? null,
    notes: (electron.notes ?? []).join(' ')
  })

  // `--ffmpeg-dir vendor/ffmpeg-public-safe`: inventory the self-built public-safe (LGPL) binaries that release builds ship.
  if (ffmpeg.publicSafe) {
    for (const [tool, probe] of [['ffmpeg', ffmpeg], ['ffprobe', ffprobe]]) {
      components.push({
        id: `binary:${tool}`,
        name: `${tool}.exe (self-built, public-safe LGPL profile)`,
        version: probe.versionLines?.[0] ?? 'unknown',
        category: 'bundled-binary',
        licence: 'LGPL-3.0-or-later (--enable-version3; no --enable-gpl, --enable-nonfree, x264, x265 or LAME)',
        flags: [FLAG.copyleft, FLAG.patent],
        source: probe.path,
        sha256: probe.sha256 ?? null,
        buildconf: probe.buildconf ?? null,
        notes: 'Separate process spawned by main, replaceable by the user. Built from pinned source (scripts/ffmpeg/versions.json + profiles.json); LGPL/GPL texts and NOTICE-FFmpeg.txt ship next to it; corresponding source archive attached to each release. H.264/AAC encode via Windows Media Foundation (h264_mf/aac_mf). See docs/CODEC-LICENSING.md.'
      })
    }
  } else {
  components.push({
    id: 'binary:ffmpeg',
    name: 'ffmpeg.exe (ffmpeg-static / gyan essentials)',
    version: ffmpeg.versionLines?.[0] ?? 'unknown',
    category: 'bundled-binary',
    licence: 'GPL-3.0-or-later (observed --enable-gpl --enable-version3)',
    flags: [FLAG.copyleft, FLAG.patent],
    source: ffmpeg.path,
    sha256: ffmpeg.sha256 ?? null,
    buildconf: ffmpeg.buildconf ?? null,
    notes: 'Separate process spawned by main. Provenance: www.gyan.dev essentials_build; corresponding source/build scripts/patches for exact static binary still need verified archive/offer (owner option A after 3495f2: build ourselves). See docs/CODEC-LICENSING.md.'
  })

  components.push({
    id: 'binary:ffprobe',
    name: 'ffprobe.exe (ffprobe-static)',
    version: ffprobe.versionLines?.[0] ?? 'unknown',
    category: 'bundled-binary',
    licence: 'MIT wrapper; inspected Windows binary GPL-3.0-or-later (--enable-gpl --enable-version3)',
    flags: [FLAG.copyleft, FLAG.unknown],
    source: ffprobe.path,
    sha256: ffprobe.sha256 ?? null,
    buildconf: ffprobe.buildconf ?? null,
    notes: 'Different older build (4.0.2) from ffmpeg 6.1.1. Exact builder/dependency/source provenance NOT established — remediation before claiming GPL compliance.'
  })
  }

  components.push({
    id: 'native:juce',
    name: 'JUCE',
    version: juceVer ?? '9.0.5 (expected)',
    category: 'native-vendored',
    licence: 'JUCE 9 EULA (Starter free while revenue < US$20,000 / prior 12 months; Indie/Pro paid tiers)',
    flags: [FLAG.revenue, FLAG.proprietary],
    source: 'native/third_party/JUCE (VENDORED.txt, JUCE.spdx.json)',
    notes: 'Statically linked into mm-audio-service.exe (extraResources). §2.3 restricts placing Framework under source-disclosing licences — counsel must review with GPL FFmpeg packaging. See docs/THIRD-PARTY-AUDIO.md.'
  })

  components.push({
    id: 'native:vst3-sdk',
    name: 'Steinberg VST3 SDK (when plugin hosting ships)',
    version: 'vendored with JUCE 9.0.5 tree; product host not shipping yet',
    category: 'native-sdk',
    licence: 'MIT (VST 3.8+; JUCE vendors LICENSE.txt MIT)',
    flags: [FLAG.attribution, FLAG.trademark],
    source: 'JUCE modules / steinbergmedia/vst3sdk LICENSE.txt',
    notes: 'Copyright+licence text must ship in notices when hosting links. VST trademark/logo: separate Steinberg Usage Guidelines. No VST3 host in current product journeys (see DAW-FEATURE-MATRIX).'
  })

  components.push({
    id: 'native:asio-sdk',
    name: 'Steinberg ASIO SDK',
    version: '2.3.4 (opt-in builds only; never committed)',
    category: 'native-sdk',
    licence: 'Proprietary Steinberg Licensing Agreement',
    flags: [FLAG.proprietary, FLAG.trademark],
    source: 'MM_ASIO_SDK_DIR on build machine; planning/legal/ASIO-STATUS.md',
    notes: 'Agreement signed+submitted 2026-11-09; awaiting countersignature. Shipping builds keep JUCE_ASIO=0 until planning/legal/ASIO-EXECUTED. WASAPI always remains.'
  })

  components.push({
    id: 'native:mm-audio-service',
    name: 'mm-audio-service.exe',
    version: 'built from native/audio-service',
    category: 'native-binary',
    licence: 'Proprietary app binary; embeds JUCE under EULA',
    flags: [FLAG.proprietary, FLAG.revenue],
    source: 'native/audio-service/build/Release/mm-audio-service.exe → resources/audio-service/',
    notes: 'Packaged via electron-builder extraResources. Real-time audio; no FFmpeg link.'
  })

  components.push({
    id: 'native:mm-plugin-scanner',
    name: 'mm-plugin-scanner.exe',
    version: 'built from native/audio-service (DAW-E2)',
    category: 'native-binary',
    licence: 'Proprietary app binary; embeds JUCE under EULA and the VST3 SDK (MIT, vendored by JUCE)',
    flags: [FLAG.proprietary, FLAG.revenue, FLAG.attribution, FLAG.trademark],
    source: 'native/audio-service/build/Release/mm-plugin-scanner.exe → resources/audio-service/',
    notes: 'Packaged via electron-builder extraResources. Short-lived child of main that reads one VST3 file per run; VST3 SDK copyright/licence text must stay in shipped notices; VST3 trademark usage guidelines apply.'
  })

  const vips = sharpVer?.vips ?? 'unknown'
  components.push({
    id: 'image:sharp-libvips',
    name: 'sharp + bundled libvips (+ codecs)',
    version: `sharp ${sharpVer?.sharp ?? '0.35.5'}; libvips ${vips}`,
    category: 'image-stack',
    licence: 'sharp Apache-2.0; libvips LGPL-3.0 (dynamic/bundled native); transitive codecs vary (aom, heif/libheif, mozjpeg, webp, …)',
    flags: [FLAG.copyleft, FLAG.attribution, FLAG.patent],
    source: 'npm sharp / @img/sharp-win32-x64',
    versions: sharpVer,
    notes: 'Used for stills/thumbs. LGPL obligations (dynamic linking / replaceability / notices) need counsel confirmation for the packaged layout. HEIC via libheif also appears through heic-decode.'
  })

  components.push({
    id: 'image:heic-decode',
    name: 'heic-decode (+ libheif)',
    version: '2.1.0',
    category: 'image-stack',
    licence: 'ISC (wrapper); libheif LGPL-3.0',
    flags: [FLAG.copyleft, FLAG.attribution, FLAG.patent],
    source: 'npm heic-decode',
    notes: 'HEIC/HEIF import path. Patent questions for HEVC-in-HEIC are separate from LGPL copyright.'
  })

  for (const [pkg, font] of [
    ['@fontsource/inter', 'Inter'],
    ['@fontsource/space-grotesk', 'Space Grotesk'],
    ['@fontsource/share-tech-mono', 'Share Tech Mono'],
    ['@fontsource/courier-prime', 'Courier Prime']
  ]) {
    components.push({
      id: `font:${pkg}`,
      name: font,
      version: 'bundled woff2 via fontsource',
      category: 'font',
      licence: 'SIL Open Font License 1.1',
      flags: [FLAG.attribution],
      source: `npm ${pkg}`,
      notes: 'Offline via src/renderer/src/fonts/fonts.css'
    })
  }

  components.push({
    id: 'brand:icons',
    name: 'App / installer / taskbar icons (A4 tile)',
    version: 'designs/concept LogoOptical / LogoLockup',
    category: 'brand-assets',
    licence: 'Proprietary Montage Mirage brand assets',
    flags: [FLAG.proprietary],
    source: 'build/icon.ico, build/icon.png; designs/concept/',
    notes: 'Owner brand rules: A1 Sharp Peaks mark + MONTAGE MIRAGE wordmark; A4 tile as app icon.'
  })

  components.push({
    id: 'content:demo-samples',
    name: 'Demo / sample / fixture content',
    version: 'repo fixtures under planning/app and test/',
    category: 'content',
    licence: 'Mostly internal test fixtures; verify before any public demo pack ships',
    flags: [FLAG.unknown],
    source: 'planning/app/shots/fixtures, test fixtures',
    notes: 'No separate commercial sample library shipped in the app package today. Any future demo media needs its own licence row.'
  })

  components.push({
    id: 'ai:models',
    name: 'AI / ML model weights',
    version: 'none shipped in current package',
    category: 'ai-ml',
    licence: 'n/a',
    flags: [FLAG.attribution],
    source: 'ORT WASM provider path exists in architecture docs; no bundled weights inventoried in this pass',
    notes: 'If weights are added later, record licence + redistribution terms before packaging.'
  })

  // Key libraries inside our ffmpeg build (from observed buildconf / CODEC-LICENSING)
  for (const row of [
    ['libx264', 'H.264 software encode', 'GPL (x264)', [FLAG.copyleft, FLAG.patent]],
    ['libx265', 'HEVC software encode', 'GPL (x265)', [FLAG.copyleft, FLAG.patent]],
    ['libvpx', 'VP8/VP9', 'BSD-style (WebM)', [FLAG.attribution, FLAG.patent]],
    ['libaom', 'AV1 (compiled; product export uses NVENC)', 'BSD-2 + Alliance patents policy', [FLAG.attribution, FLAG.patent]],
    ['libopus', 'Opus audio', 'BSD + patent grant', [FLAG.attribution, FLAG.patent]],
    ['libmp3lame', 'MP3 encode', 'LGPL (LAME)', [FLAG.copyleft]],
    ['native aac (FFmpeg)', 'AAC encode/decode in FFmpeg', 'FFmpeg (part of GPL build here)', [FLAG.copyleft, FLAG.patent]],
    ['NVENC/QSV/AMF (via FFmpeg)', 'GPU encode through vendor libs', 'Vendor SDK / driver; FFmpeg wrappers', [FLAG.proprietary, FLAG.patent]],
    ['Media Foundation (FFmpeg build flag)', 'OS media interfaces in buildconf', 'OS component; not a Mirage encoder product path today', [FLAG.unknown, FLAG.patent]]
  ]) {
    components.push({
      id: `codec-impl:${row[0]}`,
      name: row[0],
      version: 'as compiled into bundled ffmpeg 6.1.1 essentials (gyan)',
      category: 'codec-implementation',
      licence: row[2],
      flags: row[3],
      source: 'docs/codec-evidence/ffmpeg-buildconf.txt + live -version',
      notes: row[1]
    })
  }

  return components
}

/** Product capability matrix (engineering observation). Patent ≠ copyright. */
function codecCapabilityMatrix() {
  return [
    {
      codec: 'H.264 / AVC',
      import: 'yes (FFmpeg decode; Chromium playback may also)',
      previewPlay: 'yes',
      export: 'yes (default mp4-h264; mkv-h264)',
      transcode: 'yes',
      record: 'indirect (capture/encode paths use H.264 where selected)',
      stream: 'not a Mirage streaming service; N/A product feature',
      implementations: [
        { path: 'software', impl: 'libx264 in bundled ffmpeg.exe', copyright: 'GPL (x264) inside GPL FFmpeg' },
        { path: 'GPU', impl: 'h264_nvenc / h264_qsv / h264_amf via FFmpeg', copyright: 'vendor + FFmpeg' },
        { path: 'OS', impl: 'Media Foundation flag in buildconf; no dedicated MF exporter product path', copyright: 'OS' },
        { path: 'Chromium', impl: 'Electron ffmpeg.dll decode for <video>', copyright: 'Electron/Chromium FFmpeg build' }
      ],
      patentNotes: 'Via LA AVC/H.264 PC-software category published: first 100,000 units/yr $0 then $0.20/unit (verified page read 2026-11-09). Applicability to this app = owner/counsel.'
    },
    {
      codec: 'HEVC / H.265',
      import: 'yes (FFmpeg; HEIC stills via libheif)',
      previewPlay: 'yes where decoded',
      export: 'yes (mp4-hevc / mkv-hevc; CPU x265 or hevc_nvenc)',
      transcode: 'yes',
      record: 'possible if selected',
      stream: 'N/A',
      implementations: [
        { path: 'software', impl: 'libx265 in ffmpeg.exe', copyright: 'GPL (x265)' },
        { path: 'GPU', impl: 'hevc_nvenc', copyright: 'vendor + FFmpeg' },
        { path: 'image', impl: 'libheif / heic-decode for HEIC', copyright: 'LGPL-3.0 libheif' }
      ],
      patentNotes: 'Via LA HEVC/VVC + Access Advance VCL/HEVC programmes; Access Advance FAQ (read 2026-11-09): free downloads generally need a licence (contact for exceptions). Unpooled holders may exist. Keep in product plans; counsel decides.'
    },
    {
      codec: 'AAC',
      import: 'yes',
      previewPlay: 'yes',
      export: 'yes (default with H.264/HEVC/AV1 MP4/MKV; M4A)',
      transcode: 'yes',
      record: 'as selected in audio export',
      stream: 'N/A',
      implementations: [
        { path: 'software', impl: 'FFmpeg native aac encoder/decoder in GPL build', copyright: 'FFmpeg (GPL build)' },
        { path: 'Chromium', impl: 'Electron ffmpeg.dll may decode AAC', copyright: 'Electron/Chromium' }
      ],
      patentNotes: 'Via LA AAC: NO free unit tier on published consumer schedule ($0.98/unit first 500k); initial fee $15,000 or $1,000 small entity; PC-software pricing exists if Via LA approves category (FAQ read 2026-11-09).'
    },
    {
      codec: 'AV1',
      import: 'yes (decode)',
      previewPlay: 'yes where supported',
      export: 'yes (mp4-av1 via NVENC only in product UI)',
      transcode: 'limited (no CPU export offered)',
      record: 'no dedicated path',
      stream: 'N/A',
      implementations: [
        { path: 'GPU', impl: 'av1_nvenc', copyright: 'vendor + FFmpeg' },
        { path: 'software', impl: 'libaom compiled in ffmpeg but not offered as CPU export', copyright: 'BSD-style + AOMedia' }
      ],
      patentNotes: 'AOMedia royalty-free licence + patent policy; Sisvel runs a separate AV1 programme. Do NOT label risk-free.'
    },
    {
      codec: 'VP9',
      import: 'yes',
      previewPlay: 'yes',
      export: 'yes (webm-vp9, libvpx CPU)',
      transcode: 'yes',
      record: 'no',
      stream: 'N/A',
      implementations: [{ path: 'software', impl: 'libvpx-vp9', copyright: 'BSD-style (WebM)' }],
      patentNotes: 'WebM licences + additional patent grant; external claims (e.g. VDP) need review. Not labelled risk-free.'
    },
    {
      codec: 'Opus',
      import: 'yes',
      previewPlay: 'yes',
      export: 'yes (Ogg/WebM/MKV audio paths)',
      transcode: 'yes',
      record: 'as selected',
      stream: 'N/A',
      implementations: [{ path: 'software', impl: 'libopus in ffmpeg', copyright: 'BSD + Opus patent grant' }],
      patentNotes: 'Official Opus licence/patent grants — review grant conditions; not universal clearance.'
    },
    {
      codec: 'FLAC',
      import: 'yes',
      previewPlay: 'yes',
      export: 'yes (audioQuality + Music mix DAW-D17)',
      transcode: 'yes',
      record: 'as selected',
      stream: 'N/A',
      implementations: [{ path: 'software', impl: 'FFmpeg flac', copyright: 'FFmpeg (GPL build)' }],
      patentNotes: 'Generally treated as royalty-free historically; still separate copyright obligations for the implementation.'
    },
    {
      codec: 'MP3',
      import: 'yes',
      previewPlay: 'yes',
      export: 'yes (libmp3lame; Music mix)',
      transcode: 'yes',
      record: 'as selected',
      stream: 'N/A',
      implementations: [
        { path: 'software', impl: 'libmp3lame in ffmpeg', copyright: 'LAME LGPL + FFmpeg GPL build' },
        { path: 'native', impl: 'JUCE MP3 format disabled in current CMake', copyright: 'n/a (not linked)' }
      ],
      patentNotes: 'Historic Fraunhofer programme ended (pages cited in CODEC-LICENSING.md). Copyright remains.'
    },
    {
      codec: 'ProRes (user label: Edit master MOV)',
      import: 'decode via FFmpeg where compiled',
      previewPlay: 'yes where decoded',
      export: 'yes (mov-prores / prores_ks)',
      transcode: 'yes',
      record: 'no',
      stream: 'N/A',
      implementations: [{ path: 'software', impl: 'FFmpeg prores_ks', copyright: 'FFmpeg; not Apple certification' }],
      patentNotes: 'Apple authorized products/licensing pages exist; no Apple authorization claimed. User-facing name is Edit master (MOV); keep true codec identity in docs/diagnostics.'
    },
    {
      codec: 'PCM / WAV / RF64',
      import: 'yes',
      previewPlay: 'yes',
      export: 'yes (audio + native WAV writer)',
      transcode: 'yes',
      record: 'yes (journal/float paths)',
      stream: 'N/A',
      implementations: [
        { path: 'software', impl: 'FFmpeg pcm_*', copyright: 'FFmpeg' },
        { path: 'native', impl: 'audio-service / main WAV writer', copyright: 'proprietary app' }
      ],
      patentNotes: 'Typically not in video patent pools; still inventory for completeness.'
    }
  ]
}

function patentProgrammes() {
  return [
    {
      codec: 'H.264 / AVC',
      programme: 'Via LA AVC/H.264 Patent Portfolio License — PC software (end user/OEM, not OS)',
      termsSummary: 'First 1–100,000 units/year $0 (one legal entity in affiliated group); units 100,001–5,000,000 $0.20; above 5M $0.10; enterprise caps listed on page.',
      url: 'https://www.via-la.com/licensing-programs/avc-h-264/',
      dateRead: '2026-11-09',
      status: 'verified'
    },
    {
      codec: 'AAC',
      programme: 'Via LA AAC Patent License',
      termsSummary: 'Published volume table starts at $0.98/unit for first 500,000 (no $0 free tier on that schedule). Initial fee $15,000; small entity $1,000 (≤15 employees and <US$1M annual gross). PC Software pricing remains available if Via LA approves the category (exact PC rates not republished on FAQ — request sample).',
      url: 'https://www.via-la.com/licensing-programs/aac/',
      dateRead: '2026-11-09',
      status: 'verified'
    },
    {
      codec: 'HEVC',
      programme: 'Via LA HEVC/VVC (historical listing) / Access Advance VCL Advance',
      termsSummary: 'Access Advance FAQ: free downloads generally need a licence; contact for exceptions. Multiple pools/unpooled holders possible. Rates not treated as settled here.',
      url: 'https://accessadvance.com/faq/',
      dateRead: '2026-11-09',
      status: 'verified'
    },
    {
      codec: 'HEVC',
      programme: 'Access Advance VCL Advance programme page',
      termsSummary: 'Pool consolidation note (Via LA HEVC/VVC acquired into VCL Advance) — confirm current administrators with counsel.',
      url: 'https://accessadvance.com/licensing-programs/vcl-advance/',
      dateRead: '2026-11-09',
      status: 'verified'
    },
    {
      codec: 'AV1',
      programme: 'AOMedia patent licence / legal policy',
      termsSummary: 'AOMedia royalty-free licence intent; still review grant text. Sisvel runs a separate AV1 programme (external claim).',
      url: 'https://aomedia.org/about/legal/',
      dateRead: '2026-11-06 (CODEC-LICENSING) / noted again 2026-11-09',
      status: 'verified'
    },
    {
      codec: 'AV1',
      programme: 'Sisvel AV1 (separate)',
      termsSummary: 'Separate programme from AOMedia — existence noted; terms not fetched in detail this pass.',
      url: 'https://www.sisvel.com/',
      dateRead: '2026-11-09',
      status: 'unverified'
    },
    {
      codec: 'VP9',
      programme: 'WebM licence + additional patent grant',
      termsSummary: 'Implementation grants + possible external pools (e.g. VDP) — review separately.',
      url: 'https://www.webmproject.org/license/',
      dateRead: '2026-11-06',
      status: 'verified'
    },
    {
      codec: 'Opus',
      programme: 'Opus licence and patent grants',
      termsSummary: 'BSD-style + patent grant conditions on opus-codec.org.',
      url: 'https://www.opus-codec.org/license/',
      dateRead: '2026-11-06',
      status: 'verified'
    },
    {
      codec: 'MP3',
      programme: 'Fraunhofer historic MP3 programme (ended)',
      termsSummary: 'Licensing programme ended per Fraunhofer pages; copyright for LAME/FFmpeg remains.',
      url: 'https://www.iis.fraunhofer.de/en/ff/amm/lizenz/mp3.html',
      dateRead: '2026-11-06',
      status: 'verified'
    },
    {
      codec: 'FLAC',
      programme: 'n/a (no active patent pool cited)',
      termsSummary: 'Treated as royalty-free in common industry practice; not a clearance opinion.',
      url: 'https://xiph.org/flac/',
      dateRead: '2026-11-09',
      status: 'unverified'
    }
  ]
}

function toMarkdown(doc) {
  const lines = []
  lines.push('# Software Bill of Materials (legal inventory)')
  lines.push('')
  lines.push(`Generated: ${doc.generatedAt}`)
  lines.push(`App package.json version: ${doc.appVersion}`)
  lines.push('')
  lines.push('**Engineering inventory only — not legal advice, patent clearance, or compliance certification.**')
  lines.push('Keep three compliance categories separate: (1) copyright / OSS, (2) codec patents, (3) trademarks / compatibility.')
  lines.push('')
  lines.push('Companion docs: [LICENCE-ACTIONS.md](./LICENCE-ACTIONS.md), [LEGAL-REVIEW-PACKET.md](./LEGAL-REVIEW-PACKET.md), [../CODEC-LICENSING.md](../CODEC-LICENSING.md), [../THIRD-PARTY-AUDIO.md](../THIRD-PARTY-AUDIO.md), [../DEPENDENCIES.md](../DEPENDENCIES.md).')
  lines.push('Machine-readable twin: [SBOM.json](./SBOM.json). CycloneDX npm check remains `npm run sbom -- --check`.')
  lines.push('')
  lines.push('## Summary counts')
  lines.push('')
  lines.push(`| Bucket | Count |`)
  lines.push(`|---|---|`)
  for (const [k, v] of Object.entries(doc.counts)) {
    lines.push(`| ${k} | ${v} |`)
  }
  lines.push('')
  lines.push('## Flag legend')
  lines.push('')
  lines.push('| Flag | Meaning |')
  lines.push('|---|---|')
  lines.push('| copyleft | GPL / LGPL / AGPL / MPL obligations may apply |')
  lines.push('| attribution-only | MIT / BSD / Apache / OFL / ISC style notice |')
  lines.push('| unknown/unverified | Licence or provenance not confirmed |')
  lines.push('| proprietary | Closed / EULA / SDK agreement |')
  lines.push('| revenue-tiered | Fees depend on revenue (e.g. JUCE) |')
  lines.push('| trademark-guidelines | Name/logo rules beyond copyright |')
  lines.push('| codec-patent-pool | Patent programme may apply; see patent table |')
  lines.push('')
  lines.push('## Components')
  lines.push('')
  lines.push('| Name | Version | Category | Licence | Flags | Notes |')
  lines.push('|---|---|---|---|---|---|')
  for (const c of doc.components) {
    if (c.category === 'npm-production') continue // summarized below
    const flags = (c.flags || []).join(', ')
    const notes = (c.notes || '').replace(/\|/g, '\\|').slice(0, 220)
    lines.push(`| ${c.name} | ${String(c.version).replace(/\|/g, '/')} | ${c.category} | ${(c.licence || '').replace(/\|/g, '/')} | ${flags} | ${notes} |`)
  }
  lines.push('')
  lines.push(`### npm production packages (${doc.counts.npmProduction})`)
  lines.push('')
  lines.push('Full list in SBOM.json `components` where `category=npm-production`. Direct dependencies:')
  lines.push('')
  for (const d of doc.directDependencies) {
    lines.push(`- \`${d.name}@${d.version}\` — ${d.licence} [${(d.flags || []).join(', ')}]`)
  }
  lines.push('')
  lines.push('## Electron ffmpeg.dll vs app ffmpeg/ffprobe')
  lines.push('')
  lines.push('| Binary | Role | Identity |')
  lines.push('|---|---|---|')
  lines.push(`| ffmpeg.exe | export / convert / encode | ${doc.probes.ffmpeg.versionLines?.[0] ?? 'n/a'}; sha256 \`${doc.probes.ffmpeg.sha256 ?? 'n/a'}\` |`)
  lines.push(`| ffprobe.exe | probe | ${doc.probes.ffprobe.versionLines?.[0] ?? 'n/a'}; sha256 \`${doc.probes.ffprobe.sha256 ?? 'n/a'}\` |`)
  lines.push(`| Electron ffmpeg.dll | Chromium playback/decode | Electron ${doc.probes.electron.electronVersion}; sha256 \`${doc.probes.electron.ffmpegDllSha256 ?? 'n/a'}\`; bytes ${doc.probes.electron.ffmpegDllBytes ?? 'n/a'} |`)
  lines.push('')
  lines.push('Decoder string-hit heuristic on ffmpeg.dll (not a certified codec list):')
  lines.push('')
  lines.push('```')
  lines.push(JSON.stringify(doc.probes.electron.decoderStringHits ?? {}, null, 2))
  lines.push('```')
  lines.push('')
  lines.push('electron-builder can replace this DLL with Electron\'s no-proprietary-codecs build; testing that swap is tracked as 3514e (not done here).')
  lines.push('')
  lines.push('## Codec capability matrix (product paths)')
  lines.push('')
  lines.push('| Codec | Import | Preview/play | Export | Transcode | Record | Stream |')
  lines.push('|---|---|---|---|---|---|---|')
  for (const row of doc.codecCapabilities) {
    lines.push(`| ${row.codec} | ${row.import} | ${row.previewPlay} | ${row.export} | ${row.transcode} | ${row.record} | ${row.stream} |`)
  }
  lines.push('')
  lines.push('### Implementation paths (copyright vs patents kept separate)')
  lines.push('')
  for (const row of doc.codecCapabilities) {
    lines.push(`#### ${row.codec}`)
    lines.push('')
    lines.push('| Path | Implementation | Copyright licence (impl) |')
    lines.push('|---|---|---|')
    for (const impl of row.implementations) {
      lines.push(`| ${impl.path} | ${impl.impl} | ${impl.copyright} |`)
    }
    lines.push('')
    lines.push(`Patent notes: ${row.patentNotes}`)
    lines.push('')
  }
  lines.push('## Patent programmes (published terms; not clearance)')
  lines.push('')
  lines.push('| Codec | Programme | Terms (summary) | Source | Date read | Status |')
  lines.push('|---|---|---|---|---|---|')
  for (const p of doc.patentProgrammes) {
    lines.push(`| ${p.codec} | ${p.programme} | ${p.termsSummary.replace(/\|/g, '/')} | ${p.url} | ${p.dateRead} | ${p.status} |`)
  }
  lines.push('')
  lines.push('## Distribution regions')
  lines.push('')
  lines.push(doc.distributionNotes)
  lines.push('')
  lines.push('## Regeneration')
  lines.push('')
  lines.push('```')
  lines.push(doc.probes.ffmpeg.publicSafe ? 'npm run sbom:legal -- --ffmpeg-dir vendor/ffmpeg-public-safe' : 'npm run sbom:legal')
  lines.push('```')
  if (doc.probes.ffmpeg.publicSafe) {
    lines.push('')
    lines.push('This inventory probes the public-safe (LGPL) FFmpeg that release builds ship. The codec matrix above still lists the private-build implementations (libx264, libx265, libmp3lame); those encoders are not inside the public-safe binary (see the `buildconf` above and docs/CODEC-LICENSING.md "Public-safe release profile").')
  }
  lines.push('')
  return lines.join('\n')
}

function main() {
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
  const lock = JSON.parse(readFileSync(join(root, 'package-lock.json'), 'utf8'))
  const npmComps = npmProductionComponents(lock)

  let ffmpegPath = null
  let ffprobePath = null
  try {
    ffmpegPath = require('ffmpeg-static')
  } catch {
    /* optional */
  }
  try {
    ffprobePath = require('ffprobe-static').path
  } catch {
    /* optional */
  }

  const dirAt = process.argv.indexOf('--ffmpeg-dir')
  const ffmpegDir = dirAt >= 0 ? join(root, process.argv[dirAt + 1] ?? '') : null
  if (ffmpegDir) {
    const exe = (t) => join(ffmpegDir, process.platform === 'win32' ? `${t}.exe` : t)
    if (!existsSync(exe('ffmpeg')) || !existsSync(exe('ffprobe'))) throw new Error(`--ffmpeg-dir: no ffmpeg/ffprobe in ${ffmpegDir}`)
    ffmpegPath = exe('ffmpeg')
    ffprobePath = exe('ffprobe')
  }
  const ffmpeg = { ...probeFfmpeg(ffmpegPath, 'ffmpeg'), publicSafe: !!ffmpegDir }
  const ffprobe = probeFfmpeg(ffprobePath, 'ffprobe')
  const electron = electronFfmpeg()
  const sharpVer = sharpVersions()
  const juceVer = juceVersion()

  const staticComps = staticComponents({ ffmpeg, ffprobe, electron, sharpVer, juceVer })
  const components = [...staticComps, ...npmComps]

  const directDependencies = Object.entries(pkg.dependencies || {}).map(([name, range]) => {
    const hit = npmComps.find((c) => c.name === name)
    return {
      name,
      range,
      version: hit?.version ?? 'see lock',
      licence: hit?.licence ?? 'UNKNOWN',
      flags: hit?.flags ?? [FLAG.unknown]
    }
  })

  const flagCounts = {}
  for (const c of components) {
    for (const f of c.flags || []) flagCounts[f] = (flagCounts[f] || 0) + 1
  }

  const doc = {
    generatedAt,
    appVersion: pkg.version,
    disclaimer: 'Engineering inventory only — not legal advice.',
    categoriesSeparate: ['copyright-oss', 'codec-patents', 'trademarks-compatibility'],
    counts: {
      totalComponents: components.length,
      npmProduction: npmComps.length,
      nonNpm: staticComps.length,
      ...Object.fromEntries(Object.entries(flagCounts).map(([k, v]) => [`flag:${k}`, v]))
    },
    directDependencies,
    components,
    codecCapabilities: codecCapabilityMatrix(),
    patentProgrammes: patentProgrammes(),
    probes: { ffmpeg, ffprobe, electron, sharp: sharpVer, juce: juceVer },
    distributionNotes:
      'Current public distribution status: releases repo is PRIVATE; new releases are DRAFTS until planning/legal/PUBLIC-RELEASE-OK (see planning/legal/PUBLIC-DISTRIBUTION.md). Download regions for a future public release are not fixed in-repo — treat worldwide internet distribution as in-scope for patent questions unless counsel narrows. Counts (installs/units) not recorded in this inventory.'
  }

  const outDir = join(root, 'docs/legal')
  mkdirSync(outDir, { recursive: true })
  writeFileSync(join(outDir, 'SBOM.json'), JSON.stringify(doc, null, 2) + '\n', 'utf8')
  writeFileSync(join(outDir, 'SBOM.md'), toMarkdown(doc), 'utf8')
  console.log(`Wrote docs/legal/SBOM.md and docs/legal/SBOM.json (${components.length} components, ${npmComps.length} npm production)`)
}

main()
