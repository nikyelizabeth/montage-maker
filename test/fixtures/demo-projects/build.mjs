// QA-populated-demo-projects-for-ui-review: deterministic licence-clean demo projects for UI review.
// Reuses `npm run fixture:demo` (scripts/fixture-demo.mjs), then enriches Video (~20 media) and Music (8–14 tracks
// with aux send + automation + extra MIDI). Writes under --out (default: this folder). Never touches real user data.
//
//   node --import ./test/ts-hooks.mjs test/fixtures/demo-projects/build.mjs [--out DIR]
import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(here, '../../..')
const outArg = process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1] : null
const root = path.resolve(outArg ?? here)
const require = createRequire(import.meta.url)
const ffmpeg = (() => { try { return require('ffmpeg-static') } catch { return null } })()

function run(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', windowsHide: true, cwd: repo, maxBuffer: 1 << 26, ...opts })
  if (r.status !== 0) throw new Error(`${cmd} ${args.join(' ')} failed: ${(r.stderr || r.stdout || '').slice(-800)}`)
  return r
}

// 1. Base fixture from the existing generator (do not duplicate synthesis).
run(process.execPath, ['--import', './test/ts-hooks.mjs', 'scripts/fixture-demo.mjs', '--kind', 'all', '--out', root], { shell: false })

const mediaDir = path.join(root, 'media')
const projectsDir = path.join(root, 'projects')
mkdirSync(mediaDir, { recursive: true })

if (!ffmpeg || !existsSync(ffmpeg)) throw new Error('ffmpeg-static is required to enrich demo video clips')

const EXTRA_COLOURS = [
  ['0x1a365d', '0x63b3ed'], ['0x22543d', '0x9ae6b4'], ['0x742a2a', '0xfeb2b2'],
  ['0x44337a', '0xd6bcfa'], ['0x744210', '0xfaf089'], ['0x234e52', '0xb2f5ea'],
  ['0x322659', '0xe9d8fd'], ['0x1a202c', '0xa0aec0'], ['0x276749', '0xc6f6d5'],
  ['0x9b2c2c', '0xfed7d7'], ['0x2a4365', '0xbee3f8'], ['0x553c9a', '0xe9d8fd']
]

function makeExtraClip(i, a, b) {
  const file = path.join(mediaDir, `extra-clip${i + 1}.mp4`)
  run(ffmpeg, ['-y', '-v', 'error', '-f', 'lavfi', '-i', `gradients=s=640x360:c0=${a}:c1=${b}:d=2:r=30:speed=0.04:seed=${100 + i}`,
    '-f', 'lavfi', '-i', `sine=frequency=${180 + i * 40}:duration=2`, '-t', '2', '-c:v', 'libx264', '-pix_fmt', 'yuv420p',
    '-preset', 'veryfast', '-c:a', 'aac', '-shortest', file])
  return { id: `demo-extra-v${i + 1}`, path: file, name: path.basename(file), kind: 'video', naturalDuration: 2, width: 640, height: 360, durationOverride: null, filter: 'inherit', panels: [], orientation: 1, hasAudio: true }
}

function makeExtraImage(i, a, b) {
  const file = path.join(mediaDir, `extra-still${i + 1}.png`)
  run(ffmpeg, ['-y', '-v', 'error', '-f', 'lavfi', '-i', `gradients=s=640x360:c0=${a}:c1=${b}:d=1:r=1:speed=0.00001:seed=${200 + i}`,
    '-frames:v', '1', file])
  return { id: `demo-extra-i${i + 1}`, path: file, name: path.basename(file), kind: 'image', naturalDuration: null, width: 640, height: 360, durationOverride: null, filter: 'inherit', panels: [], orientation: 1, hasAudio: false }
}

const extraMedia = [
  ...EXTRA_COLOURS.slice(0, 8).map((c, i) => makeExtraClip(i, c[0], c[1])),
  ...EXTRA_COLOURS.slice(8, 12).map((c, i) => makeExtraImage(i, c[0], c[1]))
]

