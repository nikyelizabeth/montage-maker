// npm run fixture:demo -- --kind music|video|combined|home|all [--out DIR]
// Licence-clean populated demo projects for UI screenshots. Everything is generated here (synthesised tones, noise, drum hits,
// colour-gradient video); no third-party media. Projects are ordinary .montage.json files in a temp profile (default
// %TEMP%/mm-fixture-demo-<stamp>), never in a real user profile. Prints the profile dir and the project files as JSON.
// Open with MONTAGE_USER_DATA=<out>/profile (settings.json lists them as recent projects).
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import os from 'node:os'
import path from 'node:path'

const kindArg = process.argv.includes('--kind') ? process.argv[process.argv.indexOf('--kind') + 1] : 'all'
const outArg = process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1] : null
const KINDS = ['music', 'video', 'combined', 'home']
if (kindArg !== 'all' && !KINDS.includes(kindArg)) throw new Error(`--kind must be one of ${KINDS.join('|')}|all`)
const want = kindArg === 'all' ? KINDS : [kindArg]
const root = path.resolve(outArg ?? path.join(process.env.TEMP ?? os.tmpdir(), `mm-fixture-demo-${Date.now()}`))
if (!root.toLowerCase().startsWith(path.resolve(os.tmpdir()).toLowerCase()) && !outArg) throw new Error('refusing a non-temp default')
const profile = path.join(root, 'profile')
const media = path.join(root, 'media')
const projects = path.join(root, 'projects')
for (const d of [profile, media, projects]) mkdirSync(d, { recursive: true })

