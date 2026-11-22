// check: oneoff owner=CF-conform retire-after=never
// Conform to originals: temp Library with reference images, originals folder answered through MM_TEST_PICK_FOLDER.
// match + mismatch/missing report -> apply -> undo. Shots: planning/app/shots/cf-conform-*.png (Quick and Advanced mode).
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/cf-conform-ui.mjs
import fs from 'node:fs'
import path from 'node:path'
import { tmpdir } from 'node:os'

const { startFresh, shotsDir, wait } = await import('./lib/fresh.mjs')

const fails = []
const log = (ok, n, d) => {
  console.log(ok ? 'PASS' : 'FAIL', n, d == null ? '' : JSON.stringify(d).slice(0, 900))
  if (!ok) fails.push(n)
}

// Fixtures under %TEMP% only: 4 distinct PNGs imported by reference, then "moved": a, c reappear in originals (same bytes),
// b has no original, d reappears with different bytes (same name).
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')
const withTail = (s) => Buffer.concat([PNG, Buffer.from(s)])
const root = path.join(tmpdir(), 'mm-qa-fixtures', `cf-conform-${Date.now()}`)
const bytes = { 'a.png': withTail('A'), 'b.png': withTail('B'), 'c.png': withTail('C'), 'd.png': withTail('D') }
let offline = ''
let originals = ''

const toLibrary = `
const homeTab = [...document.querySelectorAll('nav[aria-label="Workspace"] button, .home-tabs button')].find((b) => b.textContent.trim() === 'Library');
if (homeTab) { homeTab.click(); await new Promise((r) => setTimeout(r, 1500)); return 'ok'; }
return 'no-tab';
`
const clickBtn = (re) => `const b = [...document.querySelectorAll('button')].find((x) => ${re}.test(x.textContent || '')); if (!b) return false; b.click(); await new Promise((r) => setTimeout(r, 900)); return true`

async function run(modeName, port, settings) {
  offline = path.join(root, modeName, 'offline')
  originals = path.join(root, modeName, 'originals')
  fs.mkdirSync(offline, { recursive: true })
  fs.mkdirSync(path.join(originals, 'sub'), { recursive: true })
  for (const [n, b] of Object.entries(bytes)) fs.writeFileSync(path.join(offline, n), b)
  const env = { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1366x768', MM_TEST_PICK_FOLDER: originals }
  const app = await startFresh({ port, env, ...(settings ? { initialSettings: settings } : {}) })
  try {
    await wait(1500)
    await app.ev(`await window.api.library.create(); return true`, 60000)
    const files = Object.keys(bytes).map((n) => path.join(offline, n))
    await app.ev(`return await window.api.library.import(${JSON.stringify(files)}, 'reference', null, false, 'keep')`, 60000)
    await wait(2000)
    // Move the offline files: a, c, d appear in originals (d with other bytes), then nothing remains where the Library points.
    fs.writeFileSync(path.join(originals, 'a.png'), bytes['a.png'])
    fs.writeFileSync(path.join(originals, 'c.png'), bytes['c.png'])
    fs.writeFileSync(path.join(originals, 'd.png'), bytes['d.png'])
    fs.writeFileSync(path.join(originals, 'sub', 'c.png'), bytes['c.png']) // a second c.png: must be refused as ambiguous
    for (const n of Object.keys(bytes)) fs.rmSync(path.join(offline, n))
    await app.ev(`await window.api.library.checkMissing(); return true`, 60000)
    log((await app.ev(toLibrary)) === 'ok', `${modeName}-nav-library`)
    await wait(1000)
    log(await app.ev(clickBtn('/Conform to originals/')), `${modeName}-open-dialog`)
    await wait(2500)
    const dom = await app.ev(`return { counts: document.querySelector('[data-testid="conform-counts"]')?.innerText ?? null, rows: [...document.querySelectorAll('[data-testid="conform-rows"] .relink-row')].map((r) => r.innerText.replace(/\\s+/g, ' ')) }`)
    log(!!dom.counts && /2 matched/.test(dom.counts) && /1 ambiguous/.test(dom.counts) && /1 missing/.test(dom.counts), `${modeName}-preview-counts`, dom)
    log(dom.rows.length === 4 && dom.rows.some((r) => /c\.png/.test(r) && /refusing to pick/.test(r)), `${modeName}-ambiguous-row-has-reason`, dom.rows)
    await app.shot(path.join(shotsDir, `cf-conform-preview-${modeName}.png`))
    log(await app.ev(clickBtn('/^Conform 2 items/')), `${modeName}-apply`)
    await wait(1500)
    const after = await app.ev(`const s = await window.api.library.snapshot(); return JSON.stringify(s).includes('originals')`)
    log(after === true, `${modeName}-library-points-at-originals`)
    log(await app.ev(`return [...document.querySelectorAll('button')].some((x) => /Undo conform/.test(x.textContent || ''))`), `${modeName}-undo-button-visible`)
    await app.shot(path.join(shotsDir, `cf-conform-applied-${modeName}.png`))
    log(await app.ev(clickBtn('/Undo conform/')), `${modeName}-undo`)
    const undone = await app.ev(`const s = await window.api.library.snapshot(); return !JSON.stringify(s).includes('originals')`)
    log(undone === true, `${modeName}-undo-restores-locations`)
  } catch (e) {
    console.error('ERROR', modeName, e)
    fails.push(`exception-${modeName}:` + String(e?.message ?? e).slice(0, 200))
  } finally {
    await app.stop()
  }
}

await run('quick', 9541, null)
await run('advanced', 9542, { ui: { mode: 'advanced' } })

console.log(fails.length ? `FAIL ${fails.length}` : 'ALL PASS', fails.join('; '))
process.exit(fails.length ? 1 : 0)
