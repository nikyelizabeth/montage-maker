// UX-music-mix-view-to-mixerv2: Music Mix view with a 6-track coloured fixture (inserts, sends, a group bus), checks + screenshots.
// PNG: planning/reports/fidelity/music-mix-<theme>-<w>x<h>.png
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-music-mix-shot.mjs
import fs from 'node:fs'
import path from 'node:path'
import { startFresh, wait } from './lib/fresh.mjs'
await import('../../../test/ts-hooks.mjs')
const { starterMusicSection } = await import('../../../src/shared/music/starter.ts')
const { defaultLayout, defaultRouting } = await import('../../../src/shared/music/channelLayout.ts')
const log =(ok, n, d) => console.log(ok ? 'PASS' : 'FAIL', n, JSON.stringify(d ?? '').slice(0, 500))
const size = process.env.MIX_SIZE ?? '1440x900'
const app = await startFresh({ port: 9398, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size } })
const { newInsert } = await import('../../../src/shared/audioInserts.ts')
const ins = (id, type, bypass = false) => ({ ...newInsert(id, type), bypass })
try {
  const file = app.path('mix.montage.json')
  const project = JSON.parse(fs.readFileSync('planning/spikes/tm/f1.montage.json', 'utf8'))
  const s = starterMusicSection({})
  const names = ['Kick', 'Snare', 'Hats', 'Bass', 'Vox', 'Pads']
  const colors = ['#2ec4b6', '#4cc9f0', '#80ed99', '#ffb703', '#ff4d8d', '#9b8cff']
  s.tracks = names.map((n, i) => ({ id: `t${i + 1}`, type: 'audio', name: n, gainDb: -3 - i, pan: (i - 2.5) / 5, mute: false, solo: i === 4, color: colors[i], clips: [] }))
  s.tracks[0].inserts = [ins('a1', 'eq'), ins('a2', 'compressor')]
  s.tracks[1].inserts = [ins('b1', 'eq'), ins('b2', 'gate', true)]
  s.tracks[4].inserts = [ins('c1', 'eq'), ins('c2', 'compressor'), ins('c3', 'limiter'), ins('c4', 'reverb')]
  s.tracks.push({ id: 'bus1', type: 'bus', name: 'Drum bus', gainDb: -2, pan: 0, mute: false, solo: false, color: '#ffb703', clips: [] })
  s.tracks.push({ id: 'ret1', type: 'aux', name: 'Reverb', gainDb: -8, pan: 0, mute: false, solo: false, color: '#4cc9f0', clips: [] })
  for (const id of ['t1', 't2', 't3']) s.tracks.find((t) => t.id === id).output = { to: 'bus1', matrix: defaultRouting(defaultLayout(), defaultLayout()) }
  s.tracks[4].sends = [{ id: 'sx1', to: 'ret1', level: -12, post: true }]
  s.tracks[5].sends = [{ id: 'sx2', to: 'ret1', level: -24, post: true }]
  project.music = s
  fs.writeFileSync(file, JSON.stringify(project))
  await app.open(file, { music: true })
  await app.ev(`const b = document.querySelector('[data-studio="music"]'); if (b) { b.click(); return 'switch' } const t = [...document.querySelectorAll('button')].find((x) => /^Video\\s*▾?$/.test(x.textContent.trim())); if (t) { t.click(); await new Promise((r) => setTimeout(r, 300)); [...document.querySelectorAll('[role^="menuitem"]')].find((x) => /^Music Studio/.test(x.textContent.trim()))?.click(); return 'menu' } return 'none'`)
  await wait(2500)
  const res = await app.ev(`
    document.querySelector('[data-testid="music-view-mix"]')?.click()
    await new Promise((r) => setTimeout(r, 700))
    const q = (sel) => [...document.querySelectorAll(sel)]
    const strips = q('[data-testid="mixer-strip"]')
    const mixer = document.querySelector('[data-testid="mixer"]')?.getBoundingClientRect()
    const master = document.querySelector('[data-testid="mixer-master"]')?.getBoundingClientRect()
    const first = strips[0]?.getBoundingClientRect()
    return {
      strips: strips.length, chips: q('[data-testid="mixer-chip"]').length, sendbars: q('[data-testid="mixer-sendbar"]').length,
      filter: q('[data-testid^="mixer-filter-"]').map((b) => b.textContent.trim()),
      mixerLeft: mixer?.left, firstLeft: first?.left, masterRight: master?.right, masterTop: master?.top, vw: innerWidth,
      mainDisplay: document.querySelector('.music-main') ? getComputedStyle(document.querySelector('.music-main')).display : 'absent',
      topColors: q('[data-testid="mixer-top"]').map((e) => getComputedStyle(e).backgroundColor)
    }`)
  log(res.strips === 8, 'strips', res)
  log(res.chips > 0 && res.sendbars === 2, 'chips+sends real data only', { chips: res.chips, sendbars: res.sendbars })
  log(res.masterRight <= res.vw + 1, 'master not cut off', { right: res.masterRight, vw: res.vw })
  log(res.firstLeft - res.mixerLeft < 40, 'strips start at the left edge', { gap: res.firstLeft - res.mixerLeft })
  const shotDir = path.join(process.cwd(), 'planning', 'reports', 'fidelity')
  await app.shot(path.join(shotDir, `music-mix-mirage-${size}.png`))
  await app.shot(path.join(process.cwd(), 'planning', 'app', 'shots', `music-mix-mirage-${size}.png`)) // source for `npm run help:shot`
  for (const t of [{ name: 'light', skin: 'light', contrast: false }, { name: 'hc', skin: 'mirage', contrast: true }]) {
    await app.ev(`const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.skin === 'light' ? 'light' : 'dark')}; ${t.contrast ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 500)); return true`)
    await app.shot(path.join(shotDir, `music-mix-${t.name}-${size}.png`))
  }
  const f = await app.ev(`document.querySelector('[data-testid="mixer-filter-buses"]')?.click(); await new Promise((r) => setTimeout(r, 300)); return document.querySelectorAll('[data-testid="mixer-strip"]').length`)
  log(f === 2, 'Buses filter shows only the bus and return', { strips: f })
} catch (err) { log(false, 'mix shots', String(err?.stack ?? err)) }
await app.stop()
process.exit(0)
