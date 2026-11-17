// check: oneoff owner=UIREVIEW-R12b-surround-panner retire-after=never
// One review round of the surround panner (SurroundPanner.tsx): same setup as r12b-surround-pan.mjs (new music project, Labs
// flag on through Settings, Master format 5.1), then (1) shots in all seven themes at 100 % and Mirage at 150 / 200 % root zoom
// (the app's uiScale) at 1366x768; (2) keyboard: the pad is in the Tab order, arrows / Shift+arrow / Up / Down / Home, aria
// role/valuetext; arrows on the pad must not move the music playhead; (3) undo: a held key (three repeats, one key up) is one
// step; (4) a locked track: what the pad does. window.alert is captured so a refusal does not block the run.
// Run after `npm run build`:
//   powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/uireview-r12b-surround-panner.mjs
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
await import('../../../test/ts-hooks.mjs')
const { starterMusicSection } = await import('../../../src/shared/music/starter.ts')

const size = '1366x768'
const THEMES = [
  { id: 'mirage', skin: 'mirage', theme: 'dark' },
  { id: 'studio', skin: 'studio', theme: 'dark' },
  { id: 'hardware', skin: 'hardware', theme: 'dark' },
  { id: 'light', skin: 'mirage', theme: 'light' },
  { id: 'gray', skin: 'gray', theme: 'dark' },
  { id: 'pink', skin: 'pink', theme: 'dark' },
  { id: 'hc', skin: 'mirage', theme: 'dark', contrast: 'high' }
]
const look = (t) => `const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.theme)}; ${t.contrast ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 500)); return true`
const zoom = (s) => `document.documentElement.style.zoom = ${s === 100 ? "''" : `'${s / 100}'`}; await new Promise((x) => setTimeout(x, 600)); return true`

const scratch = mkdtempSync(path.join(os.tmpdir(), 'mm-uireview-surround-'))
const wav = path.join(scratch, 'tone.wav')
{
  const sr = 48000, frames = sr * 4
  const buf = Buffer.alloc(44 + frames * 4)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + frames * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34)
  buf.write('data', 36); buf.writeUInt32LE(frames * 4, 40)
  for (let i = 0; i < frames; i++) { const v = Math.round(Math.sin((2 * Math.PI * 330 * i) / sr) * 0.4 * 32767); buf.writeInt16LE(v, 44 + i * 4); buf.writeInt16LE(v, 46 + i * 4) }
  writeFileSync(wav, buf)
}

const W = `const w = (ms) => new Promise((r) => setTimeout(r, ms));`
const waitFor = (sel) => `${W} const d = Date.now() + 8000; while (!document.querySelector(${JSON.stringify(sel)}) && Date.now() < d) await w(200); const el = document.querySelector(${JSON.stringify(sel)}); if (!el) throw new Error('missing ' + ${JSON.stringify(sel)});`
const click = (sel, ms = 600) => `${waitFor(sel)} el.click(); await w(${ms}); return true`
const openSection = (title) => `${W} const b = [...document.querySelectorAll('[data-testid="music-inspector"] button')].filter((x) => x.textContent.includes(${JSON.stringify(title)})).pop(); if (b && b.getAttribute('aria-expanded') !== 'true') { b.click(); await w(500) } return { found: !!b, expanded: b?.getAttribute('aria-expanded') ?? null }`
const key = (k, extra = {}) => `el.dispatchEvent(new KeyboardEvent('keydown', { key: ${JSON.stringify(k)}, bubbles: true, cancelable: true, ...${JSON.stringify(extra)} }))`
const keyUp = (k, extra = {}) => `el.dispatchEvent(new KeyboardEvent('keyup', { key: ${JSON.stringify(k)}, bubbles: true, cancelable: true, ...${JSON.stringify(extra)} }))`
const pad = `${waitFor('[data-testid="insp-surround-pad"]')} const ro = () => document.querySelector('[data-testid="insp-surround-readout"]').textContent; const vt = () => el.getAttribute('aria-valuetext');`
const playhead = `(document.querySelector('[data-testid="transport-ruler"]')?.getAttribute('aria-valuenow') ?? null)`

