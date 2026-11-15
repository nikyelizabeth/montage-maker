// check: oneoff owner=r12b-formats retire-after=1.6.13
// R12b-formats: Music "Mix as audio file" Advanced Metadata group (title + artist/album/year/track/genre/ISRC/comment).
// Shots: every theme at 1366x768 with the Metadata group in view; one real FLAC 16-bit render with tags read back by ffprobe.
// Run via: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/r12b-formats.mjs   (after `npm run build`)
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'
await import('../../../test/ts-hooks.mjs')
const { starterMusicSection } = await import('../../../src/shared/music/starter.ts')
const { FFPROBE } = await import('../../../src/main/ffmpeg.ts')
import { writeFileSync, mkdtempSync, readFileSync, existsSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import os from 'node:os'
import path from 'node:path'

const scratch = mkdtempSync(path.join(os.tmpdir(), 'mm-r12b-formats-'))
const mixFile = path.join(scratch, 'Mix formats.flac')
const file = path.join(scratch, 'formats.montage.json')
const out = { shots: [] }
const OK = new Set(['done', 'completed', 'succeeded'])
const THEMES = [
  { id: 'mirage', skin: 'mirage' }, { id: 'studio', skin: 'studio' }, { id: 'hardware', skin: 'hardware' },
  { id: 'light', skin: 'light' }, { id: 'gray', skin: 'gray' }, { id: 'pink', skin: 'pink' },
  { id: 'hc', skin: 'mirage', contrast: true }
]
const SIZE = '1366x768'
const TAGS = { title: 'First Light', artist: 'Ana Müller', album: 'Morning', year: '2026', track: '3', genre: 'Ambient', isrc: 'GB-ABC-26-00001', comment: 'Harness render' }
const look = (t) => `const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.skin === 'light' ? 'light' : 'dark')}; ${t.contrast ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 500)); return true`

function writeProject(made) {
  const start = starterMusicSection({})
  const note = (id, pitch, i) => ({ id: `${id}${i}`, tick: i * 480, duration: 440, channel: 0, pitch, velocity: 96 })
  const project = JSON.parse(readFileSync(made, 'utf8'))
  project.music = { ...start,
    tracks: [...start.tracks, { id: 'inst1', type: 'midi', name: 'Lead', gainDb: 0, pan: 0, mute: false, solo: false }],
    midi: { formatVersion: 1, clips: [{ id: 'clip1', trackId: 'inst1', startTick: 0, lengthTicks: 3840, events: [], notes: [60, 64, 67, 72].map((p, i) => note('a', p, i)) }] } }
  writeFileSync(file, JSON.stringify(project))
}

const app = await startFresh({ port: 9433, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_SAVEAS_PATH: file, MM_TEST_SAVE_WAV: mixFile, MM_TEST_WINDOW_SIZE: SIZE, MM_TEST_WINDOW_MODE: 'desktop' } })
try {
  await wait(1500)
  const made = await app.makeProject({ name: 'formats', panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  writeProject(made)
  await app.open(file, { music: true })
  for (let i = 0; i < 6; i++) {
    await app.ev(`let b = document.querySelector('[data-studio="music"]'); if (!b) { document.querySelector('.studio-pill')?.click(); await new Promise((r) => setTimeout(r, 400)); b = [...document.querySelectorAll('[role^="menuitem"]')].find((i) => /^Music( Studio)?$/.test(i.textContent.trim())); } for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) b?.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })); await new Promise((r) => setTimeout(r, 300)); return !!b`)
    await wait(1500)
    if (await app.ev(`return !!document.querySelector('[data-testid="arrangement"]')`)) break
  }
  await app.ev(`const b = [...document.querySelectorAll('button, [role="menuitem"]')].find((e) => (e.textContent || '').trim() === 'File'); b.click(); await new Promise((r) => setTimeout(r, 400)); return true`)
  await app.ev(`const b = [...document.querySelectorAll('[role="menuitem"], button')].find((e) => e.getAttribute('role') === 'menuitem' && (e.textContent || '').trim().startsWith('Export') && (e.textContent || '').includes('▸')); b.click(); b.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })); await new Promise((r) => setTimeout(r, 400)); return true`)
  await app.ev(`const b = [...document.querySelectorAll('[role="menuitem"], button')].find((e) => (e.textContent || '').trim().startsWith('Mix as')); if (!b) throw new Error('no Mix as menu item'); b.click(); await new Promise((r) => setTimeout(r, 600)); return true`)
  await app.ev(`document.querySelector('[data-testid="export-view-advanced"]')?.click(); await new Promise((r) => setTimeout(r, 300)); return true`)
  await app.ev(`const s = document.querySelector('[data-testid="render-bits"]'); Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, 'flac16'); s.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((r) => setTimeout(r, 300)); return s.value`)
  const fields = Object.entries(TAGS).map(([k, v]) => [k === 'title' ? 'render-title' : `render-tag-${k}`, v])
  out.typed = await app.ev(`
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
    const got = {}
    for (const [id, v] of ${JSON.stringify(fields)}) {
      const el = document.querySelector('[data-testid="' + id + '"]')
      const input = el?.tagName === 'INPUT' ? el : el?.querySelector('input')
      if (!input) { got[id] = null; continue }
      set.call(input, v)
      input.dispatchEvent(new Event('input', { bubbles: true }))
      await new Promise((r) => setTimeout(r, 60))
      got[id] = input.value
    }
    return got
  `)
  out.labels = await app.ev(`return [...document.querySelectorAll('section[aria-label="Metadata"] label')].map((l) => l.textContent.trim())`)
  out.overflow = await app.ev(`const d = document.querySelector('[data-testid="render-mix-dialog"]'); const r = d.getBoundingClientRect(); return { bottom: Math.round(r.bottom), vh: window.innerHeight }`)
  await app.ev(`document.querySelector('section[aria-label="Metadata"]')?.scrollIntoView({ block: 'center' }); await new Promise((r) => setTimeout(r, 300)); return true`)
  for (const t of THEMES) {
    await app.ev(look(t))
    const f = path.join(shotsDir, `r12b-formats-${t.id}-${SIZE}.png`)
    await app.shot(f)
    out.shots.push(f)
  }
  await app.ev(look(THEMES[0]))
  // Invalid tags: the shared per-tag message shows inline on the field (in view, aria-invalid, focused on Render) and no job starts.
  const setTag = (k, v) => `const s = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; const el = document.querySelector('[data-testid="render-tag-${k}"]'); const i = el?.tagName === 'INPUT' ? el : el?.querySelector('input'); s.call(i, ${JSON.stringify(v)}); i.dispatchEvent(new Event('input', { bubbles: true })); await new Promise((r) => setTimeout(r, 200)); return i.value`
  const inline = (k) => `
    const i = document.querySelector('[data-testid="render-tag-${k}"]')
    const note = i?.getAttribute('aria-describedby') ? document.getElementById(i.getAttribute('aria-describedby')) : null
    let p = i?.parentElement
    while (p && !/(auto|scroll)/.test(getComputedStyle(p).overflowY)) p = p.parentElement
    const pr = p ? p.getBoundingClientRect() : { top: 0, bottom: window.innerHeight }
    const er = note?.getBoundingClientRect(), ir = i?.getBoundingClientRect()
    const jobs = (await window.api.jobs.list()).filter((x) => x.type === 'audio-render').length
    return { error: note?.textContent ?? null, errorColor: note ? getComputedStyle(note).color : null, inputBorder: i ? getComputedStyle(i).borderColor : null,
      visible: !!er && er.top >= pr.top && er.bottom <= pr.bottom && ir.top >= pr.top, ariaInvalid: i?.getAttribute('aria-invalid') ?? null, inputMode: i?.getAttribute('inputmode') ?? null,
      focused: document.activeElement === i, generalError: document.querySelector('[data-testid="render-error"]')?.textContent ?? null, jobs,
      inputs: [...document.querySelectorAll('section[aria-label="Metadata"] input')].map((x) => x.dataset.testid) }
  `
  // Start scrolled to the top so Render has to bring Year into view itself.
  await app.ev(`document.querySelector('section[aria-label="Audio"]')?.scrollIntoView({ block: 'start' }); await new Promise((r) => setTimeout(r, 300)); return true`)
  await app.ev(setTag('year', '26'))
  await app.ev(`document.querySelector('[data-testid="render-start"]').click(); await new Promise((r) => setTimeout(r, 700)); return true`)
  out.invalidYear = await app.ev(inline('year'))
  for (const t of [THEMES[0], THEMES[6]]) {
    await app.ev(look(t))
    const ef = path.join(shotsDir, `r12b-formats-invalid-year-${t.id}-${SIZE}.png`)
    await app.shot(ef)
    out.shots.push(ef)
  }
  await app.ev(look(THEMES[0]))
  out.yearFixed = await app.ev(`${setTag('year', '2026').replace(/return i.value$/, '')}; return document.querySelector('[data-testid="render-tag-year"]').getAttribute('aria-invalid')`)
  // ISRC: wrong length, shown on blur (no Render press).
  await app.ev(`${setTag('isrc', 'GB-ABC-26').replace(/return i.value$/, '')}; i.focus(); i.blur(); await new Promise((r) => setTimeout(r, 300)); return true`)
  out.invalidIsrc = await app.ev(inline('isrc'))
  const ei = path.join(shotsDir, `r12b-formats-invalid-isrc-mirage-${SIZE}.png`)
  await app.shot(ei)
  out.shots.push(ei)
  await app.ev(setTag('isrc', TAGS.isrc))
  await app.ev(`document.querySelector('[data-testid="render-start"]').click(); await new Promise((r) => setTimeout(r, 800)); return true`)
  out.error = await app.ev(`return document.querySelector('[data-testid="render-error"]')?.textContent ?? null`).catch(() => null)
  for (let i = 0; i < 90; i++) {
    await wait(500)
    const s = await app.ev(`const j = await window.api.jobs.list(); return j.filter((x) => x.type === 'audio-render').map((x) => x.status + (x.error ? ': ' + x.error : ''))`)
    if (s.length && s.every((x) => OK.has(x) || x.startsWith('failed') || x === 'cancelled')) { out.jobs = s; break }
  }
} catch (e) {
  out.error = String(e)
}
await app.stop()

out.mixExists = existsSync(mixFile)
if (out.mixExists) {
  const r = spawnSync(FFPROBE, ['-v', 'error', '-show_entries', 'stream=codec_name,sample_rate:format_tags', '-of', 'json', mixFile], { encoding: 'utf8' })
  try { out.probe = JSON.parse(r.stdout) } catch { out.probe = r.stdout }
}
const tags = Object.fromEntries(Object.entries(out.probe?.format?.tags ?? {}).map(([k, v]) => [k.toLowerCase(), v]))
out.pass = {
  typed: !!out.typed && Object.values(out.typed).every((v) => typeof v === 'string' && v.length > 0),
  labels: ['Artist', 'Album', 'Year', 'Track number', 'Genre', 'ISRC', 'Comment'].every((l) => (out.labels ?? []).some((x) => x.startsWith(l))),
  themeShots: out.shots.length === THEMES.length + 3 && out.shots.every((f) => existsSync(f)),
  invalidYear: out.invalidYear?.error === 'The year must be four digits.' && out.invalidYear.visible === true && out.invalidYear.ariaInvalid === 'true' && out.invalidYear.focused === true && out.invalidYear.jobs === 0 && !out.invalidYear.generalError && out.invalidYear.inputMode === 'numeric',
  yearFixed: out.yearFixed === null,
  invalidIsrc: out.invalidIsrc?.error === 'The ISRC must be 12 characters, like GB-ABC-26-00001.' && out.invalidIsrc.visible === true && out.invalidIsrc.ariaInvalid === 'true' && out.invalidIsrc.jobs === 0,
  tabOrder: (out.invalidYear?.inputs ?? []).join(',') === 'render-title,render-tag-artist,render-tag-album,render-tag-year,render-tag-track,render-tag-isrc,render-tag-genre,render-tag-comment',
  jobDone: !!out.jobs && out.jobs.every((s) => OK.has(s)),
  flac: out.probe?.streams?.[0]?.codec_name === 'flac',
  tagsInFile: tags.title === TAGS.title && tags.artist === TAGS.artist && tags.album === TAGS.album && tags.date === TAGS.year && tags.track === TAGS.track && tags.genre === TAGS.genre && tags.isrc === 'GBABC2600001' && tags.comment === TAGS.comment
}
out.passAll = Object.values(out.pass).every(Boolean)
console.log(JSON.stringify(out, null, 1))
process.exit(out.passAll ? 0 : 1)
