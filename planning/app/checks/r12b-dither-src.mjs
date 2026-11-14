// check: oneoff owner=r12b-dither-src retire-after=1.6.13
// R12b: real app, isolated data. A music project with two MIDI tracks (project rate 48 kHz); Mix as audio file, Advanced view:
// WAV 16-bit + dither, Sample rate 44.1 kHz, Channels Mono. Screenshot of the dialog (mirage + light) to
// planning/app/shots/r12b-dither-src-*.png (READ them), then one real render (MM_TEST_SAVE_WAV) probed with the bundled ffmpeg:
// the file must say 44100 Hz, mono, s16, with the arrangement's length.
// Run via: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/r12b-dither-src.mjs   (after `npm run build`)
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'
await import('../../../test/ts-hooks.mjs')
const { starterMusicSection } = await import('../../../src/shared/music/starter.ts')
import { writeFileSync, mkdtempSync, readFileSync, existsSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import os from 'node:os'
import path from 'node:path'

const scratch = mkdtempSync(path.join(os.tmpdir(), 'mm-r12b-'))
const ffmpeg = path.join(process.cwd(), 'node_modules', 'ffmpeg-static', 'ffmpeg.exe')
const mixFile = path.join(scratch, 'Mix r12b.wav')
const file = path.join(scratch, 'r12b.montage.json')
const out = { shots: [] }
const OK = new Set(['done', 'completed', 'succeeded'])

const app = await startFresh({ port: 9431, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_SAVEAS_PATH: file, MM_TEST_SAVE_WAV: mixFile, MM_TEST_WINDOW_SIZE: '1366x768' } })
const setSelect = (testId, v) => app.ev(`const s = document.querySelector('[data-testid="${testId}"]'); if (!s) throw new Error('no select ${testId}'); Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, '${v}'); s.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((r) => setTimeout(r, 300)); return s.value`)
const look = (skin) => app.ev(`const r = document.documentElement; r.dataset.skin = ${JSON.stringify(skin)}; r.dataset.theme = ${JSON.stringify(skin === 'light' ? 'light' : 'dark')}; await new Promise((x) => setTimeout(x, 500)); return true`)
try {
  await wait(1500)
  const made = await app.makeProject({ name: 'r12b', panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  const start = starterMusicSection({})
  const note = (id, pitch, i) => ({ id: `${id}${i}`, tick: i * 480, duration: 440, channel: 0, pitch, velocity: 96 })
  const project = JSON.parse(readFileSync(made, 'utf8'))
  project.music = { ...start,
    tracks: [...start.tracks, { id: 'inst1', type: 'midi', name: 'Lead', gainDb: 0, pan: -0.3, mute: false, solo: false }, { id: 'inst2', type: 'midi', name: 'Bass', gainDb: 0, pan: 0.3, mute: false, solo: false }],
    midi: { formatVersion: 1, clips: [
      { id: 'clip1', trackId: 'inst1', startTick: 0, lengthTicks: 3840, events: [], notes: [60, 64, 67, 72, 67, 64, 60, 55].map((p, i) => note('a', p, i)) },
      { id: 'clip2', trackId: 'inst2', startTick: 0, lengthTicks: 3840, events: [], notes: [36, 36, 43, 43, 36, 36, 43, 43].map((p, i) => note('b', p, i)) }
    ] } }
  out.projectRate = project.music.sampleRate
  writeFileSync(file, JSON.stringify(project))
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
  out.rateOptions = await app.ev(`return [...document.querySelectorAll('[data-testid="render-sample-rate"] option')].map((o) => o.textContent)`)
  out.bits = await setSelect('render-bits', 'wav16')
  await app.ev(`const c = document.querySelector('[data-testid="render-dither"]'); if (c && !c.checked) c.click(); await new Promise((r) => setTimeout(r, 200)); return true`)
  out.rate = await setSelect('render-sample-rate', '44100')
  out.channels = await setSelect('render-channels', 'mono')
  out.footer = await app.ev(`return document.querySelector('[data-testid="render-foot-summary"]')?.textContent ?? null`)
  for (const skin of ['mirage', 'light']) {
    await look(skin)
    const f = path.join(shotsDir, `r12b-dither-src-${skin}-1366x768.png`)
    await app.shot(f)
    out.shots.push(f)
  }
  await look('mirage')
  await app.ev(`document.querySelector('[data-testid="render-start"]').click(); await new Promise((r) => setTimeout(r, 800)); return true`)
  for (let i = 0; i < 90; i++) {
    await wait(500)
    const s = await app.ev(`const j = await window.api.jobs.list(); return j.filter((x) => x.type === 'audio-render').map((x) => x.status + (x.error ? ': ' + x.error : ''))`)
    if (s.length && s.every((x) => OK.has(x) || x.startsWith('failed') || x === 'cancelled')) { out.jobs = s; break }
  }
  out.error = await app.ev(`return document.querySelector('[data-testid="render-error"]')?.textContent ?? null`).catch(() => null)
} catch (e) {
  out.error = String(e)
}
await app.stop()

out.mixExists = existsSync(mixFile)
if (out.mixExists) {
  const t = String(spawnSync(ffmpeg, ['-hide_banner', '-i', mixFile], { encoding: 'utf8' }).stderr)
  out.stream = /Stream .*Audio:.*/.exec(t)?.[0] ?? null
  const d = /Duration: (\d+):(\d+):([\d.]+)/.exec(t)
  out.seconds = d ? Number(d[1]) * 3600 + Number(d[2]) * 60 + Number(d[3]) : null
}
out.pass = {
  rateOptionsListed: Array.isArray(out.rateOptions) && out.rateOptions.some((o) => /\(project\)/.test(o)) && out.rateOptions.includes('44.1 kHz'),
  choicesSet: out.bits === 'wav16' && out.rate === '44100' && out.channels === 'mono',
  footerSays: /WAV 16-bit 44\.1 kHz mono/.test(out.footer ?? ''),
  twoShots: out.shots.length === 2 && out.shots.every((f) => existsSync(f)),
  jobDone: !!out.jobs && out.jobs.every((s) => OK.has(s)),
  fileIs44kMono16: /pcm_s16le.*44100 Hz, (mono|1 channels), s16/.test(out.stream ?? ''),
  hasLength: (out.seconds ?? 0) > 1
}
out.passAll = Object.values(out.pass).every(Boolean)
console.log(JSON.stringify(out, null, 1))
process.exit(out.passAll ? 0 : 1)
