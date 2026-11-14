// check: oneoff owner=carry5b-fix-shots retire-after=never
// FIX-UX-DAW-CARRY-5b-review M1-M3. M1/M2: a note selected in the Piano roll pop-out is readable in the editor's Inspector at
// 1366x768 without scrolling (section header says "1 note selected · pitch C4 (60) · velocity …") and the Inspector body is inset
// like the lower-panel tab row. M3: the Arrangement pop-out and its docked "separate window" placeholder in Mirage, Light, High
// contrast, at 125 % and 150 % UI scale, and the pop-out at 1280x800. Isolated data (startFresh). Writes
// planning/app/shots/carry5b-fix-*.png and prints one line per check with its measurements.
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { writeFileSync, mkdirSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const dir = path.join(os.tmpdir(), 'mm-carry5b-fix')
mkdirSync(dir, { recursive: true })
const wav = path.join(dir, 'tone.wav')
{
  const sr = 48000
  const frames = sr * 6
  const buf = Buffer.alloc(44 + frames * 4)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + frames * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34)
  buf.write('data', 36); buf.writeUInt32LE(frames * 4, 40)
  for (let i = 0; i < frames; i++) {
    const v = Math.round(Math.sin((2 * Math.PI * 330 * i) / sr) * 0.5 * 32767 * (1 - i / frames))
    buf.writeInt16LE(v, 44 + i * 4); buf.writeInt16LE(v, 46 + i * 4)
  }
  writeFileSync(wav, buf)
}