const out = {}
const fails = []
let app = null
try {
  app = await startFresh({ port: 9397, data: path.join(scratch, 'profile'), env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size } })
  await wait(1500)
  const file = await app.makeProject({ name: 'uireview-surround', panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  const music = starterMusicSection({ sampleRate: 48000 })
  music.sources = [{ id: 'sur-tone', ref: wav, name: 'tone', duration: 4, channels: 2, sampleRate: 48000 }]
  const clip = (id) => ({ id, media: { kind: 'music', id: 'sur-tone' }, sourceStart: 0, length: 48000 * 4, start: 0, fadeIn: 0, fadeOut: 0, gainDb: 0, anchor: 'absolute' })
  music.tracks = [
    { id: 'sur-audio', type: 'audio', name: 'Audio 1', gainDb: 0, pan: 0, mute: false, solo: false, clips: [clip('sur-clip')] },
    { id: 'sur-locked', type: 'audio', name: 'Locked 2', gainDb: 0, pan: 0, mute: false, solo: false, locked: true, clips: [clip('sur-clip2')] }
  ]
  const project = JSON.parse(readFileSync(file, 'utf8')); project.music = music
  writeFileSync(file, JSON.stringify(project))
  await app.open(file, { music: true })
  await wait(1500)
  await app.ev(`window.__alerts = []; window.alert = (m) => { window.__alerts.push(String(m)) }; return true`)
  await app.ev(`let b = document.querySelector('[data-studio="music"]'); if (!b) { document.querySelector('button[aria-label="Studio"]')?.click(); await new Promise((r) => setTimeout(r, 300)); b = [...document.querySelectorAll('[role^="menuitem"]')].find((i) => i.textContent.trim() === 'Music Studio'); } for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) b?.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })); await new Promise((r) => setTimeout(r, 500)); return !!b`)
  await wait(1500)
  await app.ev(click('[data-testid="lower-tab-clip"]', 700))
  await app.ev(openSection('Song'))
  out.labs = await app.ev(`${W}
    const press = (el) => { for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) el?.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })) }
    let b = [...document.querySelectorAll('.menu-bar button, [role="menubar"] button, .menubar-btn')].find((x) => x.textContent.replace('&', '').trim() === 'Edit')
    if (!b) return { ok: false, why: 'no Edit menu' }
    press(b); b.click(); await w(400)
    const it = [...document.querySelectorAll('[role="menuitem"]')].find((e) => /^(Preferences|Settings)/.test((e.textContent || '').trim()))
    if (!it) return { ok: false, why: 'no Preferences item' }
    it.click(); await w(1200)
    const nav = [...document.querySelectorAll('.settings-nav-item')].find((e) => e.textContent.trim() === 'Advanced')
    if (nav) { nav.click(); await w(600) }
    const row = document.querySelector('[data-testid="labs-flag-labs.surroundPanner"]')
    if (!row) return { ok: false, why: 'no Labs row' }
    row.scrollIntoView({ block: 'center' }); await w(300)
    row.querySelector('input[type="checkbox"], [role="switch"], [role="checkbox"]').click(); await w(500)
    const stored = JSON.parse(localStorage.getItem('montage.labs.flags') || '{}')['labs.surroundPanner'] === true
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await w(300)
    const d = [...document.querySelectorAll('[role="dialog"]')].find((x) => x.getBoundingClientRect().width > 0)
    d?.querySelector('button[aria-label="Close"], .ui-dialog-close')?.click(); await w(500)
    return { ok: stored }`)
  if (!out.labs?.ok) throw new Error('Labs flag not on ' + JSON.stringify(out.labs))
  await app.ev(openSection('Song'))
  out.format = await app.ev(`${waitFor('[data-testid="insp-master-format"]')}
    const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set
    set.call(el, '5.1'); el.dispatchEvent(new Event('change', { bubbles: true })); await w(800)
    const r = el.getBoundingClientRect()
    return { value: el.value, label: el.labels?.[0]?.textContent ?? el.getAttribute('aria-label'), title: el.title || el.closest('[title]')?.title || null, inside: r.bottom <= innerHeight && r.right <= innerWidth }`)
  await app.ev(`${W} document.querySelector('[data-testid="insp-master-format"]')?.scrollIntoView({ block: 'center' }); await w(300); return true`)
  await app.shot(path.join(shotsDir, 'uireview-r12b-surround-format-mirage.png'))
  await app.ev(`${W} const b = [...document.querySelectorAll('[data-testid="arr-track-select"]')][0]; b.click(); await w(700); return true`)
  await app.ev(openSection('Audio 1'))

  // keyboard + aria
  out.kb = await app.ev(`${pad}
    el.scrollIntoView({ block: 'center' }); await w(400)
    const focusables = [...document.querySelectorAll('[data-testid="music-inspector"] button, [data-testid="music-inspector"] input, [data-testid="music-inspector"] select, [data-testid="music-inspector"] [tabindex]')].filter((x) => x.tabIndex >= 0 && !x.disabled)
    const i = focusables.indexOf(el)
    el.focus(); await w(100)
    const focusVisible = el.matches(':focus-visible'), outline = getComputedStyle(el).outlineStyle + ' ' + getComputedStyle(el).outlineColor
    const ph0 = ${playhead}
    const steps = {}
    ${key('ArrowLeft')}; ${keyUp('ArrowLeft')}; await w(500); steps.left = [ro(), vt()]
    ${key('ArrowLeft', { shiftKey: true })}; ${keyUp('ArrowLeft', { shiftKey: true })}; await w(500); steps.shiftLeft = [ro(), vt()]
    ${key('ArrowUp')}; ${keyUp('ArrowUp')}; await w(500); steps.up = [ro(), vt()]
    ${key('ArrowRight')}; ${keyUp('ArrowRight')}; await w(500); steps.right = [ro(), vt()]
    ${key('Home')}; ${keyUp('Home')}; await w(500); steps.home = [ro(), vt()]
    const ph1 = ${playhead}
    return { role: el.getAttribute('role'), label: el.getAttribute('aria-label'), min: el.getAttribute('aria-valuemin'), max: el.getAttribute('aria-valuemax'), orientation: el.getAttribute('aria-orientation'),
      tabIndex: el.tabIndex, tabPos: i, tabCount: focusables.length, focused: document.activeElement === el, focusVisible, outline, steps, playhead: [ph0, ph1],
      sliders: [...document.querySelectorAll('[data-testid="insp-surround"] .ui-slider .ui-label')].map((l) => l.textContent), alerts: window.__alerts.slice() }`)
  // undo: a held key (three repeats, one key up) is one step; Ctrl+Z once returns to front
  out.undo = await app.ev(`${pad}
    el.focus()
    ${key('ArrowLeft')}; await w(30); ${key('ArrowLeft', { repeat: true })}; await w(30); ${key('ArrowLeft', { repeat: true })}; await w(30); ${keyUp('ArrowLeft')}; await w(600)
    const held = ro()
    const undo = [...document.querySelectorAll('button')].find((b) => b.title?.startsWith('Undo') || b.getAttribute('aria-label')?.startsWith('Undo'))
    const undoTitle = undo?.title || undo?.getAttribute('aria-label') || null
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', code: 'KeyZ', ctrlKey: true, bubbles: true, cancelable: true })); await w(700)
    const afterOne = ro()
    return { held, afterOne, undoTitle }`)
  if (!/15° left/.test(out.undo.held)) fails.push('held key did not move 15° ' + out.undo.held)
  if (!/front/.test(out.undo.afterOne)) fails.push('one undo did not undo the whole held-key gesture ' + out.undo.afterOne)
  // a visible position for the shots
  await app.ev(`${pad} el.focus(); for (let i = 0; i < 6; i++) { ${key('ArrowLeft')}; await w(20) } ${keyUp('ArrowLeft')}; await w(600); return ro()`)

  for (const th of THEMES) {
    await app.ev(look(th))
    await app.ev(`${W} const el = document.querySelector('[data-testid="insp-surround-pad"]'); el.scrollIntoView({ block: 'center' }); el.focus(); await w(300); return true`)
    await app.shot(path.join(shotsDir, `uireview-r12b-surround-${th.id}-100.png`))
  }
  await app.ev(look(THEMES[0]))
  out.zoom = {}
  for (const s of [150, 200]) {
    await app.ev(zoom(s))
    out.zoom[s] = await app.ev(`${W} const el = document.querySelector('[data-testid="insp-surround-pad"]'); el.scrollIntoView({ block: 'center' }); await w(400); const r = el.getBoundingClientRect(); const ins = document.querySelector('[data-testid="music-inspector"]').getBoundingClientRect();
      const ro = document.querySelector('[data-testid="insp-surround-readout"]').getBoundingClientRect()
      return { pad: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)], inspector: [Math.round(ins.left), Math.round(ins.width)], vw: innerWidth, vh: innerHeight, padInside: r.top >= 0 && r.bottom <= innerHeight && r.right <= innerWidth, padInInspector: r.right <= ins.right + 1, readoutClipped: ro.right > ins.right + 1 }`)
    await app.shot(path.join(shotsDir, `uireview-r12b-surround-mirage-${s}.png`))
  }
  await app.ev(zoom(100))

  // locked track
  await app.ev(`${W} const b = [...document.querySelectorAll('[data-testid="arr-track-select"]')][1]; b?.click(); await w(700); return !!b`)
  await app.ev(openSection('Locked 2'))
  out.locked = await app.ev(`${W} window.__alerts = []; const el = document.querySelector('[data-testid="insp-surround-pad"]'); if (!el) return { pad: false }
    el.scrollIntoView({ block: 'center' }); el.focus(); const ro = () => document.querySelector('[data-testid="insp-surround-readout"]').textContent
    const before = ro(); ${key('ArrowLeft')}; await w(200); const during = ro(); ${keyUp('ArrowLeft')}; await w(700)
    return { pad: true, ariaDisabled: el.getAttribute('aria-disabled'), before, during, after: ro(), alerts: window.__alerts.slice(), sliderDisabled: [...document.querySelectorAll('[data-testid="insp-surround"] input')].map((i) => i.disabled) }`)
  await app.shot(path.join(shotsDir, 'uireview-r12b-surround-locked-mirage.png'))
} catch (e) {
  out.error = String(e)
  fails.push(String(e))
}
if (app) await app.stop()
out.fails = fails
console.log(JSON.stringify(out, null, 1))
console.log(fails.length ? `FAIL ${fails.length}` : 'PASS')