// ---- deterministic synthesis -----------------------------------------------------------------------------------------
const RATE = 48000
const BPM = 120
const BAR = (60 / BPM) * 4 // seconds
const BARS = 20
const LEN = Math.round(BAR * BARS * RATE)
function lcg(seed) { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296) * 2 - 1 }
const tracksBuf = () => new Float32Array(LEN)
function wavBytes(f32, rate = RATE, channels = 1) {
  const b = Buffer.alloc(44 + f32.length * 2)
  b.write('RIFF', 0); b.writeUInt32LE(36 + f32.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(channels, 22)
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * channels * 2, 28); b.writeUInt16LE(channels * 2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(f32.length * 2, 40)
  for (let i = 0; i < f32.length; i++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, f32[i])) * 32767), 44 + i * 2)
  return b
}
const at = (sec) => Math.round(sec * RATE)
function kick(buf, t) { const n = at(0.35); for (let i = 0; i < n && at(t) + i < LEN; i++) { const x = i / RATE; buf[at(t) + i] += Math.sin(2 * Math.PI * (45 + 110 * Math.exp(-x * 30)) * x) * Math.exp(-x * 9) * 0.9 } }
function snare(buf, t, rnd) { const n = at(0.25); for (let i = 0; i < n && at(t) + i < LEN; i++) { const x = i / RATE; buf[at(t) + i] += (rnd() * 0.5 + Math.sin(2 * Math.PI * 190 * x) * 0.4) * Math.exp(-x * 18) * 0.8 } }
function pluck(buf, t, hz, dur, gain) { // Karplus-Strong
  const period = Math.max(2, Math.round(RATE / hz)); const line = new Float32Array(period); const r = lcg(Math.round(hz * 7)); for (let i = 0; i < period; i++) line[i] = r()
  const n = at(dur); let p = 0
  for (let i = 0; i < n && at(t) + i < LEN; i++) { const a = line[p], b = line[(p + 1) % period]; const v = (a + b) * 0.4985; line[p] = v; p = (p + 1) % period; buf[at(t) + i] += a * gain * Math.min(1, (n - i) / 2000) }
}
function tone(buf, t, hz, dur, gain, vib = 0) { const n = at(dur); for (let i = 0; i < n && at(t) + i < LEN; i++) { const x = i / RATE; const env = Math.min(1, x / 0.03) * Math.min(1, (n - i) / 3000); const ph = 2 * Math.PI * hz * x + vib * Math.sin(2 * Math.PI * 5.5 * x); buf[at(t) + i] += (Math.sin(ph) + 0.35 * Math.sin(2 * ph) + 0.15 * Math.sin(3 * ph)) * env * gain } }
const NOTE = (m) => 440 * Math.pow(2, (m - 69) / 12)
// 20 bars: Intro 1-2, Verse 1 3-8, Chorus 9-12, Verse 2 13-18, Outro 19-20. Progression Am F C G (one chord per bar).
const SECTIONS = [['Intro', 0, 2], ['Verse 1', 2, 8], ['Chorus', 8, 12], ['Verse 2', 12, 18], ['Outro', 18, 20]]
const CHORDS = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]]
const ROOTS = [33, 29, 36, 31] // bass roots (A1 F1 C2 G1)
const inSection = (bar, name) => SECTIONS.some(([n, a, b]) => n === name && bar >= a && bar < b)
const barsOf = (name) => Array.from({ length: BARS }, (_, b) => b).filter((b) => inSection(b, name))
function render(name) {
  const buf = tracksBuf(); const rnd = lcg(name.length * 977)
  for (let bar = 0; bar < BARS; bar++) {
    const t0 = bar * BAR; const ch = bar % 4; const intro = inSection(bar, 'Intro'), outro = inSection(bar, 'Outro'), chorus = inSection(bar, 'Chorus')
    if (name === 'kick' && !intro) for (const beat of chorus ? [0, 1, 2, 3] : [0, 2]) kick(buf, t0 + (beat * BAR) / 4)
    if (name === 'snare' && !intro) for (const beat of [1, 3]) snare(buf, t0 + (beat * BAR) / 4, rnd)
    if (name === 'bass' && !intro) for (let e = 0; e < 8; e++) tone(buf, t0 + (e * BAR) / 8, NOTE(ROOTS[ch]), BAR / 8 - 0.02, 0.5)
    if (name === 'guitar') for (let e = 0; e < 8; e++) pluck(buf, t0 + (e * BAR) / 8, NOTE(CHORDS[ch][e % 3]), 0.6, 0.35)
    if (name === 'vox' && !intro && !outro) for (let e = 0; e < 4; e++) tone(buf, t0 + (e * BAR) / 4, NOTE(CHORDS[ch][(e + 1) % 3] + 12), BAR / 4 - 0.05, 0.3, 1.2)
  }
  for (let i = 0; i < LEN; i++) buf[i] = Math.tanh(buf[i] * 0.9)
  return buf
}
function writeWav(name, f32) { const p = path.join(media, name); writeFileSync(p, wavBytes(f32)); return p }

// ---- music section ---------------------------------------------------------------------------------------------------
const tsRequire = createRequire(import.meta.url)
void tsRequire
const model = await import('../src/shared/music/model.ts')
const { starterMusicSection } = await import('../src/shared/music/starter.ts')
const TICKS_BAR = 1920 * 2 // 480 ppq * 4 beats

