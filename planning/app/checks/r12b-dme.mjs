// check: oneoff owner=r12b-dme retire-after=1.6.13
// R12b-dme: Music "Mix as audio file" stems by role (dialogue, music, effects).
// Three MIDI tracks named "Narration", "Piano" and "Door SFX" (roles from the names). Normal: Stems goal, Where = Dialogue, music,
// effects; Advanced: Export as = Stems: dialogue, music and effects, file count "3 files". Shots Mirage/Light/HC 1366x768, then one real
// render of the stems (MM_TEST_STEMS_DIR) read back by ffprobe: Mix - 01 Dialogue / 02 Music / 03 Effects.
// Run via: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/r12b-dme.mjs   (after `npm run build`)
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'
await import('../../../test/ts-hooks.mjs')
const { starterMusicSection } = await import('../../../src/shared/music/starter.ts')
const { FFPROBE } = await import('../../../src/main/ffmpeg.ts')
import { writeFileSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, existsSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import os from 'node:os'
import path from 'node:path'

const scratch = mkdtempSync(path.join(os.tmpdir(), 'mm-r12b-dme-'))
const stemsDir = path.join(scratch, 'stems')
mkdirSync(stemsDir)
const file = path.join(scratch, 'dme.montage.json')
const out = { shots: [] }
const OK = new Set(['done', 'completed', 'succeeded'])
const THEMES = [{ id: 'mirage', skin: 'mirage' }, { id: 'light', skin: 'light' }, { id: 'hc', skin: 'mirage', contrast: true }]
const SIZE = '1366x768'
const look = (t) => `const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.skin === 'light' ? 'light' : 'dark')}; ${t.contrast ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 500)); return true`
const pickSelect = (id, v) => `const s = document.querySelector('[data-testid="${id}"]'); Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, ${JSON.stringify(v)}); s.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((r) => setTimeout(r, 300)); return s.value`

function writeProject(made) {
  const start = starterMusicSection({})
  const note = (id, pitch, i) => ({ id: `${id}${i}`, tick: i * 480, duration: 440, channel: 0, pitch, velocity: 96 })
  const t = (id, name) => ({ id, type: 'midi', name, gainDb: 0, pan: 0, mute: false, solo: false })
  const c = (id, trackId, pitches) => ({ id, trackId, startTick: 0, lengthTicks: 3840, events: [], notes: pitches.map((p, i) => note(id, p, i)) })
  const project = JSON.parse(readFileSync(made, 'utf8'))
  project.music = { ...start,
    tracks: [...start.tracks, t('vo', 'Narration'), t('pno', 'Piano'), t('sfx', 'Door SFX')],
    midi: { formatVersion: 1, clips: [c('c1', 'vo', [60, 62, 64, 65]), c('c2', 'pno', [48, 52, 55, 60]), c('c3', 'sfx', [72, 79, 72, 79])] } }
  writeFileSync(file, JSON.stringify(project))
}

async function openDialog(app) {
  await app.ev(`const b = [...document.querySelectorAll('button, [role="menuitem"]')].find((e) => (e.textContent || '').trim() === 'File'); b.click(); await new Promise((r) => setTimeout(r, 400)); return true`)
  await app.ev(`const b = [...document.querySelectorAll('[role="menuitem"], button')].find((e) => e.getAttribute('role') === 'menuitem' && (e.textContent || '').trim().startsWith('Export') && (e.textContent || '').includes('▸')); b.click(); b.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })); await new Promise((r) => setTimeout(r, 400)); return true`)
  await app.ev(`const b = [...document.querySelectorAll('[role="menuitem"], button')].find((e) => (e.textContent || '').trim().startsWith('Mix as')); if (!b) throw new Error('no Mix as menu item'); b.click(); await new Promise((r) => setTimeout(r, 600)); return true`)
}

async function waitJobs(app, n) {
  for (let i = 0; i < 120; i++) {
    await wait(500)
    const s = await app.ev(`const j = await window.api.jobs.list(); return j.filter((x) => x.type === 'audio-render').map((x) => x.status + (x.error ? ': ' + x.error : ''))`)
    if (s.length >= n && s.every((x) => OK.has(x) || x.startsWith('failed') || x === 'cancelled')) return s
  }
  return null
}

const app = await startFresh({ port: 9435, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_SAVEAS_PATH: file, MM_TEST_STEMS_DIR: stemsDir, MM_TEST_WINDOW_SIZE: SIZE, MM_TEST_WINDOW_MODE: 'desktop' } })
try {
  await wait(1500)
  const made = await app.makeProject({ name: 'dme', panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  writeProject(made)
  await app.open(file, { music: true })
  for (let i = 0; i < 6; i++) {
    await app.ev(`let b = document.querySelector('[data-studio="music"]'); if (!b) { document.querySelector('.studio-pill')?.click(); await new Promise((r) => setTimeout(r, 400)); b = [...document.querySelectorAll('[role^="menuitem"]')].find((i) => /^Music( Studio)?$/.test(i.textContent.trim())); } for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) b?.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })); await new Promise((r) => setTimeout(r, 300)); return !!b`)
    await wait(1500)
    if (await app.ev(`return !!document.querySelector('[data-testid="arrangement"]')`)) break
  }
  await openDialog(app)
  // Normal: the Stems goal offers the new destination.
  await app.ev(`document.querySelector('[data-testid="export-view-normal"]')?.click(); await new Promise((r) => setTimeout(r, 300)); document.querySelector('[data-testid="export-goal-stems"]')?.click(); await new Promise((r) => setTimeout(r, 400)); return true`)
  out.whereOptions = await app.ev(`return [...document.querySelectorAll('[data-testid="export-where"] option')].map((o) => o.textContent)`)
  out.whereValue = await app.ev(pickSelect('export-where', 'dme'))
  out.normalSummary = await app.ev(`return document.querySelector('[data-testid="render-foot-summary"]')?.textContent ?? null`)
  const nf = path.join(shotsDir, `r12b-dme-normal-mirage-${SIZE}.png`)
  await app.shot(nf)
  out.shots.push(nf)
  // Advanced: the same choice shows as Export as = Stems: dialogue, music and effects with the file count.
  await app.ev(`document.querySelector('[data-testid="export-view-advanced"]')?.click(); await new Promise((r) => setTimeout(r, 400)); return true`)
  out.exportAs = await app.ev(`const s = document.querySelector('[data-testid="render-stems"]'); return { value: s?.value, label: s?.selectedOptions?.[0]?.textContent ?? null }`)
  out.stemCount = await app.ev(`return document.querySelector('[data-testid="render-stem-count"]')?.textContent ?? null`)
  out.advSummary = await app.ev(`return document.querySelector('[data-testid="render-foot-summary"]')?.textContent ?? null`)
  out.fits = await app.ev(`const f = document.querySelector('[data-testid="render-stems"]').getBoundingClientRect(); const d = document.querySelector('[data-testid="render-mix-dialog"]').getBoundingClientRect(); return { right: Math.round(f.right), dialogRight: Math.round(d.right), ok: f.right <= d.right + 1 && f.width > 0 }`)
  await app.ev(`document.querySelector('[data-testid="render-stems"]')?.scrollIntoView({ block: 'center' }); await new Promise((r) => setTimeout(r, 300)); return true`)
  for (const t of THEMES) {
    await app.ev(look(t))
    const f = path.join(shotsDir, `r12b-dme-advanced-${t.id}-${SIZE}.png`)
    await app.shot(f)
    out.shots.push(f)
  }
  await app.ev(look(THEMES[0]))
  await app.ev(`document.querySelector('[data-testid="render-start"]').click(); await new Promise((r) => setTimeout(r, 800)); return true`)
  out.stemsError = await app.ev(`return document.querySelector('[data-testid="render-error"]')?.textContent ?? null`).catch(() => null)
  out.jobs = await waitJobs(app, 3)
  out.jobTitles = await app.ev(`const j = await window.api.jobs.list(); return j.filter((x) => x.type === 'audio-render').map((x) => x.title ?? x.label ?? null)`)
} catch (e) {
  out.error = String(e)
}
await app.stop()

const probe = (f) => {
  const r = spawnSync(FFPROBE, ['-v', 'error', '-show_entries', 'stream=codec_name,sample_rate:format=duration', '-of', 'json', f], { encoding: 'utf8' })
  try { const j = JSON.parse(r.stdout); return { codec: j.streams?.[0]?.codec_name, rate: Number(j.streams?.[0]?.sample_rate), duration: Number(j.format?.duration) } } catch { return null }
}
out.stemFiles = readdirSync(stemsDir).sort()
out.stemProbe = Object.fromEntries(out.stemFiles.map((n) => [n, probe(path.join(stemsDir, n))]))
out.pass = {
  whereOption: (out.whereOptions ?? []).includes('Dialogue, music, effects') && out.whereValue === 'dme',
  normalSummary: /dialogue, music and effects/.test(out.normalSummary ?? ''),
  exportAs: out.exportAs?.value === 'dme' && out.exportAs?.label === 'Stems: dialogue, music and effects',
  stemCount: out.stemCount === '3 files',
  advSummary: /dialogue, music and effects/.test(out.advSummary ?? ''),
  fits: out.fits?.ok === true,
  shots: out.shots.length === THEMES.length + 1 && out.shots.every((f) => existsSync(f)),
  noErrors: !out.stemsError && !out.error,
  stemFiles: out.stemFiles.join('|') === 'Mix - 01 Dialogue.wav|Mix - 02 Music.wav|Mix - 03 Effects.wav',
  codecs: out.stemFiles.length === 3 && out.stemFiles.every((n) => out.stemProbe[n]?.codec === 'pcm_s24le' && out.stemProbe[n].duration > 1),
  jobsDone: !!out.jobs && out.jobs.length === 3 && out.jobs.every((s) => OK.has(s))
}
out.passAll = Object.values(out.pass).every(Boolean)
console.log(JSON.stringify(out, null, 1))
process.exit(out.passAll ? 0 : 1)
