// check: oneoff owner=R14-exchange-ui retire-after=never
// R14-exchange-ui cp2/cp4. Run with:
//   powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/exchange-ui.mjs <theme> [dpr] [WxH]
// theme: mirage | studio | hardware | light | gray | pink | hc. Real app, Music Studio on, a song with two MIDI instrument tracks
// (Lead, Bass). 1. Ctrl K "Save exchange package…" -> dialog (shot) -> Save package… (folder answered by MM_TEST_EXCHANGE_SAVE)
// -> two stems rendered by the real engine + two .mid files -> result dialog (shot); the folder is read back.
// 2. Ctrl K "Open exchange package…" (MM_TEST_EXCHANGE_OPEN = that folder) -> result dialog (shot) -> 4 new tracks, one undo step.
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { existsSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
await import('../../../test/ts-hooks.mjs')
const { starterMusicSection } = await import('../../../src/shared/music/starter.ts')

const theme = process.argv[2] || 'mirage'
const dpr = Number(process.argv[3]) > 0 && Number(process.argv[3]) !== 1 ? process.argv[3] : null
const size = /^\d+x\d+$/.test(process.argv[4] ?? '') ? process.argv[4] : '1366x768'
const tag = `${theme}${dpr ? `-${Math.round(Number(dpr) * 100)}` : ''}-${size}`
const scratch = mkdtempSync(path.join(os.tmpdir(), 'mm-exchange-ui-'))
const dest = path.join(scratch, 'Song exchange')

const app = await startFresh({ port: 9397, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_EXCHANGE_SAVE: dest, MM_TEST_EXCHANGE_OPEN: dest, MM_TEST_WINDOW_SIZE: size, MM_TEST_WINDOW_MODE: 'desktop', ...(dpr ? { MM_TEST_DPR: dpr } : {}) } })
const results = []
const check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail)) }
const has = (t) => app.ev(`return !!document.querySelector('[data-testid="${t}"]')`)
const text = (t) => app.ev(`return document.querySelector('[data-testid="${t}"]')?.textContent ?? ''`)
const click = async (t, ms = 600) => { await app.ev(`const el=document.querySelector('[data-testid="${t}"]');if(!el)throw Error('missing ${t}');el.click();return true`); await wait(ms) }
const studio = (id) => app.ev(`let b = document.querySelector('[data-studio="${id}"]'); if (!b) { (document.querySelector('button[aria-label="Studio"]') ?? [...document.querySelectorAll('button')].find((x) => /switch Studio\\)$/.test(x.getAttribute('aria-label') ?? '')))?.click(); await new Promise((r) => setTimeout(r, 300)); b = document.querySelector('[data-studio="${id}"]'); } for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) b?.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })); await new Promise((r) => setTimeout(r, 500)); return !!b`)
const ctrlK = (label) => app.ev(`document.activeElement?.blur(); (document.querySelector('[data-testid="studio-search"]') || document.querySelector('[data-testid="topbar-search"]'))?.click(); await new Promise((r) => setTimeout(r, 400));
  const i = document.querySelector('.cmd-search input'); if (!i) return { open: false }
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, ${JSON.stringify(label)}); i.dispatchEvent(new Event('input', { bubbles: true })); await new Promise((r) => setTimeout(r, 400))
  const opt = [...document.querySelectorAll('[data-testid="command-search-list"] [role="option"]')].find((o) => o.textContent.includes(${JSON.stringify(label)}))
  const disabled = opt?.getAttribute('aria-disabled') === 'true'
  if (opt && !disabled) opt.click(); await new Promise((r) => setTimeout(r, 600)); return { open: true, found: !!opt, disabled }`)
