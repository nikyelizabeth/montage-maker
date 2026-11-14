// check: oneoff owner=ux-combined-fidelity-shot retire-after=never
// UX-combined-fixture: open the seeded "Demo Combined" project (npm run fixture:demo -- --kind combined) in Combined Studio and shoot it.
// Fixture: 8 generated video clips (gradient pictures + sine audio), title + 3 captions, song with Kick/Snare/Bass/Guitar/Vox stems,
// a drum bus, a MIDI pad track, take lanes, and markers Intro / Verse 1 / Chorus / Verse 2 / Outro.
// PNG: planning/reports/fidelity/combined-fixture-app.png
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-combined-fidelity-shot.mjs   (after npm run build)
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { startFresh, wait } from './lib/fresh.mjs'

const log = (name, pass, detail) => console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail).slice(0, 500))
const root = path.join(tmpdir(), `mm-combined-fid-${Date.now()}`)
const gen = spawnSync('npm run fixture:demo -- --kind combined --out "' + root + '"', { shell: true, cwd: process.cwd(), encoding: 'utf8', maxBuffer: 1 << 24 })
if (gen.status !== 0) { console.log('FAIL fixture:demo', gen.stderr); process.exit(1) }
const proj = path.join(root, 'projects', 'Demo Combined.montage.json')
const data = JSON.parse(readFileSync(proj, 'utf8'))
log('fixture content', data.media?.length >= 6 && data.music?.tracks?.length >= 4 && data.music?.markers?.length >= 5 && data.arrangement?.texts?.length >= 2, {
  videoClips: data.media?.length, musicTracks: data.music?.tracks?.map((t) => t.name), markers: data.music?.markers?.map((m) => m.name), texts: data.arrangement?.texts?.map((t) => t.name)
})
const dir = path.join(process.cwd(), 'planning', 'reports', 'fidelity')
mkdirSync(dir, { recursive: true })
const app = await startFresh({ port: 9399, data: path.join(root, 'profile'), env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1440x900' } })
try {
  await wait(1500)
  await app.open(proj, { music: true })
  await wait(2500)
  const res = await app.ev(`
    let b = document.querySelector('[data-studio="combined"]')
    if (!b) {
      const t = [...document.querySelectorAll('button')].find((x) => /^(Video|Music|Combined)\\s*▾?$/.test(x.textContent.trim()) && /switch Studio/i.test(x.getAttribute('aria-label') || ''))
      if (t) { t.click(); await new Promise((r) => setTimeout(r, 300)); b = [...document.querySelectorAll('[role^="menuitem"]')].find((x) => /^Combined/.test(x.textContent.trim())) }
    }
    if (!b) return { switched: false }
    b.click()
    await new Promise((r) => setTimeout(r, 800))
    ;[...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Advanced')?.click()
    await new Promise((r) => setTimeout(r, 2500))
    const q = (s) => document.querySelector(s)
    const rect = (s) => { const r = q(s)?.getBoundingClientRect(); return r ? { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) } : null }
    return { switched: true, timeline: rect('[data-testid="combined-timeline"]'), music: rect('[data-testid="combined-music"]'), video: rect('.combined-video'), musicTrackHeaders: document.querySelectorAll('[data-testid="combined-music"] [role="row"], [data-testid="combined-music"] .track-header').length }`)
  log('combined layout', !!res.switched && !!res.music, res)
  const takes = await app.ev(`return { takePanel: !!document.querySelector('[data-testid="take-lanes"]'), markers: document.querySelectorAll('[data-testid^="marker"], .marker, .arr-marker').length, tracks: [...document.querySelectorAll('[data-testid="arr-track-select"]')].map((x) => x.textContent.trim()) }`)
  log('take panel hidden without selection, music tracks present', takes.takePanel === false && takes.tracks.length >= 4, takes)
  const rul = await app.ev(`return { arrRulers: document.querySelectorAll('[data-testid="arr-ruler"]').length, videoRulerDom: document.querySelectorAll('.combined-video [data-testid="tl-ruler"], .combined-video .tl-ruler').length }`)
  log('one ruler in Combined', rul.arrRulers === 1 && rul.videoRulerDom === 0, rul)
  const mix = await app.ev(`
    const t = document.querySelector('.mixer-drawer-toggle')
    if (t && t.getAttribute('aria-expanded') !== 'true') t.click()
    await new Promise((r) => setTimeout(r, 800))
    const strips = [...document.querySelectorAll('.mixer-drawer-strip .mixer-drawer-name')].map((x) => x.textContent.trim())
    const slot = document.querySelector('[data-testid="combined-bar-slot"]')
    return { strips, slotHasHeight: !!slot?.querySelector('[data-testid="arr-height-normal"]'), slotHasZoom: !!slot?.querySelector('[data-testid="arr-bar-zoom-in"]'), cornerTools: document.querySelectorAll('.arr-head-corner .arr-corner-tools').length }`)
  log('combined mixer drawer: song strips + bar controls', mix.strips[0] === 'Song mix' && mix.strips.includes('Video audio') && mix.strips.includes('Master') && mix.slotHasHeight && mix.slotHasZoom && mix.cornerTools === 0, mix)
  const f = path.join(dir, 'combined-fixture-app.png')
  await app.shot(f)
  log('shot combined-fixture-app.png', existsSync(f))
} catch (e) { log('combined fixture shot', false, String(e?.stack ?? e)) }
await app.stop()
process.exit(0)