function writeHihat() {
  // Short deterministic click pattern WAV (mono 48 kHz, 8 s) — licence-clean synthetic.
  const rate = 48000
  const secs = 8
  const n = rate * secs
  const samples = new Float32Array(n)
  let s = 0xC0FFEE >>> 0
  const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296) * 2 - 1
  for (let i = 0; i < n; i++) {
    const t = i / rate
    const phase = t * 4 - Math.floor(t * 4)
    if (phase < 0.04) samples[i] = rnd() * Math.exp(-phase * 80) * 0.35
  }
  const buf = Buffer.alloc(44 + n * 2)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22); buf.writeUInt32LE(rate, 24); buf.writeUInt32LE(rate * 2, 28)
  buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * 2, 40)
  for (let i = 0; i < n; i++) buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, samples[i])) * 32767), 44 + i * 2)
  const file = path.join(mediaDir, 'hihat.wav')
  writeFileSync(file, buf)
  return file
}

const { generateArrangement } = await import('../../../src/shared/montage/generate.ts')
const { readMusic } = await import('../../../src/shared/music/model.ts')
const { TITLE_STYLE, SUBTITLE_STYLE, TEXT_PLACEMENTS } = await import('../../../src/shared/montage/text.ts')

function enrichVideo(project, withMusicMusic) {
  const media = [...project.media, ...extraMedia]
  const recipe = { media, audio: project.audio, render: project.render, panels: project.panels, seed: project.seed ?? 1234567 }
  const next = { version: 4, ...recipe, arrangement: generateArrangement(recipe) }
  // Keep the title/caption scripts; add a third lower-third so text is visible in steps 3–4.
  const box = (id) => TEXT_PLACEMENTS.find((p) => p.id === id).box
  const text = (id, name, kind, place, style, start, span, words) => ({
    id, name, kind, target: 'frame', start, span, ...box(place),
    blocks: words.map((w, i) => ({ id: `b${i + 1}`, text: w })),
    perBlock: span / words.length, gap: 0, fadeIn: 0.3, fadeOut: 0.3, style
  })
  next.arrangement.texts = [
    text('T1', 'Title', 'title', 'centre', TITLE_STYLE, 0, 3, ['Summer Road Trip']),
    text('T2', 'Captions', 'script', 'subtitle', SUBTITLE_STYLE, 3, 9, ['Day one.', 'Just the road and no plan.', 'Then the coast opened up.']),
    text('T3', 'End card', 'script', 'subtitle', SUBTITLE_STYLE, 18, 3, ['Thanks for watching.'])
  ]
  if (withMusicMusic) next.music = withMusicMusic
  return next
}

