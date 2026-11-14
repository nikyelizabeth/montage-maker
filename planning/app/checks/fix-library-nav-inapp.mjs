// check: oneoff owner=fix-library-nav-inapp retire-after=never
// FIX-library-nav-inapp-check (1.6.9): in-app click-through of the page selector and studio switch, and the Library folder restart check.
// Run after `npm run build`:  powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/fix-library-nav-inapp.mjs
// 1. From Home (New project) and from Library, Browser, Split, Convert and Jobs (page picked through the page selector in the studio bar),
//    click each studio (Video, Music if offered, Music Video). Pass = the page selector reads "Montage" (the editor) afterwards.
// 2. Library folder: the folder is written into the isolated settings.json (the app's own file; the native folder dialog cannot be
//    clicked by a script), the app is stopped and started again: the Library root must still be that folder.
// 3. Screenshots of the page selector open on Library, and of Home.
import path from 'node:path'
import { mkdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'

const out = { results: [], shots: [], fails: [], notes: [] }
const log = (ok, label, detail) => {
  out.results.push({ label, ok, detail })
  console.log(ok ? 'PASS' : 'FAIL', label, detail === undefined ? '' : JSON.stringify(detail))
  if (!ok) out.fails.push(label)
  return ok
}

const clickText = (sel, text) => `const el = [...document.querySelectorAll(${JSON.stringify(sel)})].find((b) => b.textContent.trim().startsWith(${JSON.stringify(text)})); if (!el) return false; el.click(); await new Promise((r) => setTimeout(r, 900)); return true`
const probe = `
const title = document.querySelector('[aria-label^="Page:"]')?.getAttribute('aria-label') ?? null;
const radios = [...document.querySelectorAll('[data-studio]')].map((b) => b.dataset.studio + (b.getAttribute('aria-checked') === 'true' ? '*' : ''));
const bar = document.querySelector('[data-testid="studio-bar"]')?.dataset.studio ?? null;
const musicTabs = [...document.querySelectorAll('[data-testid^="music-view-"]')].length;
const menuSwitch = document.querySelector('[aria-label$="(switch Studio)"]')?.getAttribute('aria-label') ?? null;
return { title, radios, bar, musicTabs, menuSwitch, home: !!document.querySelector('.home-tabs'), theme: document.documentElement.getAttribute('data-theme'), daw: document.documentElement.dataset.daw ?? null };`

const app = await startFresh({ port: 9480 })
const dataDir = app.data
try {
  await wait(2000)
  // Start: Home. Home has no studio switch, so a project is created (New) and the studios are tried from the editor.
  const st0 = await app.ev(probe)
  log(!!st0.home, 'home shown at start', st0)
  await app.ev(clickText('button', 'New'))
  await wait(800)
  const first = await app.ev(probe)
  out.notes.push(`theme=${first.theme}; studios offered=${first.radios.join(',')}`)

  const studioSteps = ['video', 'music', 'combined']
  // Radio buttons in the editor header; on other pages the same switch is a menu ("<Studio> (switch Studio)").
  const STUDIO_MENU = { video: 'Video Studio', music: 'Music Studio', combined: 'Music Video' }
  const pickStudio = async (id) => {
    if (await app.ev(`const el = document.querySelector('[data-studio="${id}"]'); if (!el) return false; el.click(); await new Promise((r) => setTimeout(r, 900)); return true`)) return true
    await app.ev(`const el = document.querySelector('[aria-label$="(switch Studio)"]'); if (!el) return false; el.click(); await new Promise((r) => setTimeout(r, 500)); return true`)
    return app.ev(clickText('[role^="menuitem"]', STUDIO_MENU[id]))
  }
  const currentStudio = (p) => {
    const r = p.radios.find((x) => x.endsWith('*'))
    if (r) return r.replace('*', '')
    const m = p.menuSwitch ?? ''
    return m.startsWith('Music Video') ? 'combined' : m.startsWith('Music') ? 'music' : m.startsWith('Video') ? 'video' : null
  }
  const openPageMenu = () => app.ev(`const el = document.querySelector('[aria-label^="Page:"]'); if (!el) return false; el.click(); await new Promise((r) => setTimeout(r, 500)); return true`)
  // The page selector lives in the Video/Music Video studio bar; the Music studio bar has its own tabs, so go back to Video first.
  const goPage = async (label) => {
    if (!(await openPageMenu())) { await pickStudio('video'); if (!(await openPageMenu())) return false }
    // Exact text, inside the open page menu only ("Browser" also names a menu-bar menu, and Split is "Split / Trim").
    return app.ev(`const el = [...document.querySelectorAll('[role="menuitemradio"]')].find((b) => b.textContent.trim().replace(/^●/, '') === ${JSON.stringify(label)}); if (!el) return false; el.click(); await new Promise((r) => setTimeout(r, 900)); return true`)
  }

  const runStudios = async (pageLabel) => {
    for (const s of studioSteps) {
      if (!(await pickStudio(s))) {
        if (s === 'music') { out.notes.push(`${pageLabel}: music studio not offered in the studio switch (musicStudio flag off)`); continue }
        log(false, `${pageLabel}: studio ${s} clickable`, await app.ev(probe))
        continue
      }
      const p = await app.ev(probe)
      // The pill names the studio in an editor ("Page: Video studio", "Page: Music Video studio"; was "Page: Montage").
      const editor = /^Page: (Montage|.*studio\b)/.test(p.title ?? '') || p.musicTabs > 0
      const cur = currentStudio(p)
      log(editor && cur === s, `from ${pageLabel} -> ${s}`, { title: p.title, current: cur, musicTabs: p.musicTabs })
    }
  }

  await runStudios('Home (new project)')
  // Page labels from the shared page list (src/shared/pageDestinations.ts; "Split / Trim" is now "Split").
  for (const page of ['Library', 'Browser', 'Split', 'Convert', 'Jobs']) {
    const label = page.split(' ')[0]
    const went = await goPage(page)
    const p = await app.ev(probe)
    if (!went || !(p.title ?? '').includes(label)) { log(false, `page ${label} reached`, p); continue }
    log(true, `page ${label} reached`, { title: p.title })
    await runStudios(label)
  }
  // Page selector open on Library (mirage), screenshot.
  await goPage('Library')
  await openPageMenu()
  const shotLib = path.join(shotsDir, 'fix-library-nav-page-selector-library-mirage.png')
  await app.shot(shotLib)
  out.shots.push(shotLib)
  await app.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await new Promise((r) => setTimeout(r, 300)); return true`)

  // Checkpoint 2: a library folder kept in settings.json survives a restart.
  const picked = path.join(app.work, 'Picked Library')
  mkdirSync(picked, { recursive: true })
  await app.stop()
  await wait(2500)
  const settingsFile = path.join(dataDir, 'settings.json')
  if (!existsSync(settingsFile)) throw new Error(`settings.json not found in ${dataDir}`)
  const settings = JSON.parse(readFileSync(settingsFile, 'utf8').replace(/^﻿/, ''))
  settings.libraryDir = picked
  writeFileSync(settingsFile, JSON.stringify(settings, null, 2))

  const app2 = await startFresh({ port: 9482, data: dataDir })
  await wait(1500)
  const snap2 = await app2.ev(`await window.api.library.create(); await new Promise((r) => setTimeout(r, 800)); const s = await window.api.library.snapshot(); return { root: s.root, rootMissing: !!s.rootMissing }`, 60000)
  log(snap2.root === picked && !snap2.rootMissing, 'library root = chosen folder (start 1)', { root: snap2.root, picked })
  await app2.stop()
  await wait(2500)

  const app3 = await startFresh({ port: 9484, data: dataDir })
  await wait(1500)
  const snap3 = await app3.ev(`const s = await window.api.library.snapshot(); return { root: s.root, rootMissing: !!s.rootMissing }`, 60000)
  log(snap3.root === picked && !snap3.rootMissing, 'library root = chosen folder after restart (start 2)', { root: snap3.root, picked })
  // Home screenshot (Home has no page selector: its page tabs are the selector there).
  let here = await app3.ev(probe)
  if (!here.home) {
    await app3.ev(`const el = document.querySelector('[aria-label^="Page:"]'); if (!el) return false; el.click(); await new Promise((r) => setTimeout(r, 500)); return true`)
    await app3.ev(clickText('[role^="menuitem"]', 'Home'))
    here = await app3.ev(probe)
  }
  log(!!here.home, 'Home reached after restart', { home: here.home })
  const shotHome = path.join(shotsDir, 'fix-library-nav-home-mirage.png')
  await app3.shot(shotHome)
  out.shots.push(shotHome)
  await app3.stop()
} catch (e) {
  out.fails.push(`exception: ${String(e)}`)
  console.log('EXCEPTION', String(e))
  await app.stop()
}
console.log(JSON.stringify({ notes: out.notes, shots: out.shots }))
console.log(out.fails.length ? `FAILED: ${out.fails.join('; ')}` : 'ALL PASS')
process.exit(out.fails.length ? 1 : 0)
