// UX-export-normal-and-advanced-build checkpoint 4: real app, isolated data. Opens the export window from the Video,
// Music and Music Video studios and shoots Normal + Advanced in all 7 themes. Asserts: the Normal|Advanced switch sits
// in the same header place in both views; the window keeps a top/bottom margin inside the window (SIGNOFF note c) with
// the footer visible; Video lists "Audio only" as a reason line, never a card; no not-built control is rendered.
// Shots: planning/app/shots/ux-export-<studio>-<view>-<theme>-<size>.png (READ them).
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-export-normal-advanced.mjs [1366x768|1920x1080]   (after `npm run build`)
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'
await import('../../../test/ts-hooks.mjs')
const { starterMusicSection } = await import('../../../src/shared/music/starter.ts')
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const size = process.argv[2] ?? '1366x768'
const themesArg = process.argv[3] ?? 'all'
const THEMES = [
  { id: 'mirage', skin: 'mirage', theme: 'dark' },
  { id: 'studio', skin: 'studio', theme: 'dark' },
  { id: 'hardware', skin: 'hardware', theme: 'dark' },
  { id: 'light', skin: 'mirage', theme: 'light' },
  { id: 'gray', skin: 'gray', theme: 'dark' },
  { id: 'pink', skin: 'pink', theme: 'dark' },
  { id: 'hc', skin: 'mirage', theme: 'dark', contrast: 'high' }
].filter((t) => themesArg === 'all' || themesArg.split(',').includes(t.id))

const scratch = mkdtempSync(path.join(os.tmpdir(), 'mm-uxexport-'))
const results = []
const check = (name, pass, detail) => {
  results.push({ name, pass: !!pass, detail })
  console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? ''))
}
const shots = []

const app = await startFresh({ port: 9512, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size } })
const look = (t) =>
  app.ev(`const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.theme)}; ${t.contrast ? `r.dataset.contrast = 'high'` : `delete r.dataset.contrast`}; await new Promise((x) => setTimeout(x, 400)); return true`)
const view = (v) => app.ev(`const b = document.querySelector('[data-testid="export-view-${v}"]'); b?.click(); await new Promise((r) => setTimeout(r, 350)); return !!b`)
const geometry = () =>
  app.ev(`
    const d = document.querySelector('.ui-dialog.export-window'); if (!d) return null
    const r = d.getBoundingClientRect(); const sw = d.querySelector('.export-view-switch')?.getBoundingClientRect()
    const foot = d.querySelector('.ui-dialog-actions')?.getBoundingClientRect()
    const bar = document.querySelector('.studio-bar, [data-testid="studio-bar"]')?.getBoundingClientRect()
    return { top: r.top, bottom: r.bottom, left: r.left, width: r.width, vh: innerHeight, vw: innerWidth, switchX: sw ? Math.round(sw.left - r.left) : null, switchY: sw ? Math.round(sw.top - r.top) : null, footBottom: foot?.bottom ?? null, barBottom: bar?.bottom ?? null,
      cards: [...d.querySelectorAll('.ui-choice-card')].map((c) => c.getAttribute('data-testid')),
      notOffered: d.querySelector('[data-testid="export-not-offered"]')?.textContent ?? '',
      notBuilt: d.querySelectorAll('.notbuilt, [data-notbuilt]').length,
      nav: [...d.querySelectorAll('.export-adv-nav button')].map((b) => b.textContent.replace('!', '').trim()) }`)