function musicSection() {
  const wavs = { Kick: writeWav('kick.wav', render('kick')), Snare: writeWav('snare.wav', render('snare')), Bass: writeWav('bass.wav', render('bass')), Guitar: writeWav('guitar.wav', render('guitar')), Vox: writeWav('vox.wav', render('vox')) }
  // two extra (alternate) takes of the Guitar and Vox: same performance with a different seed/voicing, shorter ranges for comping
  const altGuitar = writeWav('guitar-take2.wav', render('guitar').map((v, i) => v * (i % 97 < 90 ? 0.9 : 0.85)))
  const altVox = writeWav('vox-take2.wav', render('vox').map((v) => v * 0.95))
  const start = starterMusicSection({ bpm: BPM })
  const src = (id, ref, name) => ({ id, ref, name, duration: LEN / RATE, channels: 1, sampleRate: RATE })
  const sources = [src('src-kick', wavs.Kick, 'kick.wav'), src('src-snare', wavs.Snare, 'snare.wav'), src('src-bass', wavs.Bass, 'bass.wav'), src('src-guitar', wavs.Guitar, 'guitar.wav'), src('src-vox', wavs.Vox, 'vox.wav'), src('src-guitar2', altGuitar, 'guitar-take2.wav'), src('src-vox2', altVox, 'vox-take2.wav')]
  const clip = (id, s) => ({ id, media: { kind: 'music', id: s }, sourceStart: 0, length: LEN, start: 0, anchor: 'absolute', gainDb: 0, fadeIn: 0, fadeOut: 0 })
  const base = (id, name, extra = {}) => ({ id, type: 'audio', name, gainDb: 0, pan: 0, mute: false, solo: false, ...extra })
  const tracks = [
    base('t-drum-bus', 'Drum Bus', { type: 'bus', color: '#d9534f' }),
    base('t-kick', 'Kick', { clips: [clip('c-kick', 'src-kick')], parent: 't-drum-bus', color: '#d9534f', pan: 0 }),
    base('t-snare', 'Snare', { clips: [clip('c-snare', 'src-snare')], parent: 't-drum-bus', color: '#e08a3c', pan: 0.1 }),
    base('t-bass', 'Bass', { clips: [clip('c-bass', 'src-bass')], color: '#4c8bd9', gainDb: -2 }),
    base('t-guitar', 'Guitar', { clips: [clip('c-guitar', 'src-guitar')], color: '#59b36b', pan: -0.3 }),
    base('t-vox', 'Vox', { clips: [clip('c-vox', 'src-vox')], color: '#b070d6', gainDb: -1 }),
    { id: 't-prophet', type: 'midi', name: 'Prophet', gainDb: -6, pan: 0.25, mute: false, solo: false, color: '#d9c04c', instrument: { preset: 'builtin.pad' } }
  ]
  const take = (id, sourceId) => ({ id, sourceId, sourceStart: 0, start: 0, length: LEN })
  const takes = [take('tk-guitar-1', 'src-guitar'), take('tk-guitar-2', 'src-guitar2'), take('tk-vox-1', 'src-vox'), take('tk-vox-2', 'src-vox2')]
  const takeLanes = [{ id: 'tl-guitar', trackId: 't-guitar', takeIds: ['tk-guitar-1', 'tk-guitar-2'] }, { id: 'tl-vox', trackId: 't-vox', takeIds: ['tk-vox-1', 'tk-vox-2'] }]
  const chordNotes = []
  for (let bar = 0; bar < BARS; bar++) CHORDS[bar % 4].forEach((pitch, k) => chordNotes.push({ id: `n${bar}-${k}`, tick: bar * TICKS_BAR / 2, duration: TICKS_BAR / 2 - 60, channel: 0, pitch: pitch + 12, velocity: 80 }))
  const section = {
    ...start, tracks, sources, takes, takeLanes,
    markers: SECTIONS.map(([name, a], i) => ({ id: `m-${i + 1}`, sample: Math.round(a * BAR * RATE), name })),
    midi: { formatVersion: 1, clips: [{ id: 'mc-prophet', trackId: 't-prophet', startTick: 0, lengthTicks: BARS * TICKS_BAR / 2, events: [], notes: chordNotes }] },
    lengthBars: BARS
  }
  const r = model.readMusic(section)
  if (r.status !== 'ok') throw new Error(`music fixture failed validation: ${JSON.stringify(r)}`)
  return section
}