const waitFor = async (t, ms = 30000) => { for (let n = 0; n < ms / 250 && !(await has(t)); n++) await wait(250); return has(t) }
const applyTheme = async () => {
  if (theme === 'mirage') return
  const skin = theme === 'hc' ? 'mirage' : theme
  await app.ev(`const r = document.documentElement; r.dataset.skin = ${JSON.stringify(skin)}; r.dataset.theme = ${JSON.stringify(skin === 'light' ? 'light' : 'dark')}; ${theme === 'hc' ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'}; window.dispatchEvent(new Event('mm-appearance')); return true`)
  await wait(500)
}
const dialogBox = () => app.ev(`const d = [...document.querySelectorAll('[role="dialog"]')].pop(); if (!d) return null; const r = d.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), vw: innerWidth, vh: innerHeight }`)
const inView = (b) => !!b && b.top >= 0 && b.left >= 0 && b.bottom <= b.vh && b.right <= b.vw
const trackCount = () => app.ev(`return document.querySelectorAll('[data-testid="music-lane"]').length`)

try {
  const file = await app.makeProject({ name: 'exchange', panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  const project = JSON.parse(readFileSync(file, 'utf8'))
  const start = starterMusicSection({})
  const note = (id, pitch, i) => ({ id: `${id}${i}`, tick: i * 480, duration: 440, channel: 0, pitch, velocity: 96 })
  project.music = { ...start,
    tracks: [{ id: 'inst1', type: 'midi', name: 'Lead', gainDb: 0, pan: 0, mute: false, solo: false }, { id: 'inst2', type: 'midi', name: 'Bass', gainDb: 0, pan: 0, mute: false, solo: false }],
    markers: [{ id: 'mk1', sample: 48000, name: 'Verse' }],
    midi: { formatVersion: 1, clips: [
      { id: 'clip1', trackId: 'inst1', startTick: 0, lengthTicks: 3840, events: [], notes: [60, 64, 67, 72].map((p, i) => note('a', p, i)) },
      { id: 'clip2', trackId: 'inst2', startTick: 0, lengthTicks: 3840, events: [], notes: [36, 43, 36, 43].map((p, i) => note('b', p, i)) }
    ] } }
  writeFileSync(file, JSON.stringify(project))
  await app.open(file, { music: true })
  await wait(1500)
  await studio('music')
  await wait(1000)
  await applyTheme()
  const before = await trackCount()

  // ---- 1. Save -------------------------------------------------------------------------------------------------------
  const k1 = await ctrlK('Save exchange package')
  check('Ctrl K finds an enabled "Save exchange package…"', k1.found && !k1.disabled, k1)
  check('the command opens the dialog', await waitFor('exchange-save-dialog', 5000))
  const box1 = await dialogBox()
  check('the dialog is inside the window', inView(box1), box1)
  await app.shot(path.join(shotsDir, `exchange-save-${tag}.png`))
  check('the save dialog has an InfoTip (no hint paragraph)', await has('exchange-info') && !(await app.ev(`return !!document.querySelector('[data-testid="exchange-save-dialog"] p.ui-hint:not([role="status"])')`)))
  const segX = await app.ev(`return [...document.querySelectorAll('[data-testid="exchange-save-dialog"] [role="tablist"]')].map((e) => Math.round(e.getBoundingClientRect().left))`)
  check('Stem format and Bit depth segments start at the same x', segX.length >= 2 && segX[0] === segX[1], segX)
  check('no tooltip pops open by itself when the dialog opens', !(await app.ev(`return !!document.querySelector('.info-pop')`)))
  const tip = await app.ev(`document.querySelector('[data-testid="exchange-info"] button')?.focus(); await new Promise((r) => setTimeout(r, 300)); return document.querySelector('.info-pop')?.textContent ?? ''`)
  check('the InfoTip explains the package and points to the help page', /Stem exchange/.test(tip), tip)
  await app.shot(path.join(shotsDir, `exchange-info-${tag}.png`))
  await app.ev(`document.querySelector('[data-testid="exchange-info"] button')?.blur(); return true`)
  await wait(300)

  // FIX-R14-exchange-ui-review #1: focus moves to Cancel while saving; Esc there cancels and leaves no package.
  await click('exchange-save', 0)
  let focus = null
  for (let n = 0; n < 40; n++) { focus = await app.ev(`return document.activeElement?.getAttribute('data-testid') ?? document.activeElement?.tagName`); if (focus === 'exchange-cancel') break; await wait(25) }
  const progressFocusShot = path.join(shotsDir, `exchange-progress-${tag}.png`)
  if (await has('exchange-progress')) await app.shot(progressFocusShot)
  check('while saving, focus is on the Cancel button', focus === 'exchange-cancel', focus)
  await app.ev(`document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true })); return true`)
  for (let n = 0; n < 120 && (await has('exchange-progress')); n++) await wait(250)
  await wait(500)
  const afterEsc = { choices: await has('exchange-save-dialog'), result: await has('midi-file-message'), dest: existsSync(dest), scratch: readdirSync(scratch) }
  check('Esc while saving cancels: back to the choices, no package folder left', afterEsc.choices && !afterEsc.result && !afterEsc.dest && afterEsc.scratch.length === 0, afterEsc)
  if (afterEsc.result) await click('midi-file-ok', 400)
  if (!(await has('exchange-save-dialog'))) { await ctrlK('Save exchange package'); await waitFor('exchange-save-dialog', 5000) }

  await click('exchange-save', 300)
  const progressSeen = await has('exchange-progress')
  if (progressSeen) await app.shot(path.join(shotsDir, `exchange-progress-run-${tag}.png`))
  const saved = await waitFor('midi-file-message', 120000)
  const msg1 = await text('midi-file-message')
  check('saving ends in a result dialog that says it was saved', saved && /Exchange package saved: 2 stems and 2 MIDI files/.test(msg1), { msg1, progressSeen })
  await app.shot(path.join(shotsDir, `exchange-saved-${tag}.png`))
  const files = existsSync(dest) ? readdirSync(dest, { recursive: true }).map(String).sort() : []
  check('the folder holds the manifest, two stems and two MIDI files', ['exchange.json', 'manifest.json', path.join('midi', 'Bass.mid'), path.join('midi', 'Lead.mid')].every((f) => files.includes(f)) && files.filter((f) => f.startsWith('stems' + path.sep) && f.endsWith('.wav')).length === 2, files)
  const man = existsSync(path.join(dest, 'manifest.json')) ? JSON.parse(readFileSync(path.join(dest, 'manifest.json'), 'utf8')) : null
  check('the manifest has the tempo map and the marker', man?.tempoMap?.length >= 1 && man?.markers?.[0]?.name === 'Verse', man && { tempo: man.tempoMap, markers: man.markers, entries: man.entries.map((e) => [e.kind, e.name, e.size]) })
  check('every stem has audio', !!man && man.entries.filter((e) => e.kind === 'stem').every((e) => e.size > 44 * 10), man?.entries?.map((e) => e.size))
  await click('midi-file-ok', 400)

  // ---- 2. Open -------------------------------------------------------------------------------------------------------
  const k2 = await ctrlK('Open exchange package')
  check('Ctrl K finds an enabled "Open exchange package…"', k2.found && !k2.disabled, k2)
  const opened = await waitFor('midi-file-message', 60000)
  const msg2 = await text('midi-file-message')
  check('opening adds two stems and two MIDI tracks, title quoted', opened && /^Opened "[^"]+": 2 stems and 2 MIDI tracks added/.test(msg2), msg2)
  await app.shot(path.join(shotsDir, `exchange-opened-${tag}.png`))
  await click('midi-file-ok', 600)
  const after = await trackCount()
  check('the song has four more tracks', after - before === 4, { before, after })
  await app.ev(`document.activeElement?.blur(); window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', code: 'KeyZ', ctrlKey: true, bubbles: true })); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', code: 'KeyZ', ctrlKey: true, bubbles: true })); await new Promise((r) => setTimeout(r, 800)); return true`)
  const undone = await trackCount()
  check('one undo removes the whole import', undone === before, { before, undone })
  await app.shot(path.join(shotsDir, `exchange-after-undo-${tag}.png`))
} catch (e) {
  check('no exception', false, String(e?.stack ?? e))
}
await app.stop()
const failed = results.filter((r) => !r.pass)
console.log(JSON.stringify({ tag, passed: results.length - failed.length, total: results.length, failed: failed.map((f) => f.name) }))
process.exit(failed.length ? 1 : 0)
