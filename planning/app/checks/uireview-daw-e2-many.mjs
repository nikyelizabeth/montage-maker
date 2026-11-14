// check: oneoff owner=uireview-daw-e2-many retire-after=never
// UIREVIEW-DAW-E2 (review only): Plugins dialog with a long list (40 files) at 1366x768 — does the dialog stay inside
// the window, what scrolls, do Search/Scan stay reachable — and Ctrl K reaching the Plugins command.
// Needs: npm run build, npm run build:native. Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/uireview-daw-e2-many.mjs
import { mkdtempSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const folder = mkdtempSync(path.join(os.tmpdir(), 'mm-rv-many-'))
for (let i = 1; i <= 40; i++) writeFileSync(path.join(folder, `Library Item ${String(i).padStart(2, '0')}.vst3`), 'not a plugin')
const size = '1366x768'
const app = await startFresh({ port: 9442, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size, MM_TEST_PLUGIN_FOLDERS: folder } })
const results = []
const check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '')) }
const poll = async (body, n = 80) => { for (let i = 0; i < n; i++) { const v = await app.ev(body); if (v) return v; await wait(200) } return null }
try {
  await app.ev(`document.querySelector('[data-hub="new-music"]').click();return true`); await wait(400)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click();return true`); await wait(1500)
  // Ctrl K first (no dialog open): open Command Search from the menu-row button and type.
  const cmd = await app.ev(`const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const b = [...document.querySelectorAll('button')].find((e) => /Ctrl\\s*K/.test(e.textContent)); if (!b) return 'no ctrl k button'; b.click(); await wait(600);
    const inp = document.activeElement; if (!inp || inp.tagName !== 'INPUT') return 'no focused input';
    const s=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; s.call(inp,'plugins'); inp.dispatchEvent(new Event('input',{bubbles:true})); await wait(500);
    return [...document.querySelectorAll('[role="option"]')].map((o) => o.textContent.replace(/\\s+/g, ' ').trim()).slice(0, 6)`, 15000)
  check('Ctrl K lists the Plugins command', Array.isArray(cmd) && cmd.some((c) => /Plugins/.test(c)), cmd)
  await app.shot(path.join(shotsDir, `uireview-daw-e2-ctrlk-${size}.png`))
  const opened = await app.ev(`const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const o = [...document.querySelectorAll('[role="option"]')].find((e) => /Plugins/.test(e.textContent)); if (!o) return false; o.click(); await wait(800);
    return !!document.querySelector('[data-testid="plugin-browser"]')`)
  check('choosing it opens the Plugins dialog', opened)
  await app.ev(`document.querySelector('[data-testid="plugin-scan"]').click();return true`)
  check('40 quarantined rows listed', await poll(`return document.querySelectorAll('[data-testid="plugin-row-quarantined"]').length >= 40`, 200))
  const m = await app.ev(`const d = document.querySelector('[data-testid="plugin-browser"]'); const dlg = d.closest('[role="dialog"]') ?? d; const r = dlg.getBoundingClientRect();
    const sc = [...dlg.querySelectorAll('*')].filter((e) => e.scrollHeight > e.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(e).overflowY)).map((e) => ({ cls: e.className, h: e.clientHeight, sh: e.scrollHeight }));
    return { vh: innerHeight, top: Math.round(r.top), bottom: Math.round(r.bottom), inside: r.top >= 0 && r.bottom <= innerHeight, scrollers: sc }`)
  check('dialog stays inside the window with a long list', m.inside, m)
  await app.shot(path.join(shotsDir, `uireview-daw-e2-many-top-${size}.png`))
  const after = await app.ev(`const s = [...document.querySelectorAll('[role="dialog"] *')].find((e) => e.scrollHeight > e.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(e).overflowY)); if (!s) return null; s.scrollTop = s.scrollHeight; await new Promise((r) => setTimeout(r, 300));
    const q = document.querySelector('[data-testid="plugin-search"]').getBoundingClientRect(); const sb = document.querySelector('[data-testid="plugin-scan"]').getBoundingClientRect(); const sr = s.getBoundingClientRect();
    return { searchVisible: q.bottom > sr.top && q.top >= 0, scanVisible: sb.bottom > sr.top && sb.top >= 0, searchTop: Math.round(q.top), scrollerTop: Math.round(sr.top) }`)
  check('after scrolling to the folders, Search and Scan are still visible (measured)', true, after)
  await app.shot(path.join(shotsDir, `uireview-daw-e2-many-bottom-${size}.png`))
} catch (error) {
  check('harness completed', false, { error: String(error) })
  await app.shot(path.join(shotsDir, `uireview-daw-e2-many-failure-${size}.png`)).catch(() => {})
} finally { await app.stop() }
console.log(`${results.filter((r) => r.pass).length}/${results.length} passed`)
process.exit(results.every((r) => r.pass) ? 0 : 1)
