// check: oneoff owner=FIX-ui-owner-pass-studios-repro2 retire-after=none
// Documents, Video Quick, Video Advanced, Music Video (+ a 2-panel project with ONE media item) in Mirage and Light, per window size.
// Shots: planning/app/shots/owner-pass-<screen>-<theme>-<size>.png. Isolated data (lib/fresh.mjs).
// Run after `npm run build`: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/owner-pass-studios.mjs [sizes comma list]
import path from 'node:path'
import { readFileSync, writeFileSync } from 'node:fs'
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'

const sizes = (process.argv[2] ?? '1366x768,2560x1440,5120x1440').split(',')
const THEMES = [
  { id: 'mirage', skin: 'mirage', theme: 'dark' },
  { id: 'light', skin: 'mirage', theme: 'light' }
]
const out = {}
let port = 9561
for (const size of sizes) {
  const app = await startFresh({ port: port++, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size } })
  const o = {}
  const click = (sel) => app.ev(`const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return false; e.click(); await new Promise((r) => setTimeout(r, 500)); return true`)
  const clickText = (sel, text) =>
    app.ev(`const e = [...document.querySelectorAll(${JSON.stringify(sel)})].find((b) => b.textContent.trim() === ${JSON.stringify(text)}); if (!e) return false; e.click(); await new Promise((r) => setTimeout(r, 500)); return true`)
  const setTheme = (t) =>
    app.ev(`const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.theme)}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 500)); return true`)
  const shootAll = async (screen) => {
    for (const t of THEMES) {
      await setTheme(t)
      await app.shot(path.join(shotsDir, `owner-pass-${screen}-${t.id}-${size}.png`))
    }
  }
  const studio = async (id) => {
    if (await click(`[data-studio="${id}"]`)) return true
    if (!(await click('[aria-label^="Page:"]'))) return false
    const label = { video: 'Video Studio', music: 'Music Studio', combined: 'Music Video' }[id]
    return app.ev(`const el = [...document.querySelectorAll('[role^="menuitem"]')].find((b) => b.textContent.trim().replace(/^●\\s*/, '').startsWith(${JSON.stringify(label)})); if (!el) return false; el.click(); await new Promise((r) => setTimeout(r, 900)); return true`)
  }
  try {
    await wait(1500)
    // default song from a new music project, reused for the Music Video project
    await click('[data-hub="new-music"]')
    await wait(500)
    await click('[data-testid="nm-create"]')
    await wait(2200)
    await studio('video')
    await wait(1200)
    const music = await app.ev(`for (let i = 0; i < 100; i++) { const s = (await window.api.getSession())?.project?.music ?? window.__mmPreview?.project?.music; if (s) return JSON.parse(JSON.stringify(s)); await new Promise((r) => setTimeout(r, 50)) } return null`, 15000)
    const file = await app.makeProject({
      name: 'owner-pass',
      resolution: '1280x720',
      fps: 30,
      sceneLength: 2,
      panels: [
        { rect: { x: 0, y: 0, w: 0.6, h: 0.6 }, media: 'images/photo01.png' },
        { rect: { x: 0.4, y: 0.4, w: 0.6, h: 0.6 }, media: 'images/photo02.png' }
      ]
    })
    if (music) {
      const proj = JSON.parse(readFileSync(file, 'utf8'))
      proj.music = music
      writeFileSync(file, JSON.stringify(proj))
    }
    await app.open(file, music ? { music: true } : undefined)
    await wait(2500)

    // Video Quick / Advanced
    await studio('video')
    await wait(1000)
    o.quick = await clickText('[role="radio"], button', 'Quick')
    await wait(600)
    await shootAll('video-quick')
    o.advanced = await clickText('[role="radio"], button', 'Advanced')
    await wait(600)
    await shootAll('video-advanced')

    // Music Video
    o.musicVideo = await studio('combined')
    await wait(1200)
    await shootAll('music-video')

    // Documents (View > Documents), then create a text document: the confirmation must show as a toast, not inside the workspace
    o.documents = await app.ev(`
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
      const top = [...document.querySelectorAll('[role="menubar"] [role="menuitem"]')].find((e) => e.textContent.trim().replace(/\\s+/g, ' ').startsWith('View'))
      if (!top) return { ok: false, why: 'no-view' }
      top.click(); await sleep(400)
      const item = [...document.querySelectorAll('[role="menu"] [role^="menuitem"]')].find((e) => /^Documents$/i.test(e.textContent.trim().replace(/\\s+/g, ' ')))
      if (!item) return { ok: false, why: 'no-documents-row' }
      item.click(); await sleep(800)
      return { ok: !!document.querySelector('[data-testid="documents-workspace"]') }`, 20000)
    await shootAll('documents')
    o.created = await app.ev(`
      const b = document.querySelector('[data-testid="documents-new-txt"]')
      if (!b) return { ok: false, why: 'no-new-text-button' }
      b.click(); await new Promise((r) => setTimeout(r, 900))
      return { ok: true, inWorkspace: document.querySelector('[data-testid="documents-status"]')?.textContent ?? null }`, 15000)
    await app.shot(path.join(shotsDir, `owner-pass-documents-created-mirage-${size}.png`))
  } catch (e) {
    o.error = String(e)
  } finally {
    out[size] = o
    await app.stop()
  }
}
console.log(JSON.stringify(out, null, 1))
