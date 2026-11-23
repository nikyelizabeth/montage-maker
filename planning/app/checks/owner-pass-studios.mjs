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
    // built now: makeProject needs the base project, which only opens from the start state
    const one = await app.makeProject({
      name: 'owner-pass-one',
      resolution: '1280x720',
      fps: 30,
      sceneLength: 2,
      panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }]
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
    // F1: the fixture is a hand-edited timeline whose recipe changed, so the banner is correct here; after Rebuild (fresh) it must be gone.
    const banner = () => app.ev(`return [...document.querySelectorAll('button.warn-text')].some((b) => /Library or settings changed/.test(b.textContent))`)
    o.bannerEditedFixture = await banner()
    await shootAll('video-quick-edited-banner')
    if (await clickText('button.warn-text', '⚠ Library or settings changed · Rebuild…')) {
      await clickText('.tl-confirm button.danger', 'Rebuild')
      await wait(1500)
    }
    o.bannerFresh = await banner()
    // F3: step 2 (duration value + unit on one row), then the Preview step
    o.step2 = await click('.steps button:nth-child(2)')
    await wait(500)
    await shootAll('video-quick-step2')
    o.step2Row = await app.ev(`const f = [...document.querySelectorAll('.quick-pane .field')].filter((e) => /duration|length/i.test(e.textContent)).map((e) => { const r = [...e.querySelectorAll('input,select')].map((i) => Math.round(i.getBoundingClientRect().top)); return { text: e.textContent.trim().slice(0, 40), tops: r } }); return f`)
    await click('.steps button:nth-child(1)')
    await shootAll('video-quick')
    o.advanced = await clickText('[role="radio"], button', 'Advanced')
    await wait(600)
    await shootAll('video-advanced')

    // Music Video
    o.musicVideo = await studio('combined')
    await wait(1200)
    await shootAll('music-video')

    // F4: a project with ONE media item: Quick Preview step (after the 2-item shots; the Documents screens do not depend on the project)
    await studio('video')
    await wait(1000)
    await app.open(one)
    await wait(2500)
    await clickText('[role="radio"], button', 'Quick')
    await wait(600)
    o.onePreview = await app.ev(`const b = [...document.querySelectorAll('.steps button')].find((x) => /Preview/.test(x.textContent)); if (!b) return false; b.click(); await new Promise((r) => setTimeout(r, 700)); return true`)
    await shootAll('video-quick-one-item-preview')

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
    // F3: Documents with Tools open (pressed toggles); F2: selected list item + tab in every shot theme
    o.toolsOpen = await app.ev(`const d = document.querySelector('[data-testid="documents-tools"]'); if (!d) return false; d.open = true; await new Promise((r) => setTimeout(r, 400)); return true`)
    await shootAll('documents-tools-open')
  } catch (e) {
    o.error = String(e)
  } finally {
    out[size] = o
    await app.stop()
  }
}
console.log(JSON.stringify(out, null, 1))