// ---- video side -------------------------------------------------------------------------------------------------------
const ffmpeg = (() => { try { return tsRequire('ffmpeg-static') } catch { return null } })()
const CLIP_COLOURS = [['0x2b6cb0', '0x9f7aea'], ['0xc05621', '0xf6e05e'], ['0x2f855a', '0x81e6d9'], ['0x97266d', '0xfbb6ce'], ['0x2c5282', '0x90cdf4'], ['0x744210', '0xfaf089'], ['0x285e61', '0xb2f5ea'], ['0x702459', '0xd53f8c']]
function makeClips() {
  if (!ffmpeg || !existsSync(ffmpeg)) throw new Error('ffmpeg-static is not installed: cannot generate demo video clips')
  return CLIP_COLOURS.map(([a, b], i) => {
    const file = path.join(media, `clip${i + 1}.mp4`)
    // gradient from colour a to b over the picture, scrolling hue; a sine tone per clip so the audio badge is real
    const r = spawnSync(ffmpeg, ['-y', '-v', 'error', '-f', 'lavfi', '-i', `gradients=s=640x360:c0=${a}:c1=${b}:d=3:r=30:speed=0.05:seed=${i + 1}`, '-f', 'lavfi', '-i', `sine=frequency=${220 + i * 55}:duration=3`, '-t', '3', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-preset', 'veryfast', '-c:a', 'aac', '-shortest', file], { encoding: 'utf8', windowsHide: true })
    if (r.status !== 0) throw new Error(`ffmpeg failed for clip ${i + 1}: ${r.stderr}`)
    return { file, id: `demo-m${i + 1}` }
  })
}
async function videoProject(withMusic) {
  const { emptyProject } = await import('../src/renderer/src/store/project.ts')
  const { generateArrangement } = await import('../src/shared/montage/generate.ts')
  const { DEFAULT_RENDER_SETTINGS } = await import('../src/shared/types.ts')
  const clips = makeClips()
  const base = emptyProject(DEFAULT_RENDER_SETTINGS)
  const mediaItems = clips.map((c, i) => ({ id: c.id, path: c.file, name: path.basename(c.file), kind: 'video', naturalDuration: 3, width: 640, height: 360, durationOverride: null, filter: 'inherit', panels: [], orientation: 1, hasAudio: true }))
  const voice = writeWav('voiceover.wav', (() => { const b = new Float32Array(RATE * 12); tone(b, 0, 140, 11, 0.3, 2); return b })())
  const musicBed = writeWav('music-bed.wav', render('guitar').subarray(0, RATE * 20))
  const sfx = writeWav('effects.wav', (() => { const b = new Float32Array(RATE * 6); kick(b, 0.5); snare(b, 2, lcg(5)); kick(b, 4); return b })())
  const audio = [
    { id: 'demo-a1', path: voice, name: 'voiceover.wav', title: 'Voiceover', duration: 12, gain: 0, role: 'narration' },
    { id: 'demo-a2', path: musicBed, name: 'music-bed.wav', title: 'Music', duration: 20, gain: -8 },
    { id: 'demo-a3', path: sfx, name: 'effects.wav', title: 'Effects', duration: 6, gain: -4 }
  ]
  const recipe = { media: mediaItems, audio, render: base.render, panels: base.panels, seed: 1234567 }
  const project = { version: 4, ...recipe, arrangement: generateArrangement(recipe) }
  // Real TextScripts (title + lower-third captions), the same shape the app's Text tool writes; no fake overlay.
  const { TITLE_STYLE, SUBTITLE_STYLE, TEXT_PLACEMENTS } = await import('../src/shared/montage/text.ts')
  const box = (id) => TEXT_PLACEMENTS.find((p) => p.id === id).box
  const text = (id, name, kind, place, style, start, span, words) => ({ id, name, kind, target: 'frame', start, span, ...box(place), blocks: words.map((w, i) => ({ id: `b${i + 1}`, text: w })), perBlock: span / words.length, gap: 0, fadeIn: 0.3, fadeOut: 0.3, style })
  project.arrangement.texts = [
    text('T1', 'Title', 'title', 'centre', TITLE_STYLE, 0, 3, ['Summer Road Trip']),
    text('T2', 'Captions', 'script', 'subtitle', SUBTITLE_STYLE, 3, 9, ['Day one.', 'Just the road and no plan.', 'Then the coast opened up.'])
  ]
  if (withMusic) project.music = musicSection()
  return project
}

// ---- write -------------------------------------------------------------------------------------------------------------
const written = []
function save(name, project) { const file = path.join(projects, `${name}.montage.json`); writeFileSync(file, JSON.stringify(project)); written.push(file); return file }
const musicOnly = async () => ({ ...(await import('../src/renderer/src/store/project.ts')).emptyProject((await import('../src/shared/types.ts')).DEFAULT_RENDER_SETTINGS), music: musicSection() })

if (want.includes('music')) save('Demo Song', await musicOnly())
if (want.includes('video')) save('Demo Video', await videoProject(false))
if (want.includes('combined')) save('Demo Combined', await videoProject(true))
if (want.includes('home')) {
  // Eight recent projects, each a real saved project (small, distinct recipes); the recents list is the app's own settings field.
  const { emptyProject } = await import('../src/renderer/src/store/project.ts')
  const { DEFAULT_RENDER_SETTINGS } = await import('../src/shared/types.ts')
  const names = ['Summer Trip', 'Album Demo', 'Product Teaser', 'Wedding Highlights', 'Podcast Intro', 'Birthday Montage', 'Garden Timelapse', 'Live Set Rough Mix']
  const recent = names.map((n, i) => save(`Home ${i + 1} ${n}`, i % 2 ? { ...emptyProject(DEFAULT_RENDER_SETTINGS), music: starterMusicSection({ bpm: 90 + i * 5 }) } : emptyProject(DEFAULT_RENDER_SETTINGS)))
  // Mixed studios (Music, Combined, Video) and last-opened times so Home shows "<Kind> · <time ago>" and all three badge colours.
  const kinds = ['music', 'combined', 'video']
  const hour = 3600000
  const ages = [2 * hour, 26 * hour, 3 * 24 * hour, 5 * 24 * hour, 9 * 24 * hour, 12 * 24 * hour, 20 * 24 * hour, 30 * 24 * hour]
  const recentMeta = Object.fromEntries(recent.map((f, i) => [f, { kind: kinds[i % 3], at: Date.now() - ages[i % ages.length] }]))
  writeFileSync(path.join(profile, 'settings.json'), JSON.stringify({ ui: { recent, recentMeta } }))
  // Real saved covers (same store as src/main/covers.ts: <profile>/thumbs/custom-project-<sha1(lowercased project path)>.jpg,
  // plain because the fixture profile has no app encryption). One frame grabbed from generated fixture video per project.
  if (!ffmpeg || !existsSync(ffmpeg)) throw new Error('ffmpeg-static is not installed: cannot generate demo covers')
  const thumbs = path.join(profile, 'thumbs')
  mkdirSync(thumbs, { recursive: true })
  const { createHash } = await import('node:crypto')
  recent.forEach((file, i) => {
    const [a, b] = CLIP_COLOURS[i % CLIP_COLOURS.length]
    const out = path.join(thumbs, `custom-project-${createHash('sha1').update(path.resolve(file).toLowerCase()).digest('hex')}.jpg`)
    const r = spawnSync(ffmpeg, ['-y', '-v', 'error', '-f', 'lavfi', '-i', `gradients=s=640x360:c0=${a}:c1=${b}:d=1:r=30:speed=0.05:seed=${i + 11}`, '-frames:v', '1', '-q:v', '3', out], { encoding: 'utf8', windowsHide: true })
    if (r.status !== 0) throw new Error(`ffmpeg failed for cover ${i + 1}: ${r.stderr}`)
  })
}
if (!existsSync(path.join(profile, 'settings.json')) && written.length) writeFileSync(path.join(profile, 'settings.json'), JSON.stringify({ ui: { recent: written.slice(0, 10) } }))
console.log(JSON.stringify({ root, profile, projects: written }, null, 2))
