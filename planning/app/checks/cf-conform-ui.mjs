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

// FIX-CF-conform-review (M1/M2): honest states + themes. Fixtures are temp WAVs (duration known to the probe) so a
// same-name original of a different length gives a real "mismatch" row; no product change, no source media touched.
const wav = (sec) => {
  const rate = 8000
  const n = rate * sec
  const h = Buffer.alloc(44)
  h.write('RIFF', 0); h.writeUInt32LE(36 + n * 2, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16)
  h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 2, 28)
  h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(n * 2, 40)
  return Buffer.concat([h, Buffer.alloc(n * 2)])
}
const SKINS = { mirage: ['mirage', 'dark', null], light: ['light', 'light', null], hc: ['mirage', 'dark', 'high'] }
const setSkin = (k) => {
  const [skin, theme, contrast] = SKINS[k]
  return `const r = document.documentElement; r.dataset.skin = ${JSON.stringify(skin)}; r.dataset.theme = ${JSON.stringify(theme)}; ${contrast ? `r.dataset.contrast = ${JSON.stringify(contrast)}` : 'delete r.dataset.contrast'}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 500)); return true`
}
const dlgShot = async (app, name) => {
  const box = await app.ev(`const d = document.querySelector('[role="dialog"]'); if (!d) return null; const r = d.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }`)
  await app.shot(path.join(shotsDir, name))
  return box
}

async function states(modeName, skin, port, settings) {
  const tag = `${modeName}-${skin}`
  const base = path.join(root, `states-${tag}`)
  const off = path.join(base, 'offline')
  const orig = path.join(base, 'originals')
  const empty = path.join(base, 'empty')
  for (const d of [off, orig, empty]) fs.mkdirSync(d, { recursive: true })
  fs.writeFileSync(path.join(off, 'take1.wav'), wav(1))
  fs.writeFileSync(path.join(off, 'take2.wav'), wav(2))
  const env = { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1366x768', MM_TEST_PICK_FOLDER: orig }
  const app = await startFresh({ port, env, ...(settings ? { initialSettings: settings } : {}) })
  try {
    await wait(1500)
    await app.ev(`await window.api.library.create(); return true`, 60000)
    await app.ev(`return await window.api.library.import(${JSON.stringify([path.join(off, 'take1.wav'), path.join(off, 'take2.wav')])}, 'reference', null, false, 'keep')`, 60000)
    await wait(2000)
    fs.writeFileSync(path.join(orig, 'take1.wav'), wav(5)) // same name, different length -> mismatch
    fs.writeFileSync(path.join(orig, 'take2.wav'), wav(2)) // matches
    for (const n of ['take1.wav', 'take2.wav']) fs.rmSync(path.join(off, n))
    await app.ev(`await window.api.library.checkMissing(); return true`, 60000)
    await app.ev(setSkin(skin))
    log((await app.ev(toLibrary)) === 'ok', `${tag}-nav-library`)
    await app.ev(setSkin(skin))
    await wait(800)
    // (a) mismatch reasons
    log(await app.ev(clickBtn('/Conform to originals/')), `${tag}-open-dialog`)
    await wait(2500)
    const dom = await app.ev(`return { counts: document.querySelector('[data-testid="conform-counts"]')?.innerText ?? null, rows: [...document.querySelectorAll('[data-testid="conform-rows"] .relink-row')].map((r) => r.innerText.replace(/\\s+/g, ' ')), primaryDisabled: [...document.querySelectorAll('[role="dialog"] button')].find((b) => /^Conform \\d/.test(b.textContent || ''))?.disabled }`)
    log(!!dom.counts && /1 mismatched/.test(dom.counts) && /1 matched/.test(dom.counts), `${tag}-mismatch-counts`, dom)
    log(dom.rows.some((r) => /take1/.test(r) && /length differs/.test(r) && /mismatch/.test(r)), `${tag}-mismatch-row-has-reason`, dom.rows)
    await dlgShot(app, `cf-conform-mismatch-${tag}.png`)
    if (skin === 'mirage') {
      // (c) apply error: a second scan makes this dialog's token stale; the real refusal must show in a role="alert".
      await app.ev(`await window.api.library.conformPreview([], ${JSON.stringify(orig)}); return true`, 60000)
      log(await app.ev(clickBtn('/^Conform 1 item/')), `${tag}-apply-stale`)
      await wait(1200)
      const err = await app.ev(`return document.querySelector('[role="dialog"] [role="alert"]')?.innerText ?? null`)
      log(!!err && /out of date/.test(err), `${tag}-apply-error-alert`, err)
      await dlgShot(app, `cf-conform-error-${tag}.png`)
    }
    await app.ev(`const b = [...document.querySelectorAll('[role="dialog"] button')].find((x) => /^Cancel/.test(x.textContent || '')); b?.click(); await new Promise((r) => setTimeout(r, 600)); return true`)
    // (b) empty: an originals folder with nothing in it -> nothing matched, primary disabled
  } catch (e) {
    console.error('ERROR', tag, e)
    fails.push(`exception-${tag}:` + String(e?.message ?? e).slice(0, 200))
  } finally {
    await app.stop()
  }
  // empty folder run (separate launch so MM_TEST_PICK_FOLDER points at the empty folder)
  if (skin === 'mirage' || skin === 'light') {
    const env2 = { ...env, MM_TEST_PICK_FOLDER: empty }
    fs.writeFileSync(path.join(off, 'take1.wav'), wav(1))
    const app2 = await startFresh({ port: port + 50, env: env2, ...(settings ? { initialSettings: settings } : {}) })
    try {
      await wait(1500)
      await app2.ev(`await window.api.library.create(); return true`, 60000)
      await app2.ev(`return await window.api.library.import(${JSON.stringify([path.join(off, 'take1.wav')])}, 'reference', null, false, 'keep')`, 60000)
      await wait(2000)
      fs.rmSync(path.join(off, 'take1.wav'))
      await app2.ev(`await window.api.library.checkMissing(); return true`, 60000)
      await app2.ev(setSkin(skin))
      await app2.ev(toLibrary)
      await app2.ev(setSkin(skin))
      await wait(800)
      await app2.ev(clickBtn('/Conform to originals/'))
      await wait(2500)
      const d2 = await app2.ev(`const p = [...document.querySelectorAll('[role="dialog"] button')].find((b) => /^Conform \\d/.test(b.textContent || '')); return { counts: document.querySelector('[data-testid="conform-counts"]')?.innerText ?? null, primaryDisabled: p?.disabled, title: p?.title }`)
      log(!!d2.counts && /0 matched/.test(d2.counts) && d2.primaryDisabled === true, `${tag}-empty-primary-disabled`, d2)
      await dlgShot(app2, `cf-conform-empty-${tag}.png`)
    } catch (e) {
      console.error('ERROR', tag, 'empty', e)
      fails.push(`exception-${tag}-empty:` + String(e?.message ?? e).slice(0, 200))
    } finally {
      await app2.stop()
    }
  }
}

await run('quick', 9541, null)
await run('advanced', 9542, { ui: { mode: 'advanced' } })
let p = 9560
for (const mode of [['quick', null], ['advanced', { ui: { mode: 'advanced' } }]]) {
  for (const skin of ['mirage', 'light', 'hc']) {
    await states(mode[0], skin, p, mode[1])
    p += 1
  }
}

console.log(fails.length ? `FAIL ${fails.length}` : 'ALL PASS', fails.join('; '))
process.exit(fails.length ? 1 : 0)
