// check: oneoff owner=probe-video-transport retire-after=never
// FIX-qa-ui-unattributed-baseline-rows CP1 probe: why is the Video Quick transport disabled in qa:ui shots?
// Replays the qa-ui-harness.mjs steps before the first video shot one at a time and reads the transport state after each.
import path from 'node:path'
import { tmpdir } from 'node:os'
import { startFresh, wait } from './lib/fresh.mjs'

const PROBE = `
const pane = document.querySelector('.quick-pane.pane-preview')
const play = [...document.querySelectorAll('.quick button[aria-label]')].filter((b) => /^(Play|Pause|Stop)/.test(b.getAttribute('aria-label'))).map((b) => b.getAttribute('aria-label') + (b.disabled ? ':disabled' : ':enabled'))
const stale = [...document.querySelectorAll('button')].find((b) => /Library or settings changed/.test(b.textContent))
let row = stale?.parentElement
while (row && !row.querySelector('button[aria-label="Stop"]')) row = row.parentElement
const tl = row ? [...row.querySelectorAll('button[aria-label]')].slice(0, 8).map((b) => b.getAttribute('aria-label') + (b.disabled ? ':disabled' : ':enabled')) : null
const pb = row?.querySelector('button[aria-label="Play"]')
const chain = []
for (let e = pb; e && e !== document.body; e = e.parentElement) { const cs = getComputedStyle(e); chain.push(e.tagName + '.' + String(e.className).split(' ').join('.') + ' op=' + cs.opacity + ' color=' + cs.color + ' filter=' + cs.filter) }
const svg = pb?.querySelector('svg')
return { chain, svg: svg ? getComputedStyle(svg).color + ' ' + getComputedStyle(svg).opacity + ' ' + svg.outerHTML.slice(0, 200) : null, tl, rowClass: row?.className ?? null, step: document.querySelector('.quick')?.dataset.step ?? null, previewCanvas: !!pane?.querySelector('canvas'), play, dateNow: Date.now() }`

// Copied verbatim in meaning from qa-ui-harness.mjs (lane B owns the harness; not edited here).
const sleep = `const sleep = (ms) => new Promise((r) => setTimeout(r, ms));`
const menuPick = (triggerRe, itemRe) => `${sleep} const t = [...document.querySelectorAll('header button[aria-label]')].find((x) => /${triggerRe}/i.test(x.getAttribute('aria-label'))); if (!t) return false; t.click(); await sleep(400); const it = [...document.querySelectorAll('[role^="menuitem"]')].reverse().find((x) => /${itemRe}/i.test(x.textContent.trim().replace(/^[●•\\s]+/, ''))); if (!it) { document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return false } it.click(); await sleep(1000); return true`
const nav = (re) => `${sleep} const b = [...document.querySelectorAll('nav[aria-label="Workspace"] button')].find((x) => /${re}/i.test(x.textContent.trim())); if (!b) { ${menuPick('^(Workspace|Page:)', re).replace('const sleep = (ms) => new Promise((r) => setTimeout(r, ms));', '')} } b.click(); await sleep(900); return true`
const studio = (m, label) => `const b = document.querySelector('[data-studio="${m}"]'); if (b) { if (b.disabled) return false; b.click(); await new Promise((r) => setTimeout(r, 2500)); return true } ${menuPick('switch Studio', label).replace('await sleep(1000)', 'await sleep(2500)')}`
const NO_TITLES = `if (!window.__mmFixedDate) { window.__mmFixedDate = true; const RD = Date; const fixed = new RD(2026, 10, 8, 8, 1, 0).getTime(); window.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(fixed) } static now() { return fixed } } }`
const FREEZE = `if (!document.getElementById('qa-freeze')) { const s = document.createElement('style'); s.id = 'qa-freeze'; s.textContent = '*, *::before, *::after { animation: none !important; transition: none !important; caret-color: transparent !important; scroll-behavior: auto !important }'; document.head.appendChild(s) }`
const setTheme = `${NO_TITLES}; ${FREEZE}; const r = document.documentElement; r.dataset.skin = 'mirage'; r.dataset.theme = 'dark'; delete r.dataset.contrast; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 400)); return true`
const CLOSE_PLAYER = `const d = document.querySelector('.player-dock'); if (d) { const b = d.querySelector('button[aria-label="Close the player"], button[aria-label="Close player"]'); if (!b) throw new Error('Player close control missing'); b.click(); await new Promise((r) => setTimeout(r, 500)) } if (document.querySelector('.player-dock')) throw new Error('Player dock stayed open'); return true`
const launchArgs = ['--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows']

const app = await startFresh({ initialSettings: { libraryDir: path.join(tmpdir(), 'mm-qa-fixtures', 'missing-library-probe') }, port: 9470, args: launchArgs, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1366x768', MM_TEST_DPR: '1' } })
const step = async (label, js) => {
  let r
  try { r = js ? await app.ev(js, 15000) : null } catch (e) { r = 'error ' + e.message }
  console.log(label.padEnd(18), JSON.stringify(r), JSON.stringify(await app.ev(PROBE)))
}
try {
  const f = await app.makeProject({ name: 'qa-ui', panels: [{ rect: { x: 0, y: 0, w: 0.5, h: 1 }, media: 'images/photo01.png' }, { rect: { x: 0.5, y: 0, w: 0.5, h: 1 }, media: 'images/photo02.png' }], sceneLength: 4 })
  await app.ev(`const r = await window.api.browser.do('prefs', { prefs: { homepageBlank: true, startup: 'blank' } }); if (!r.ok) throw new Error(r.error); return true`)
  await app.open(f)
  await wait(1500)
  await step('after open')
  await step('setTheme', setTheme)
  await step('CLOSE_PLAYER', CLOSE_PLAYER)
  await step('nav Montage', `const r = await (async () => { ${nav('^Montage')} })(); return r`)
  await step('studio video', studio('video', '^Video Studio$'))
  await wait(3000)
  await step('+3 s')
  await app.shot(path.join('planning', 'app', 'shots', 'probe-video-transport.png'))
} catch (e) {
  console.log('error', e.message)
} finally {
  await app.stop().catch(() => {})
}
process.exit(0)
