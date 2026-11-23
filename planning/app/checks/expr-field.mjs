// check: regression owner=EXPRb retire-after=never
// EXPRb cp3: the Expressions field in the Music Video Modulation dialog (Labs labs.pictureModulation): add a setting,
// type an expression (commit on blur = one command), an invalid text shows its error inline, the "On" switch and Remove work.
// Fresh isolated profile. Run after `npm run build`:
//   powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/expr-field.mjs 1366x768
import fs from 'node:fs'
import path from 'node:path'
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
const emptySection = () => ({ version: 1, sampleRate: 48000, tempoMap: [{ tick: 0, bpm: 120 }], timeSigMap: [{ bar: 1, num: 4, den: 4 }], tracks: [], master: { gainDb: 0 }, markers: [] })
const size = /^\d+x\d+$/.test(process.argv[2] ?? '') ? process.argv[2] : '1366x768'
const labs = `const k = 'montage.labs.flags'; let v = {}; try { v = JSON.parse(localStorage.getItem(k) || '{}') } catch {} v['labs.pictureModulation'] = true; localStorage.setItem(k, JSON.stringify(v)); window.dispatchEvent(new CustomEvent('montage-labs-changed', { detail: v })); await new Promise((r) => setTimeout(r, 400)); return true`
const toMusicVideo = `let b = document.querySelector('[data-studio="combined"]')
  if (!b) { const t = [...document.querySelectorAll('button')].find((x) => /switch Studio/i.test(x.getAttribute('aria-label') || '')); if (t) { t.click(); await new Promise((r) => setTimeout(r, 300)); b = [...document.querySelectorAll('[role^="menuitem"]')].find((x) => /^(Music Video|Combined)/.test(x.textContent.trim())) } }
  if (!b) return { switched: false }
  b.click(); await new Promise((r) => setTimeout(r, 1200))
  ;[...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Advanced')?.click(); await new Promise((r) => setTimeout(r, 1500))
  const t = document.querySelector('.mixer-drawer-toggle'); if (t && t.getAttribute('aria-expanded') !== 'true') t.click(); await new Promise((r) => setTimeout(r, 700))
  const full = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Full mixer…'); full?.click(); await new Promise((r) => setTimeout(r, 1200))
  return { switched: true }`
const DLG = '[data-testid="modulation-dialog"]'
const MOD_BTN = '.mixer-panel [data-testid="mixer-song"] [data-testid="mixer-modulation"]'
const app = await startFresh({ port: 9433, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size, MM_TEST_WINDOW_MODE: 'desktop' } })
const results = []
const check = (name, pass, detail) => { results.push({ name, pass: !!pass }); console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail).slice(0, 400)) }
const shot = async (name) => app.shot(path.join(shotsDir, `expr-${name}-${size}.png`))
const setSelect = (tid, v) => app.ev(`const s = document.querySelector('select[data-testid="${tid}"]'); if (!s) return false; Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, ${JSON.stringify(v)}); s.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((r) => setTimeout(r, 400)); return true`)
const typeText = (v) => app.ev(`const i = document.querySelector('${DLG} [data-testid="expr-source"]'); if (!i) return false; i.focus(); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, ${JSON.stringify(v)}); i.dispatchEvent(new Event('input', { bubbles: true })); await new Promise((r) => setTimeout(r, 200)); i.blur(); await new Promise((r) => setTimeout(r, 500)); return true`)
const rows = () => app.ev(`return [...document.querySelectorAll('${DLG} [data-testid="expr-row"]')].map((r) => ({ target: r.dataset.target, value: r.querySelector('[data-testid="expr-source"]')?.value, error: r.querySelector('.ui-tone-error')?.textContent ?? null }))`)
try {
  await wait(1500)
  const project = JSON.parse(fs.readFileSync('planning/spikes/tm/f1.montage.json', 'utf8'))
  const s = emptySection()
  s.tracks = [{ id: 't1', type: 'audio', name: 'Beat', gainDb: 0, pan: 0, mute: false, solo: false, color: '#2ec4b6', clips: [] }]
  s.loop = { start: 0, end: 4 * s.sampleRate, enabled: true }
  s.modulators = [{ id: 'm-step', name: 'Step sequence 1', kind: 'step', bipolar: false, stepBeats: 1, steps: [0, 1], targets: [] }]
  project.music = s
  const file = app.path('expr.montage.json')
  fs.writeFileSync(file, JSON.stringify(project))
  await app.open(file, { music: true })
  await wait(1200)
  await app.ev(labs)
  check('switch to Music Video', (await app.ev(toMusicVideo))?.switched)
  await app.ev(`document.querySelector('${MOD_BTN}')?.click(); await new Promise((r) => setTimeout(r, 800)); return true`)
  check('dialog shows the Expressions section', await app.ev(`return !!document.querySelector('${DLG} [data-testid="expr-section"]')`))
  await setSelect('expr-add', 'opacity')
  let r = await rows()
  check('add: one row for Picture · Opacity with text "value"', r.length === 1 && r[0].target === 'output.opacity' && r[0].value === 'value', r)
  await typeText('value * 0.5 + wiggle(2, 0.1)')
  r = await rows()
  check('typed expression kept, no error', r[0]?.value === 'value * 0.5 + wiggle(2, 0.1)' && !r[0].error, r)
  await shot('valid')
  await typeText('value *')
  r = await rows()
  check('invalid text shows an inline error', !!r[0]?.error, r)
  await shot('error')
  await app.ev(`document.querySelector('${DLG} [data-testid="expr-enabled"]')?.click(); await new Promise((r) => setTimeout(r, 400)); return true`)
  check('On switch toggles', await app.ev(`return document.querySelector('${DLG} [data-testid="expr-enabled"]')?.getAttribute('aria-checked') === 'false'`))
  await app.ev(`document.querySelector('${DLG} [data-testid="expr-remove"]')?.click(); await new Promise((r) => setTimeout(r, 400)); return true`)
  check('Remove deletes the row', (await rows()).length === 0)
} catch (e) { check('no exception', false, String(e)) } finally { await app.close?.() }
const failed = results.filter((x) => !x.pass).length
console.log(failed ? `FAILED ${failed}` : 'ALL PASS')
process.exit(failed ? 1 : 0)
