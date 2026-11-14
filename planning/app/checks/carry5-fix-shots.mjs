// check: oneoff owner=carry5-fix-shots retire-after=never
// FIX-UX-DAW-CARRY-5-review CP7: evidence shots of the Music mixer and Piano roll pop-outs and their docked placeholders in
// Mirage (dark), Light and High contrast, at 125 % and 150 % UI scale (the app's own uiScale = root zoom) and at a larger
// window size. Real windows are resized with window.resizeTo (no viewport emulation, so the caption-button inset stays true).
// Isolated data (startFresh). Writes planning/app/shots/carry5-fix-*.png and prints one line per shot with its measurements.
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import path from 'node:path'
const app = await startFresh({ port: 9393, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1366x768' } })
const results = []
function check(name, pass, detail) { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail)) }
const isMixer = (t) => /[?&]view=musicMixer/.test(t.url)
const isPiano = (t) => /[?&]view=pianoRoll/.test(t.url)
const THEMES = [{ id: 'mirage', skin: 'mirage', contrast: false }, { id: 'light', skin: 'light', contrast: false }, { id: 'hc', skin: 'mirage', contrast: true }]
const look = (t, zoom = 1) => `const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.skin === 'light' ? 'light' : 'dark')}; ${t.contrast ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'}; r.style.zoom = ${JSON.stringify(zoom === 1 ? '' : String(zoom))}; await new Promise((x) => setTimeout(x, 500)); return true`
const evAll = async (body) => { await app.ev(body); for (const p of [isMixer, isPiano]) if ((await app.targets()).some(p)) await app.evOn(p, body) }
const popMenu = (label) => app.ev(`const w = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Window'); w.click(); await new Promise((r) => setTimeout(r, 250)); const item = [...document.querySelectorAll('[role="menuitem"],[role="menuitemcheckbox"]')].find((i) => i.textContent.includes(${JSON.stringify(label)})); if (!item) { document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return 'missing' } item.click(); return 'clicked'`)
const resize = (pick, w, h) => app.evOn(pick, `window.resizeTo(${w}, ${h}); await new Promise((r) => setTimeout(r, 900)); return { iw: innerWidth, ih: innerHeight }`)
const mixerFacts = () => app.evOn(isMixer, `const h = document.querySelector('.view-head'); const inner = h.getBoundingClientRect().right - parseFloat(getComputedStyle(h).paddingRight) * parseFloat(document.documentElement.style.zoom || '1'); const m = document.querySelector('[data-testid="mixer-master"]').getBoundingClientRect(); const s = document.querySelector('[data-testid="mixer-strip"]').getBoundingClientRect(); const f = document.querySelector('[data-testid="mixer-strip"] .mu-fader-row').getBoundingClientRect(); const z = parseFloat(document.documentElement.style.zoom || '1'); const strip = document.querySelector('[data-testid="mixer-strip"]'); const clipped = [...strip.children].some((c) => c.getBoundingClientRect().height > 0 && c.getBoundingClientRect().bottom > s.bottom + 1); const row = document.querySelector('[data-testid="mixer-strips"]'); const lastRight = Math.min(Math.max(...[...row.querySelectorAll(':scope > .mx-strip')].map((x) => x.getBoundingClientRect().right)), row.getBoundingClientRect().right); const btns = [...h.querySelectorAll('button')].map((b) => b.getBoundingClientRect()); const hr = h.getBoundingClientRect(); return { iw: innerWidth, ih: innerHeight, zoom: z, clipped, stripGap: Math.round(m.left - lastRight), headH: Math.round(hr.height / z), btnInset: Math.round(Math.min(...btns.map((b) => b.top - hr.top)) / z), dockGap: Math.round(inner - document.querySelector('[data-testid="view-dock-back"]').getBoundingClientRect().right), masterGap: Math.round(innerWidth - m.right), faderShare: +(f.height / s.height).toFixed(2), fader: Math.round(f.height), overflowX: document.querySelector('.view-body > .mixer').scrollWidth > document.querySelector('.view-body > .mixer').clientWidth + 1 }`)
const pianoFacts = () => app.evOn(isPiano, `const roll = document.querySelector('[data-testid="piano-roll"]'); const z = parseFloat(document.documentElement.style.zoom || '1'); const g = document.querySelector('[data-testid="piano-scroll"]').getBoundingClientRect(); const hb = document.querySelector('[data-testid="piano-help"]'); const tb = hb?.parentElement; const tools = tb ? [...tb.children].filter((c) => c.getBoundingClientRect().width > 1) : []; return { iw: innerWidth, ih: innerHeight, zoom: z, grid: Math.round(g.height), rows: Math.floor((g.height / z - 16) / 20), gridTopVisible: g.top >= 0 && g.top + (16 + 200) * z <= innerHeight, bottomBand: Math.round(innerHeight - roll.getBoundingClientRect().bottom), help: hb ? { name: hb.getAttribute('aria-label'), last: tools[tools.length - 1] === hb } : null }`)
const dockFacts = () => app.ev(`const d = document.querySelector('[data-testid="music-dock"]'); const a = d?.parentElement?.firstElementChild; const p = document.querySelector('#lower-body-piano .panel-detached'); return { dock: d ? Math.round(d.getBoundingClientRect().width) : null, arr: a ? Math.round(a.getBoundingClientRect().width) : null, dockText: d?.textContent ?? '', piano: p?.textContent ?? '', pianoDock: !!p && [...p.querySelectorAll('button')].some((b) => b.textContent.trim() === 'Dock back') }`)
try {
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); return true`)
  await wait(500)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); return true`)
  await wait(2200)
  await app.ev(`document.querySelector('[data-testid="lower-tab-piano"]')?.click(); await new Promise((r) => setTimeout(r, 300)); document.querySelector('[data-testid="midi-new-clip"]').click(); return true`)
  await wait(1200)
  check('mixer pop-out opened from the Window menu', (await popMenu('Music mixer in its own window')) === 'clicked')
  await wait(2500)
  check('piano pop-out opened from the Window menu', (await popMenu('Piano roll in its own window')) === 'clicked')
  await wait(2500)
  check('both pop-outs are open', (await app.targets()).some(isMixer) && (await app.targets()).some(isPiano))
  // State worth seeing: a muted strip and a note.
  await app.evOn(isMixer, `document.querySelector('[data-testid="mixer-mute"]').click(); return true`)
  await app.evOn(isPiano, `document.querySelector('[data-testid="midi-add-note"]').click(); return true`)
  await wait(1500)
  await resize(isMixer, 900, 600)
  await resize(isPiano, 1100, 560)
  for (const t of THEMES) {
    await evAll(look(t))
    const mf = await mixerFacts(); await app.shotOf(isMixer, path.join(shotsDir, `carry5-fix-mixer-popout-${t.id}.png`))
    check(`mixer pop-out ${t.id} 900x600: Dock back flush right, Master directly after the last strip, header buttons inset 2-4 px`, mf.dockGap >= 0 && mf.dockGap <= 2 && mf.stripGap >= 0 && mf.stripGap <= 12 && mf.btnInset >= 2 && mf.btnInset <= 4 && mf.headH <= 36 && !mf.overflowX && !mf.clipped, mf)
    const pf = await pianoFacts(); await app.shotOf(isPiano, path.join(shotsDir, `carry5-fix-piano-popout-${t.id}.png`))
    check(`piano pop-out ${t.id} 1100x560: no empty band under the roll; help "?" is the last toolbar item, named "Piano roll help"`, pf.bottomBand <= 2 && pf.help?.last && pf.help.name === 'Piano roll help', pf)
    const df = await dockFacts(); await app.shot(path.join(shotsDir, `carry5-fix-editor-detached-${t.id}-1366.png`))
    check(`editor ${t.id} 1366: slim mixer placeholder and piano placeholder with Dock back`, df.dock <= 200 && /separate window/.test(df.dockText) && df.pianoDock, df)
  }
  await evAll(look(THEMES[0]))
  for (const z of [1.25, 1.5]) {
    const pct = Math.round(z * 100)
    await evAll(look(THEMES[0], z))
    const mf = await mixerFacts(); await app.shotOf(isMixer, path.join(shotsDir, `carry5-fix-mixer-popout-${pct}.png`))
    check(`mixer pop-out @${pct} %: Dock back flush right, Master directly after the last strip, no strip content clipped`, mf.dockGap >= 0 && mf.dockGap <= 2 && mf.stripGap >= 0 && mf.stripGap <= 12 * z && !mf.clipped, mf)
    const pf = await pianoFacts(); await app.shotOf(isPiano, path.join(shotsDir, `carry5-fix-piano-popout-${pct}.png`))
    check(`piano pop-out @${pct} %: grid keeps at least 10 rows, no empty band`, pf.rows >= 10 && pf.gridTopVisible && pf.bottomBand <= 2, pf)
    const df = await dockFacts(); await app.shot(path.join(shotsDir, `carry5-fix-editor-detached-${pct}-1366.png`))
    check(`editor @${pct} %: placeholders present`, /separate window/.test(df.dockText) && df.pianoDock, df)
  }
  await evAll(look(THEMES[0]))
  const big = await resize(isMixer, 1280, 800)
  const mfBig = await mixerFacts(); await app.shotOf(isMixer, path.join(shotsDir, 'carry5-fix-mixer-popout-1280x800.png'))
  check('mixer pop-out 1280x800: faders grow with the window (fader zone > 300 px, ≥ 45 % of the strip)', mfBig.fader > 300 && mfBig.faderShare >= 0.45, { big, ...mfBig })
  const tall = await resize(isPiano, 1100, 800)
  const pfTall = await pianoFacts(); await app.shotOf(isPiano, path.join(shotsDir, 'carry5-fix-piano-popout-1100x800.png'))
  check('piano pop-out 1100x800: at least two octaves of rows', pfTall.rows >= 24, { tall, ...pfTall })
  // The timeline pop-out shares the header: same function (Undo, Redo, Dock back), only the alignment/title changed.
  const isTl = (t) => /[?&]view=timeline/.test(t.url)
  await app.ev(`await window.api.workspace.popOut('timeline'); return true`)
  await wait(2500)
  if ((await app.targets()).some(isTl)) {
    const tl = await app.evOn(isTl, `await new Promise((r) => setTimeout(r, 500)); const h = document.querySelector('.view-head'); const inner = h.getBoundingClientRect().right - parseFloat(getComputedStyle(h).paddingRight); return { title: document.querySelector('[data-testid="view-title"]')?.textContent, buttons: [...h.querySelectorAll('button')].map((b) => b.textContent.trim()), gap: Math.round(inner - document.querySelector('[data-testid="view-dock-back"]').getBoundingClientRect().right) }`)
    await app.shotOf(isTl, path.join(shotsDir, 'carry5-fix-timeline-popout.png'))
    check('timeline pop-out keeps Undo, Redo, Dock back (flush right) under the new title', /^Timeline — /.test(tl.title) && tl.buttons.join(',') === 'Undo,Redo,Dock back' && tl.gap >= 0 && tl.gap <= 2, tl)
  } else check('timeline pop-out opened', false, 'no window')
} catch (error) {
  check('check ran to completion', false, String(error))
  await app.shot(path.join(shotsDir, 'carry5-fix-shots-failure.png')).catch(() => {})
} finally { await app.stop() }
console.log(`${results.filter((r) => r.pass).length}/${results.length} passed`)
process.exit(results.every((r) => r.pass) ? 0 : 1)