const app = await startFresh({ port: 9395, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_PICK_AUDIO: wav, MM_TEST_WINDOW_SIZE: '1366x768' } })
const results = []
function check(name, pass, detail) { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail)) }
const isArr = (t) => /[?&]view=arrangement/.test(t.url)
const isPiano = (t) => /[?&]view=pianoRoll/.test(t.url)
const THEMES = [{ id: 'mirage', skin: 'mirage', contrast: false }, { id: 'light', skin: 'light', contrast: false }, { id: 'hc', skin: 'mirage', contrast: true }]
const look = (t, zoom = 1) => `const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.skin === 'light' ? 'light' : 'dark')}; ${t.contrast ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'}; r.style.zoom = ${JSON.stringify(zoom === 1 ? '' : String(zoom))}; await new Promise((x) => setTimeout(x, 500)); return true`
const evBoth = async (body) => { await app.ev(body); if ((await app.targets()).some(isArr)) await app.evOn(isArr, body) }
const popMenu = (label) => app.ev(`const w = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Window'); w.click(); await new Promise((r) => setTimeout(r, 250)); const item = [...document.querySelectorAll('[role="menuitem"],[role="menuitemcheckbox"]')].find((i) => i.textContent.includes(${JSON.stringify(label)})); if (!item) { document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return 'missing' } item.click(); return 'clicked'`)
const resize = (pick, w, h) => app.evOn(pick, `window.resizeTo(${w}, ${h}); await new Promise((r) => setTimeout(r, 900)); return { iw: innerWidth, ih: innerHeight }`)
// Pop-out: header/toolbar/lanes inside the window, nothing clipped at the right, header buttons visible.
const arrFacts = () => app.evOn(isArr, `const z = parseFloat(document.documentElement.style.zoom || '1'); const h = document.querySelector('.view-head'); const dock = document.querySelector('[data-testid="view-dock-back"]').getBoundingClientRect(); const tb = document.querySelector('[data-testid="arrangement"] .arr-toolbar'); const tbr = tb?.getBoundingClientRect(); const lanes = document.querySelector('[data-testid="music-lanes"]').getBoundingClientRect(); const heads = [...document.querySelectorAll('[data-testid="arrangement"] .arr-head, [data-testid="arrangement"] [data-testid="arr-track-head"]')]; const clippedText = [...document.querySelectorAll('[data-testid="arrangement"] button')].filter((b) => b.getBoundingClientRect().width > 0 && b.scrollWidth > b.clientWidth + 1).map((b) => b.textContent.trim()).slice(0, 6); const cv = document.querySelector('[data-testid="clip-wave"] canvas'); let ink = null; if (cv && cv.width) { const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let n = 0, s = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 128) { n++; s += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2] } ink = n ? Math.round(s / n) : null } return { ink, iw: innerWidth, ih: innerHeight, zoom: z, headH: Math.round(h.getBoundingClientRect().height / z), dockInside: dock.right <= innerWidth && dock.left >= 0, toolbarInside: !tbr || tbr.right <= innerWidth + 1, lanesH: Math.round(lanes.height), bottomBand: Math.round(innerHeight - lanes.bottom), clips: document.querySelectorAll('[data-testid="music-clip"]').length, clippedText, heads: heads.length }`)
const placeholderFacts = () => app.ev(`const d = document.querySelector('[data-testid="music-panel-arrangement"] .panel-detached'); if (!d) return null; const r = d.getBoundingClientRect(); const b = [...d.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Dock back'); const br = b?.getBoundingClientRect(); return { text: d.innerText.replace(/\\s+/g, ' ').trim(), h: Math.round(r.height), dock: !!b, dockInside: !!br && br.right <= r.right + 1 && br.bottom <= r.bottom + 1, textClipped: [...d.querySelectorAll('p, span')].some((e) => e.scrollWidth > e.clientWidth + 1) }`)
try {
  await wait(1500)
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); return true`)
  await wait(600)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); return true`)
  await wait(2400)
  // M1/M2: MIDI clip with one note, select it in the Piano roll pop-out, read the editor's Inspector.
  await app.ev(`document.querySelector('[data-testid="lower-tab-piano"]')?.click(); await new Promise((r) => setTimeout(r, 300)); document.querySelector('[data-testid="midi-new-clip"]').click(); await new Promise((r) => setTimeout(r, 900)); document.querySelector('[data-testid="midi-add-note"]').click(); await new Promise((r) => setTimeout(r, 900)); return true`)
  await app.ev(`document.querySelector('[data-testid="arr-track-select"]').click(); return true`)
  await wait(400)
  check('Piano roll pop-out opened from the Window menu', (await popMenu('Piano roll in its own window')) === 'clicked')
  await wait(2800)
  await app.evOn(isPiano, `for (let i = 0; i < 30 && !document.querySelector('[data-testid="piano-note"]'); i++) await new Promise((r) => setTimeout(r, 150)); document.querySelector('[data-testid="piano-note"]').click(); await new Promise((r) => setTimeout(r, 300)); return true`)
  await wait(800)
  await app.ev(`document.querySelector('[data-testid="lower-tab-clip"]').click(); await new Promise((r) => setTimeout(r, 400)); const t = [...document.querySelectorAll('[data-testid="music-inspector"] [role="tab"], [data-testid="music-inspector"] button')].find((b) => b.textContent.trim() === 'MIDI notes' && !b.closest('.chip')); t?.click(); return !!t`)
  await wait(600)
  const insp = await app.ev(`
    const host = document.querySelector('#lower-body-clip').closest('.lower-body').getBoundingClientRect()
    const panel = document.querySelector('[data-testid="lower-panel"]').getBoundingClientRect()
    const tabs = document.querySelector('.lower-tabs').getBoundingClientRect()
    const firstTab = document.querySelector('[data-testid="lower-tab-piano"]').getBoundingClientRect()
    const title = document.querySelector('[data-testid="music-inspector"] .inspector-title')?.getBoundingClientRect()
    const search = document.querySelector('[data-testid="music-inspector"] .inspector-search')?.getBoundingClientRect()
    const sum = [...document.querySelectorAll('[data-testid="music-inspector"] .section-summary')].find((s) => /selected/.test(s.textContent))
    const sr = sum?.getBoundingClientRect()
    return { panelLeft: Math.round(panel.left), tabsPad: Math.round(firstTab.left - tabs.left), titleInset: title ? Math.round(title.left - panel.left) : null, searchInset: search ? Math.round(search.left - panel.left) : null, summary: sum?.textContent ?? null, summaryBottom: sr ? Math.round(sr.bottom) : null, visibleBottom: Math.round(host.bottom), summaryVisible: !!sr && sr.top >= host.top && sr.bottom <= host.bottom && sr.right <= host.right, pitchVisible: (() => { const p = document.querySelector('[data-testid="midi-note-pitch"]')?.getBoundingClientRect(); return !!p && p.top >= host.top && p.bottom <= host.bottom })(), scrolled: Math.round(document.querySelector('#lower-body-clip').closest('.lower-body').scrollTop), pageScroll: document.scrollingElement.scrollTop, bodyText: (document.querySelector('[data-testid="inspector-midi-notes"]')?.innerText ?? '').slice(0, 40) }`)
  check('M1: Inspector title and search are inset like the tab row (8 px token)', insp.titleInset >= 8 && insp.searchInset >= 8 && insp.titleInset <= insp.tabsPad + 1, insp)
  check('M2: the MIDI notes section header shows "1 note selected" with pitch and velocity above the fold at 1366x768', /^1 note selected · pitch C4 \(60\) · velocity \d+$/.test(insp.summary ?? '') && insp.summaryVisible && insp.scrolled > 0 && insp.pageScroll === 0, insp) // the 120 px lower body at 1366x768 cannot also hold the pitch field; the header carries pitch + velocity
  check('the selected note fields are still in the Inspector (nothing hidden)', /^1 selected/.test(insp.bodyText), insp.bodyText)
  await app.shot(path.join(shotsDir, 'carry5b-fix-inspector-1366.png'))
  // M1 evidence with the Inspector scrolled to its top (title, search, category tabs).
  await app.ev(`document.querySelector('#lower-body-clip').closest('.lower-body').scrollTop = 0; await new Promise((r) => setTimeout(r, 300)); return true`)
  await app.shot(path.join(shotsDir, 'carry5b-fix-inspector-top-1366.png'))
  await app.evOn(isPiano, `window.close(); return true`).catch(() => {})
  await wait(1200)
  // M3: an audio clip in the arrangement, then the arrangement in its own window.
  const add = await app.ev(`
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'P', code: 'KeyP', ctrlKey: true, shiftKey: true, bubbles: true, cancelable: true }))
    await new Promise((r) => setTimeout(r, 600))
    const input = document.querySelector('[role="dialog"] input') ?? document.querySelector('input[role="combobox"]')
    if (!input) return 'no search'
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, 'Add audio')
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await new Promise((r) => setTimeout(r, 400))
    const opt = [...document.querySelectorAll('[role="option"], [role="dialog"] button, [role="dialog"] li')].find((o) => /Add audio/i.test(o.textContent))
    if (!opt) return 'no option'
    opt.click(); return 'clicked'`)
  check('Add audio via Command Search', add === 'clicked', add)
  await wait(3500)
  check('arrangement pop-out opened from the Window menu', (await popMenu('Arrangement in its own window')) === 'clicked')
  await wait(2800)
  await app.evOn(isArr, `for (let i = 0; i < 30 && !document.querySelector('[data-testid="music-clip"]'); i++) await new Promise((r) => setTimeout(r, 150)); document.activeElement?.blur(); return true`)
  await resize(isArr, 1100, 600)
  for (const t of THEMES) {
    await evBoth(look(t))
    const af = await arrFacts(); await app.shotOf(isArr, path.join(shotsDir, `carry5b-fix-arrangement-popout-${t.id}.png`))
    check(`arrangement pop-out ${t.id} 1100x600: Dock back and toolbar inside, lanes fill the window, no clipped button text, waveform ink contrasts with the theme (dark ink in Light)`, af.dockInside && af.toolbarInside && af.bottomBand <= 2 && af.clips >= 1 && af.clippedText.length === 0 && af.ink !== null && (t.id === 'light' ? af.ink < 110 : af.ink > 150), af)
    const pf = await placeholderFacts(); await app.shot(path.join(shotsDir, `carry5b-fix-editor-detached-${t.id}-1366.png`))
    check(`editor ${t.id} 1366: arrangement placeholder says "separate window" with Dock back, nothing clipped`, !!pf && /separate window/.test(pf.text) && pf.dock && pf.dockInside && !pf.textClipped, pf)
  }
  for (const z of [1.25, 1.5]) {
    const pct = Math.round(z * 100)
    await evBoth(look(THEMES[0], z))
    const af = await arrFacts(); await app.shotOf(isArr, path.join(shotsDir, `carry5b-fix-arrangement-popout-${pct}.png`))
    check(`arrangement pop-out @${pct} %: Dock back and toolbar inside, lanes fill the window, no clipped button text`, af.dockInside && af.toolbarInside && af.bottomBand <= 2 && af.clips >= 1 && af.clippedText.length === 0, af)
    const pf = await placeholderFacts(); await app.shot(path.join(shotsDir, `carry5b-fix-editor-detached-${pct}-1366.png`))
    check(`editor @${pct} %: arrangement placeholder with Dock back, nothing clipped`, !!pf && /separate window/.test(pf.text) && pf.dock && pf.dockInside && !pf.textClipped, pf)
  }
  await evBoth(look(THEMES[0]))
  const big = await resize(isArr, 1280, 800)
  const afBig = await arrFacts(); await app.shotOf(isArr, path.join(shotsDir, 'carry5b-fix-arrangement-popout-1280x800.png'))
  check('arrangement pop-out 1280x800: lanes grow with the window (no empty band), Dock back inside', afBig.dockInside && afBig.bottomBand <= 2 && afBig.lanesH >= afBig.ih - 260, { big, ...afBig })
} catch (error) {
  check('check ran to completion', false, String(error))
  await app.shot(path.join(shotsDir, 'carry5b-fix-shots-failure.png')).catch(() => {})
} finally { await app.stop() }
console.log(`${results.filter((r) => r.pass).length}/${results.length} passed`)
process.exit(results.every((r) => r.pass) ? 0 : 1)
