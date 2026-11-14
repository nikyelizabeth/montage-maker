// check: oneoff owner=daw-d17d-stems retire-after=never
// DAW-D17d checkpoint 3: real app, isolated data. A music project with two MIDI instrument tracks; the Mix-as dialog is driven to
// "Stems: one file per track". Per format (WAV, AIFF, FLAC, MP3) one real stem export (MM_TEST_STEMS_DIR) and one real mix export
// (MM_TEST_SAVE_WAV) are made, then probed with the bundled ffmpeg (duration, channels, title tag). Screenshots of the dialog at
// 1366x768 and 1440x900 in the mirage and light looks go to planning/app/shots/daw-d17d-*.png (READ them).
// Run via: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/daw-d17d-stems.mjs   (after `npm run build`)
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'
await import('../../../test/ts-hooks.mjs')
const { starterMusicSection } = await import('../../../src/shared/music/starter.ts')
import { writeFileSync, mkdtempSync, readFileSync, existsSync, readdirSync, mkdirSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import os from 'node:os'
import path from 'node:path'

const scratch = mkdtempSync(path.join(os.tmpdir(), 'mm-d17d-'))
const ffmpeg = path.join(process.cwd(), 'node_modules', 'ffmpeg-static', 'ffmpeg.exe')
const TITLE = 'D17d check'
const FORMATS = [
  { id: 'wav', ext: 'wav', value: 'wav24' },
  { id: 'aiff', ext: 'aiff', value: 'aiff24' },
  { id: 'flac', ext: 'flac', value: 'flac24' },
  { id: 'mp3', ext: 'mp3', value: 'mp324' }
]

function probe(file) {
  const r = spawnSync(ffmpeg, ['-hide_banner', '-i', file], { encoding: 'utf8' })
  const t = String(r.stderr)
  const d = /Duration: (\d+):(\d+):([\d.]+)/.exec(t)
  const title = /^\s*title\s*:\s*(.*)$/im.exec(t)
  // The header may carry no length (FLAC written as a stream says "Duration: N/A"): decode to measure the real length.
  let seconds = d ? Number(d[1]) * 3600 + Number(d[2]) * 60 + Number(d[3]) : null
  let headerDuration = seconds !== null
  if (seconds === null) {
    const dec = String(spawnSync(ffmpeg, ['-hide_banner', '-i', file, '-f', 'null', '-'], { encoding: 'utf8' }).stderr)
    const all = [...dec.matchAll(/time=(\d+):(\d+):([\d.]+)/g)].pop()
    if (all) seconds = Number(all[1]) * 3600 + Number(all[2]) * 60 + Number(all[3])
  }
  return {
    seconds, headerDuration,
    channels: /Stream .*Audio:.*?(stereo|mono|2 channels)/i.exec(t)?.[1] ?? null,
    title: title ? title[1].trim() : null
  }
}

const out = { shots: [], formats: {} }
const OK = new Set(['done', 'completed', 'succeeded'])

async function session({ port, size, ext, value, shots }) {
  const stemsDir = path.join(scratch, `stems-${ext}-${size}`)
  mkdirSync(stemsDir, { recursive: true })
  const mixFile = path.join(scratch, `Mix ${size}.${ext}`)
  const file = path.join(scratch, `d17d-${ext}-${size}.montage.json`)
  const app = await startFresh({ port, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_SAVEAS_PATH: file, MM_TEST_SAVE_WAV: mixFile, MM_TEST_STEMS_DIR: stemsDir, MM_TEST_WINDOW_SIZE: size } })
  const click = (sel, ms = 500) => app.ev(`
    const deadline = Date.now() + 8000
    while (!document.querySelector(${JSON.stringify(sel)}) && Date.now() < deadline) await new Promise((r) => setTimeout(r, 200))
    const el = document.querySelector(${JSON.stringify(sel)})
    if (!el) throw new Error('missing ' + ${JSON.stringify(sel)})
    el.click(); await new Promise((r) => setTimeout(r, ${ms})); return true`)
  const setSelect = (testId, v) => app.ev(`const s = document.querySelector('[data-testid="${testId}"]'); if (!s) throw new Error('no select ${testId}'); Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, '${v}'); s.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((r) => setTimeout(r, 300)); return s.value`)
  const setText = (testId, v) => app.ev(`const s = document.querySelector('[data-testid="${testId}"]'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(s, ${JSON.stringify(v)}); s.dispatchEvent(new Event('input', { bubbles: true })); await new Promise((r) => setTimeout(r, 300)); return s.value`)
  const openDialog = async () => {
    await app.ev(`const b = [...document.querySelectorAll('button, [role="menuitem"]')].find((e) => (e.textContent || '').trim() === 'File'); b.click(); await new Promise((r) => setTimeout(r, 400)); return true`)
    await app.ev(`const b = [...document.querySelectorAll('[role="menuitem"], button')].find((e) => e.getAttribute('role') === 'menuitem' && (e.textContent || '').trim().startsWith('Export') && (e.textContent || '').includes('▸')); b.click(); b.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })); await new Promise((r) => setTimeout(r, 400)); return true`)
    await app.ev(`const b = [...document.querySelectorAll('[role="menuitem"], button')].find((e) => (e.textContent || '').trim().startsWith('Mix as')); if (!b) throw new Error('no Mix as menu item'); b.click(); await new Promise((r) => setTimeout(r, 600)); return true`)
    // 3511c: the mix window opens in Normal (goal cards); these steps drive the Advanced controls.
    await app.ev(`document.querySelector('[data-testid="export-view-advanced"]')?.click(); await new Promise((r) => setTimeout(r, 200)); return true`)
  }
  const waitJobs = async () => {
    for (let i = 0; i < 90; i++) {
      await wait(500)
      const s = await app.ev(`const j = await window.api.jobs.list(); return j.filter((x) => x.type === 'audio-render').map((x) => x.status)`)
      if (s.length && s.every((x) => OK.has(x) || x === 'failed' || x === 'cancelled')) return s
    }
    return ['timeout']
  }
  const look = (skin) => app.ev(`const r = document.documentElement; r.dataset.skin = ${JSON.stringify(skin)}; r.dataset.theme = ${JSON.stringify(skin === 'light' ? 'light' : 'dark')}; await new Promise((x) => setTimeout(x, 500)); return true`)
  try {
    await wait(1500)
    const made = await app.makeProject({ name: 'd17d', panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
    const start = starterMusicSection({})
    const note = (id, pitch, i) => ({ id: `${id}${i}`, tick: i * 480, duration: 440, channel: 0, pitch, velocity: 96 })
    const project = JSON.parse(readFileSync(made, 'utf8'))
    project.music = { ...start,
      tracks: [...start.tracks, { id: 'inst1', type: 'midi', name: 'Lead', gainDb: 0, pan: -0.3, mute: false, solo: false }, { id: 'inst2', type: 'midi', name: 'Bass', gainDb: 0, pan: 0.3, mute: false, solo: false }],
      midi: { formatVersion: 1, clips: [
        { id: 'clip1', trackId: 'inst1', startTick: 0, lengthTicks: 3840, events: [], notes: [60, 64, 67, 72, 67, 64, 60, 55].map((p, i) => note('a', p, i)) },
        { id: 'clip2', trackId: 'inst2', startTick: 0, lengthTicks: 3840, events: [], notes: [36, 36, 43, 43, 36, 36, 43, 43].map((p, i) => note('b', p, i)) }
      ] } }
    writeFileSync(file, JSON.stringify(project))
    await app.open(file, { music: true })
    for (let i = 0; i < 6; i++) {
      await app.ev(`let b = document.querySelector('[data-studio="music"]'); if (!b) { document.querySelector('.studio-pill')?.click(); await new Promise((r) => setTimeout(r, 400)); b = [...document.querySelectorAll('[role^="menuitem"]')].find((i) => /^Music( Studio)?$/.test(i.textContent.trim())); } for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) b?.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })); await new Promise((r) => setTimeout(r, 300)); return !!b`)
      await wait(1500)
      if (await app.ev(`return !!document.querySelector('[data-testid="arrangement"]')`)) break
    }
    out.musicStudio = (out.musicStudio ?? true) && (await app.ev(`return !!document.querySelector('[data-testid="arrangement"]')`))

    if (shots) {
      await openDialog()
      out.dialogOpen = await app.ev(`return !!document.querySelector('[data-testid="render-mix-dialog"]')`)
      out.stemsValue = await setSelect('render-stems', 'tracks')
      out.stemCount = await app.ev(`return document.querySelector('[data-testid="render-stem-count"]')?.textContent ?? null`)
      out.helpBehindPopover = await app.ev(`return !document.querySelector('[data-testid="render-help"]')`)
      for (const skin of ['mirage', 'light']) {
        await look(skin)
        const f = path.join(shotsDir, `daw-d17d-stems-${skin}-${size}.png`)
        await app.shot(f)
        out.shots.push(f)
      }
      await look('mirage')
      // the Format select must show the choice for every format (MP3 used to fall back to the first entry)
      const shown = {}
      for (const fm of FORMATS) shown[fm.id] = await setSelect('render-bits', fm.value)
      out.formatSelectShows = shown
      await app.ev(`const b = [...document.querySelectorAll('button')].find((e) => (e.textContent || '').trim() === 'Cancel'); b?.click(); await new Promise((r) => setTimeout(r, 400)); return true`)
    }

    if (ext) {
      const res = { ext }
      // one real stem export
      await openDialog()
      await setSelect('render-stems', 'tracks')
      await setSelect('render-bits', value)
      await setText('render-title', TITLE)
      await click('[data-testid="render-start"]', 800)
      res.stemJobs = await waitJobs()
      const names = readdirSync(stemsDir).sort()
      res.stemFiles = names
      res.stems = names.map((n) => ({ n, ...probe(path.join(stemsDir, n)) }))
      // one real mix export
      const before = (await app.ev(`const j = await window.api.jobs.list(); return j.filter((x) => x.type === 'audio-render').length`))
      await openDialog()
      await setSelect('render-bits', value)
      await setText('render-title', TITLE)
      await click('[data-testid="render-start"]', 800)
      for (let i = 0; i < 90; i++) {
        await wait(500)
        const s = await app.ev(`const j = await window.api.jobs.list(); return j.filter((x) => x.type === 'audio-render').map((x) => x.status)`)
        if (s.length > before && s.every((x) => OK.has(x) || x === 'failed' || x === 'cancelled')) { res.mixJobs = s; break }
      }
      res.mixExists = existsSync(mixFile)
      res.mix = res.mixExists ? probe(mixFile) : null
      out.formats[ext + '@' + size] = res
    }
  } catch (e) {
    out.error = String(e)
    out.url = await app.ev(`return location.hash + ' ' + document.title`).catch((x) => String(x))
  }
  await app.stop()
}

await session({ port: 9411, size: '1366x768', ext: 'wav', value: 'wav24', shots: true })
await session({ port: 9412, size: '1440x900', ext: null, value: null, shots: true })
for (const [i, fm] of FORMATS.slice(1).entries()) await session({ port: 9413 + i, size: '1366x768', ext: fm.ext, value: fm.value, shots: false })

const rows = Object.values(out.formats)
const near = (a, b) => a !== null && b !== null && Math.abs(a - b) < 0.1
out.pass = {
  noError: !out.error,
  inMusicStudio: out.musicStudio === true,
  dialogHasStemsAndCount: out.dialogOpen === true && out.stemsValue === 'tracks' && /^2 files$/.test(out.stemCount ?? ''),
  helpBehindPopover: out.helpBehindPopover === true,
  fourShots: out.shots.length === 4 && out.shots.every((f) => existsSync(f)),
  formatSelectShowsEach: !!out.formatSelectShows && FORMATS.every((fm) => out.formatSelectShows[fm.id] === fm.value),
  allFormatsRan: rows.length === 4,
  stemsDone: rows.every((r) => r.stemJobs?.length === 2 && r.stemJobs.every((s) => OK.has(s))),
  stemFiles: rows.every((r) => r.stemFiles?.length === 2 && r.stemFiles.every((n) => n.endsWith('.' + r.ext) && /Mix - 0[12] /.test(n))),
  stemsStereoWithDuration: rows.every((r) => r.stems?.every((s) => s.channels !== null && s.channels !== 'mono' && s.seconds > 1)),
  mixDone: rows.every((r) => r.mixJobs?.every((s) => OK.has(s)) && r.mixExists),
  mixLengthMatchesStems: rows.every((r) => r.mix && r.stems?.every((s) => near(s.seconds, r.mix.seconds))),
  titleTags: rows.filter((r) => r.ext !== 'wav').every((r) => r.mix?.title === TITLE && r.stems?.every((s) => s.title === TITLE))
}
out.passAll = Object.values(out.pass).every(Boolean)
console.log(JSON.stringify(out, null, 1))
process.exit(out.passAll ? 0 : 1)