async function shootStudio(studio, open) {
  const opened = await open()
  check(`${studio}: export window opens`, opened, { opened })
  if (!opened) return
  const g = { normal: null, advanced: null }
  for (const v of ['normal', 'advanced']) {
    await view(v)
    g[v] = await geometry()
    for (const t of THEMES) {
      await look(t)
      const f = path.join(shotsDir, `ux-export-${studio}-${v}-${t.id}-${size}.png`)
      await app.shot(f)
      shots.push(f)
    }
    await look(THEMES[0])
  }
  const n = g.normal, a = g.advanced
  check(`${studio}: switch in the same header place in both views`, n && a && n.switchX === a.switchX && n.switchY === a.switchY, { normal: [n?.switchX, n?.switchY], advanced: [a?.switchX, a?.switchY] })
  for (const [v, x] of Object.entries(g)) {
    check(`${studio}/${v}: window keeps a margin inside the app window, footer visible`, x && x.top >= 16 && x.bottom <= x.vh - 16 && x.footBottom !== null && x.footBottom <= x.vh, x && { top: x.top, bottom: x.bottom, vh: x.vh, footBottom: x.footBottom })
    check(`${studio}/${v}: no not-built control rendered`, x && x.notBuilt === 0, x?.notBuilt)
  }
  if (studio === 'video') {
    check('video/normal: Audio only is a reason line, not a card', n && !n.cards.includes('export-goal-audio') && /Audio only/.test(n.notOffered), { cards: n?.cards, notOffered: n?.notOffered })
    check('video/advanced: sections listed (Captions and chapters, Metadata hidden)', a && !a.nav.includes('Captions and chapters') && !a.nav.includes('Metadata') && a.nav.includes('Format and encoder'), a?.nav)
  }
  if (studio === 'music') check('music/normal: Audio only / Stems / Mix cards', n && ['export-goal-audio', 'export-goal-stems', 'export-goal-mix'].every((c) => n.cards.includes(c)), n?.cards)
  if (studio === 'combined') check('combined/normal: video and sound goals together', n && n.cards.includes('export-goal-share') && n.cards.includes('export-goal-mix'), n?.cards)
  await app.ev(`const b = [...document.querySelectorAll('.ui-dialog-actions button')].find((e) => e.textContent.trim() === 'Cancel'); b?.click(); await new Promise((r) => setTimeout(r, 400)); return true`)
}

const switchStudio = (name) =>
  app.ev(`document.querySelector('.studio-pill')?.click(); await new Promise((r) => setTimeout(r, 400));
    const b = [...document.querySelectorAll('[role^="menuitem"]')].find((i) => new RegExp('^${name}( Studio)?$').test(i.textContent.trim()));
    for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) b?.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 }));
    await new Promise((r) => setTimeout(r, 1200));
    // The pill menu stays open when the current studio is picked again: close it so it is not in the shots.
    if (document.querySelector('[role^="menuitem"]')) { document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await new Promise((r) => setTimeout(r, 300)) }
    return !!b`)
const openVideoExport = () =>
  app.ev(`const b = document.querySelector('.studio-export-btn') ?? [...document.querySelectorAll('button')].find((x) => /^Export( video)?$/.test(x.textContent.trim())); b?.click();
    for (let i = 0; i < 20 && !document.querySelector('.ui-dialog.export-window'); i++) await new Promise((r) => setTimeout(r, 200));
    return !!document.querySelector('.ui-dialog.export-window')`)

try {
  await wait(1500)
  const made = await app.makeProject({ name: 'Sunset Session', resolution: '1920x1080', fps: 30, sceneLength: 2, panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  const project = JSON.parse(readFileSync(made, 'utf8'))
  const start = starterMusicSection({})
  const note = (i) => ({ id: `n${i}`, tick: i * 480, duration: 440, channel: 0, pitch: 60 + (i % 5), velocity: 96 })
  project.music = { ...start, tracks: [...start.tracks, { id: 'inst1', type: 'midi', name: 'Lead', gainDb: 0, pan: 0, mute: false, solo: false }], midi: { formatVersion: 1, clips: [{ id: 'c1', trackId: 'inst1', startTick: 0, lengthTicks: 3840, events: [], notes: [0, 1, 2, 3, 4, 5, 6, 7].map(note) }] } }
  const file = path.join(scratch, 'sunset.montage.json')
  writeFileSync(file, JSON.stringify(project))
  await app.open(file, { music: true })
  await wait(1500)

  await switchStudio('Video')
  await shootStudio('video', openVideoExport)

  await switchStudio('Music')
  await shootStudio('music', () =>
    app.ev(`document.querySelector('[data-testid="export-mix-btn"]')?.click(); for (let i = 0; i < 20 && !document.querySelector('[data-testid="render-mix-dialog"]'); i++) await new Promise((r) => setTimeout(r, 200)); return !!document.querySelector('[data-testid="render-mix-dialog"]')`)
  )

  await switchStudio('Music Video')
  await shootStudio('combined', openVideoExport)
} catch (e) {
  check('script error', false, String(e?.stack ?? e))
} finally {
  await app.stop()
  console.log(JSON.stringify({ size, shots: shots.length, pass: results.every((r) => r.pass) }))
  process.exit(results.every((r) => r.pass) ? 0 : 1)
}
