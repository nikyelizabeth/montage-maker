// check: oneoff owner=r12b-stems-midi retire-after=1.6.13
// R12b-stems-midi: Music "Mix as audio file" Advanced "Also save as" (extra formats of the same render).
// Shots: every theme at 1366x768 with the Audio group in view (WAV 24 + FLAC 16 + MP3 ticked). Then two real renders through the
// dialog: the mix in 3 formats (save dialog answered by MM_TEST_SAVE_WAV) and the stems in 2 formats (MM_TEST_STEMS_DIR), read back by ffprobe.
// Run via: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/r12b-stems-midi.mjs   (after `npm run build`)
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'
await import('../../../test/ts-hooks.mjs')
const { starterMusicSection } = await import('../../../src/shared/music/starter.ts')
const { FFPROBE } = await import('../../../src/main/ffmpeg.ts')
import { writeFileSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, existsSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import os from 'node:os'
import path from 'node:path'

const scratch = mkdtempSync(path.join(os.tmpdir(), 'mm-r12b-variants-'))
const mixFile = path.join(scratch, 'Song.wav')
const stemsDir = path.join(scratch, 'stems')
mkdirSync(stemsDir)
const file = path.join(scratch, 'variants.montage.json')
const out = { shots: [] }
const OK = new Set(['done', 'completed', 'succeeded'])
const THEMES = [
  { id: 'mirage', skin: 'mirage' }, { id: 'studio', skin: 'studio' }, { id: 'hardware', skin: 'hardware' },
  { id: 'light', skin: 'light' }, { id: 'gray', skin: 'gray' }, { id: 'pink', skin: 'pink' },
  { id: 'hc', skin: 'mirage', contrast: true }
]
const SIZE = '1366x768'
const look = (t) => `const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.skin === 'light' ? 'light' : 'dark')}; ${t.contrast ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 500)); return true`
const pickSelect = (id, v) => `const s = document.querySelector('[data-testid="${id}"]'); Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, ${JSON.stringify(v)}); s.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((r) => setTimeout(r, 300)); return s.value`
const tick = (k) => `const c = document.querySelector('[data-testid="render-also-${k}"]'); c.click(); await new Promise((r) => setTimeout(r, 200)); return c.checked`

function writeProject(made) {
  const start = starterMusicSection({})
  const note = (id, pitch, i) => ({ id: `${id}${i}`, tick: i * 480, duration: 440, channel: 0, pitch, velocity: 96 })
  const project = JSON.parse(readFileSync(made, 'utf8'))
  project.music = { ...start,
    tracks: [...start.tracks, { id: 'inst1', type: 'midi', name: 'Lead', gainDb: 0, pan: 0, mute: false, solo: false }, { id: 'inst2', type: 'midi', name: 'Bass', gainDb: 0, pan: 0, mute: false, solo: false }],
    midi: { formatVersion: 1, clips: [
      { id: 'clip1', trackId: 'inst1', startTick: 0, lengthTicks: 3840, events: [], notes: [60, 64, 67, 72].map((p, i) => note('a', p, i)) },
      { id: 'clip2', trackId: 'inst2', startTick: 0, lengthTicks: 3840, events: [], notes: [36, 43, 36, 43].map((p, i) => note('b', p, i)) }
    ] } }
  writeFileSync(file, JSON.stringify(project))
}

async function openDialog(app) {
  await app.ev(`const b = [...document.querySelectorAll('button, [role="menuitem"]')].find((e) => (e.textContent || '').trim() === 'File'); b.click(); await new Promise((r) => setTimeout(r, 400)); return true`)
  await app.ev(`const b = [...document.querySelectorAll('[role="menuitem"], button')].find((e) => e.getAttribute('role') === 'menuitem' && (e.textContent || '').trim().startsWith('Export') && (e.textContent || '').includes('▸')); b.click(); b.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })); await new Promise((r) => setTimeout(r, 400)); return true`)
  await app.ev(`const b = [...document.querySelectorAll('[role="menuitem"], button')].find((e) => (e.textContent || '').trim().startsWith('Mix as')); if (!b) throw new Error('no Mix as menu item'); b.click(); await new Promise((r) => setTimeout(r, 600)); return true`)
  await app.ev(`document.querySelector('[data-testid="export-view-advanced"]')?.click(); await new Promise((r) => setTimeout(r, 300)); return true`)
}

async function waitJobs(app, n) {
  for (let i = 0; i < 120; i++) {
    await wait(500)
    const s = await app.ev(`const j = await window.api.jobs.list(); return j.filter((x) => x.type === 'audio-render').map((x) => x.status + (x.error ? ': ' + x.error : ''))`)
    if (s.length >= n && s.every((x) => OK.has(x) || x.startsWith('failed') || x === 'cancelled')) return s
  }
  return null
}

const app = await startFresh({ port: 9434, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_SAVEAS_PATH: file, MM_TEST_SAVE_WAV: mixFile, MM_TEST_STEMS_DIR: stemsDir, MM_TEST_WINDOW_SIZE: SIZE, MM_TEST_WINDOW_MODE: 'desktop' } })
try {
  await wait(1500)
  const made = await app.makeProject({ name: 'variants', panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  writeProject(made)
  await app.open(file, { music: true })
  for (let i = 0; i < 6; i++) {
    await app.ev(`let b = document.querySelector('[data-studio="music"]'); if (!b) { document.querySelector('.studio-pill')?.click(); await new Promise((r) => setTimeout(r, 400)); b = [...document.querySelectorAll('[role^="menuitem"]')].find((i) => /^Music( Studio)?$/.test(i.textContent.trim())); } for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) b?.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })); await new Promise((r) => setTimeout(r, 300)); return !!b`)
    await wait(1500)
    if (await app.ev(`return !!document.querySelector('[data-testid="arrangement"]')`)) break
  }
  await openDialog(app)
  out.main = await app.ev(pickSelect('render-bits', 'wav24'))
  out.options = await app.ev(`return [...document.querySelectorAll('[data-testid^="render-also-"]')].map((c) => c.dataset.testid.replace('render-also-', ''))`)
  out.ticked = [await app.ev(tick('flac16')), await app.ev(tick('mp324')), await app.ev(tick('wav16'))]
  // Three extras chosen: the rest are disabled until one is unticked.
  out.capDisabled = await app.ev(`return [...document.querySelectorAll('[data-testid^="render-also-"]')].filter((c) => !c.checked).every((c) => c.disabled)`)
  await app.ev(tick('wav16'))
  out.afterUntick = await app.ev(`return [...document.querySelectorAll('[data-testid^="render-also-"]')].filter((c) => !c.checked).some((c) => c.disabled)`)
  out.kbpsShown = await app.ev(`return !!document.querySelector('[data-testid="render-kbps"]')`)
  out.ditherShown = await app.ev(`return !!document.querySelector('[data-testid="render-dither"]')`)
  out.summary = await app.ev(`return document.querySelector('[data-testid="render-foot-summary"]')?.textContent ?? null`)
  out.legend = await app.ev(`return document.querySelector('[data-testid="render-also"] legend')?.textContent ?? null`)
  out.fits = await app.ev(`const f = document.querySelector('[data-testid="render-also"]').getBoundingClientRect(); const d = document.querySelector('[data-testid="render-mix-dialog"]').getBoundingClientRect(); return { right: Math.round(f.right), dialogRight: Math.round(d.right), ok: f.right <= d.right + 1 && f.width > 0 }`)
  await app.ev(`document.querySelector('[data-testid="render-also"]')?.scrollIntoView({ block: 'center' }); await new Promise((r) => setTimeout(r, 300)); return true`)
  for (const t of THEMES) {
    await app.ev(look(t))
    const f = path.join(shotsDir, `r12b-stems-midi-also-${t.id}-${SIZE}.png`)
    await app.shot(f)
    out.shots.push(f)
  }
  await app.ev(look(THEMES[0]))
  await app.ev(`document.querySelector('[data-testid="render-start"]').click(); await new Promise((r) => setTimeout(r, 800)); return true`)
  out.mixError = await app.ev(`return document.querySelector('[data-testid="render-error"]')?.textContent ?? null`).catch(() => null)
  out.mixJobs = await waitJobs(app, 3)
  // Stems: one file per track, in WAV 24 + FLAC 24.
  await openDialog(app)
  await app.ev(pickSelect('render-stems', 'tracks'))
  await app.ev(pickSelect('render-bits', 'wav24'))
  await app.ev(tick('flac24'))
  out.stemCount = await app.ev(`return document.querySelector('[data-testid="render-stem-count"]')?.textContent ?? null`)
  const sf = path.join(shotsDir, `r12b-stems-midi-stems-mirage-${SIZE}.png`)
  await app.ev(`document.querySelector('[data-testid="render-also"]')?.scrollIntoView({ block: 'center' }); await new Promise((r) => setTimeout(r, 300)); return true`)
  await app.shot(sf)
  out.shots.push(sf)
  await app.ev(`document.querySelector('[data-testid="render-start"]').click(); await new Promise((r) => setTimeout(r, 800)); return true`)
  out.stemsError = await app.ev(`return document.querySelector('[data-testid="render-error"]')?.textContent ?? null`).catch(() => null)
  out.allJobs = await waitJobs(app, 3 + 4)
} catch (e) {
  out.error = String(e)
}
await app.stop()

const probe = (f) => {
  const r = spawnSync(FFPROBE, ['-v', 'error', '-show_entries', 'stream=codec_name,sample_rate:format=duration', '-of', 'json', f], { encoding: 'utf8' })
  try { const j = JSON.parse(r.stdout); return { codec: j.streams?.[0]?.codec_name, rate: Number(j.streams?.[0]?.sample_rate), duration: Number(j.format?.duration) } } catch { return null }
}
out.mixFiles = readdirSync(scratch).filter((n) => n.startsWith('Song')).sort()
out.mixProbe = Object.fromEntries(out.mixFiles.map((n) => [n, probe(path.join(scratch, n))]))
out.stemFiles = readdirSync(stemsDir).sort()
out.stemProbe = Object.fromEntries(out.stemFiles.map((n) => [n, probe(path.join(stemsDir, n))]))
const durs = Object.values(out.mixProbe).map((p) => p?.duration ?? 0)
out.pass = {
  options: (out.options ?? []).join(',') === 'wav16,wav32,aiff16,aiff24,flac16,flac24,mp324',
  ticked: (out.ticked ?? []).every(Boolean),
  cap: out.capDisabled === true && out.afterUntick === false,
  sharedControls: out.kbpsShown === true && out.ditherShown === true,
  summary: out.summary === 'WAV 24-bit + FLAC 16-bit + MP3 192 kb/s · whole song',
  fits: out.fits?.ok === true,
  themeShots: out.shots.length === THEMES.length + 1 && out.shots.every((f) => existsSync(f)),
  noErrors: !out.mixError && !out.stemsError && !out.error,
  mixFiles: out.mixFiles.join('|') === 'Song.flac|Song.mp3|Song.wav',
  mixCodecs: out.mixProbe['Song.wav']?.codec === 'pcm_s24le' && out.mixProbe['Song.flac']?.codec === 'flac' && out.mixProbe['Song.mp3']?.codec === 'mp3',
  sameLength: durs.length === 3 && Math.max(...durs) - Math.min(...durs) < 0.1,
  stemCount: out.stemCount === '4 files',
  stemFiles: out.stemFiles.join('|') === 'Mix - 01 Lead.flac|Mix - 01 Lead.wav|Mix - 02 Bass.flac|Mix - 02 Bass.wav',
  jobsDone: !!out.allJobs && out.allJobs.length === 7 && out.allJobs.every((s) => OK.has(s))
}
out.passAll = Object.values(out.pass).every(Boolean)
console.log(JSON.stringify(out, null, 1))
process.exit(out.passAll ? 0 : 1)