function enrichMusic(section) {
  const hihat = writeHihat()
  const duration = 8
  const src = { id: 'src-hihat', ref: hihat, name: 'hihat.wav', duration, channels: 1, sampleRate: 48000 }
  const clip = {
    id: 'c-hihat', media: { kind: 'music', id: 'src-hihat' }, sourceStart: 0, length: duration * 48000,
    start: 0, anchor: 'absolute', gainDb: -4, fadeIn: 0, fadeOut: 0
  }
  const hihatTrack = {
    id: 't-hihat', type: 'audio', name: 'HiHat', gainDb: -3, pan: 0.35, mute: false, solo: false,
    clips: [clip], parent: 't-drum-bus', color: '#f6ad55',
    sends: [{ id: 's-hh-verb', to: 't-verb', level: 0.2, post: true }]
  }
  const verb = { id: 't-verb', type: 'aux', name: 'Verb', gainDb: -6, pan: 0, mute: false, solo: false, color: '#718096' }
  const keys = {
    id: 't-keys', type: 'midi', name: 'Keys', gainDb: -8, pan: -0.15, mute: false, solo: false, color: '#63b3ed',
    instrument: { preset: 'builtin.keys' }
  }
  // Chord stabs on Keys (reuse Am F C G over first 8 bars of the demo's 20-bar song).
  const TICKS_BAR = 1920 // 480 ppq * 4
  const CHORDS = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]]
  const notes = []
  for (let bar = 0; bar < 8; bar++) {
    for (const [k, pitch] of CHORDS[bar % 4].entries()) {
      notes.push({ id: `keys-${bar}-${k}`, tick: bar * TICKS_BAR, duration: TICKS_BAR - 80, channel: 0, pitch, velocity: 78 })
    }
  }
  const midiClip = { id: 'mc-keys', trackId: 't-keys', startTick: 0, lengthTicks: 8 * TICKS_BAR, events: [], notes }
  const tracks = [...section.tracks]
  // Insert hihat under drum bus, then verb + keys at end.
  const drumIdx = tracks.findIndex((t) => t.id === 't-drum-bus')
  tracks.splice(drumIdx >= 0 ? drumIdx + 1 : tracks.length, 0, hihatTrack)
  tracks.push(verb, keys)
  // Sends from Guitar and Vox to Verb (audio tracks only).
  for (const id of ['t-guitar', 't-vox']) {
    const t = tracks.find((x) => x.id === id)
    if (t) t.sends = [...(t.sends ?? []), { id: `s-${id}-verb`, to: 't-verb', level: id === 't-vox' ? 0.35 : 0.25, post: true }]
  }
  const midi = {
    formatVersion: 1,
    clips: [...(section.midi?.clips ?? []), midiClip]
  }
  const automation = [
    {
      id: 'auto-vox-vol',
      prop: 'volume',
      target: 't-vox',
      anchor: 'absolute',
      points: [
        { pos: 0, v: 0, e: { k: 'linear' } },
        { pos: 48000 * 4, v: -2, e: { k: 'linear' } },
        { pos: 48000 * 12, v: 1, e: { k: 'linear' } },
        { pos: 48000 * 20, v: -6, e: { k: 'linear' } }
      ]
    }
  ]
  const next = {
    ...section,
    sources: [...(section.sources ?? []), src],
    tracks,
    midi,
    automation,
    master: { ...(section.master ?? { gainDb: 0 }), gainDb: section.master?.gainDb ?? 0 }
  }
  const r = readMusic(next)
  if (r.status !== 'ok') throw new Error(`enriched music failed validation: ${JSON.stringify(r)}`)
  return next
}

function load(name) {
  return JSON.parse(readFileSync(path.join(projectsDir, name), 'utf8'))
}
function save(name, project) {
  writeFileSync(path.join(projectsDir, name), JSON.stringify(project))
}

const song = load('Demo Song.montage.json')
song.music = enrichMusic(song.music)
save('Demo Song.montage.json', song)

const video = enrichVideo(load('Demo Video.montage.json'), null)
save('Demo Video.montage.json', video)

const combined = enrichVideo(load('Demo Combined.montage.json'), enrichMusic(load('Demo Combined.montage.json').music))
save('Demo Combined.montage.json', combined)

const mediaCount = video.media.length
const audioCount = video.audio.length
const textCount = video.arrangement.texts.length
const trackCount = song.music.tracks.length
const manifest = {
  root,
  profile: path.join(root, 'profile'),
  projects: {
    video: path.join(projectsDir, 'Demo Video.montage.json'),
    song: path.join(projectsDir, 'Demo Song.montage.json'),
    combined: path.join(projectsDir, 'Demo Combined.montage.json')
  },
  counts: {
    videoMedia: mediaCount,
    videoAudio: audioCount,
    videoTexts: textCount,
    videoMixedItems: mediaCount + audioCount + textCount,
    musicTracks: trackCount,
    musicMarkers: song.music.markers?.length ?? 0,
    musicTakes: song.music.takes?.length ?? 0,
    musicAutomation: song.music.automation?.length ?? 0
  },
  generatedAt: new Date().toISOString()
}
writeFileSync(path.join(root, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n')
if (manifest.counts.videoMixedItems < 20) throw new Error(`expected ≥20 mixed video items, got ${manifest.counts.videoMixedItems}`)
if (manifest.counts.musicTracks < 8 || manifest.counts.musicTracks > 14) throw new Error(`expected 8–14 music tracks, got ${manifest.counts.musicTracks}`)
console.log(JSON.stringify(manifest, null, 2))
