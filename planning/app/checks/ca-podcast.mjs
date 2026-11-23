// check: oneoff owner=CA-podcast retire-after=never
// CA-podcast: Ctrl K > "Podcast interview" at 1280x800 in the Video Studio.
//  - menu row present; dialog opens from Ctrl K.
//  - two audio tracks (one file marked missing): pick Speaker 1 (track A) -> speaker + narration saved; Speaker 2 empty/missing shown truthfully.
//  - levels: podcast target button writes normalize -16; undo restores.
//  - chapters: three lines applied as markers (one undo step); undo removes them.
//  - shots: mirage, light, gray, hc.
// Run (after npm run build): powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ca-podcast.mjs
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const out = []
const log = (name, pass, detail) => {
  out.push({ name, pass, detail })
  console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail))
}
const clickJs = `const clk = (el) => { for (const t of ['pointerdown','mousedown','pointerup','mouseup','click']) el.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })) }; const sleep = (ms) => new Promise((r) => setTimeout(r, ms));`
const THEMES = [
  { id: 'mirage', skin: 'mirage', theme: 'dark' },
  { id: 'light', skin: 'mirage', theme: 'light' },
  { id: 'gray', skin: 'gray', theme: 'dark' },
  { id: 'hc', skin: 'mirage', theme: 'dark', contrast: 'high' }
]
let app
const undo = () => app.ev(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true })); await new Promise((r) => setTimeout(r, 700)); return 1`)
const setNative = (sel, v, proto = 'HTMLSelectElement') =>
  app.ev(`const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return false; Object.getOwnPropertyDescriptor(window.${proto}.prototype, 'value').set.call(el, ${JSON.stringify(v)}); el.dispatchEvent(new Event(${JSON.stringify(proto === 'HTMLSelectElement' ? 'change' : 'input')}, { bubbles: true })); await new Promise((r) => setTimeout(r, 500)); return true`)
const btn = (re) => app.ev(`${clickJs} const dlg = document.querySelector('[data-testid=podcast-dialog]')?.closest('[role=dialog]'); const b = [...(dlg ? dlg.querySelectorAll('button') : [])].find((x) => ${re}.test(x.textContent.trim()) && !x.disabled); if (b) clk(b); await sleep(600); return !!b`)

try {
  const env = { MM_TEST_WINDOW_SIZE: '1280x800' }
  const empty = path.join(tmpdir(), 'mm-h1-empty-cwd')
  mkdirSync(empty, { recursive: true })
  app = await startFresh({ port: 9393, env, cwd: empty })
  const proj = await app.makeProject({ name: 'ca-podcast', resolution: '1280x720', fps: 30, sceneLength: 3,
    panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'videos/clip01.mp4', mediaInfo: { width: 640, height: 360, naturalDuration: 3, kind: 'video' } }] })
  // Two-speaker fixture: track A points at an existing file, track B is marked missing.
  const pj = JSON.parse(readFileSync(proj, 'utf8'))
  const real = pj.media[0].path
  pj.audio = [
    { id: 'pa', path: real, name: 'guest-a.wav', duration: 60 },
    { id: 'pb', path: real + '.gone', name: 'guest-b.wav', duration: 60, missing: true }
  ]
  writeFileSync(proj, JSON.stringify(pj))
  await app.open(proj)
  await app.ev(`${clickJs} const b = [...document.querySelectorAll('nav.home-tabs button')].find((x) => x.textContent.trim() === 'Video Studio'); if (b) clk(b); await sleep(1500); return !!b`)

  const menu = await app.ev(`return { row: !!document.querySelector('[role=menubar]') || [...document.querySelectorAll('button')].some((b) => b.textContent.trim() === 'File') }`)
  log('menu row present', menu.row, menu)

  const ck = await app.ev(`
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', code: 'KeyK', ctrlKey: true, bubbles: true }));
    await new Promise((r) => setTimeout(r, 700));
    const dlg = document.querySelector('[role="dialog"][aria-label="Command Search"]'); const inp = dlg?.querySelector('input'); if (!inp) return { search: false };
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(inp, 'Podcast interview'); inp.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise((r) => setTimeout(r, 600));
    const rows = [...dlg.querySelectorAll('[role="option"], li, button')].map((x) => x.textContent.trim()).filter((t) => /Podcast interview/.test(t)).slice(0, 3);
    const row = [...dlg.querySelectorAll('[role="option"], li, button')].find((x) => /Podcast interview/.test(x.textContent));
    const all = [...dlg.querySelectorAll('[role="option"], li')].map((x) => x.textContent.trim().slice(0, 50)).slice(0, 5);
    if (row) for (const t of ['pointerdown','mousedown','pointerup','mouseup','click']) row.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 }));
    await new Promise((r) => setTimeout(r, 900));
    return { search: true, all, rows, open: !!document.querySelector('[data-testid=podcast-dialog]'), dialogs: [...document.querySelectorAll('[role=dialog]')].map((d) => d.getAttribute('aria-label') ?? d.textContent.slice(0, 60)), toast: document.querySelector('[role=status], .toast')?.textContent?.slice(0, 120) ?? null }`)
  log('Ctrl K opens the Podcast interview dialog', ck.search && ck.rows.length > 0 && ck.open, ck)

  // Speaker 1 = track A. The empty/missing state of slot 2 is shown as it is.
  const sel1 = '[data-testid=podcast-speaker-1] select'
  await setNative(sel1, 'pa')
  const a = await app.ev(`const t = window.__mmPreview.project.audio; return { a: t[0], b: t[1], s2: document.querySelector('[data-testid=podcast-speaker-2]')?.textContent ?? null }`)
  log('speaker 1 takes track A and lists it as narration', a.a.speaker === 1 && a.a.role === 'narration', a.a)
  log('empty speaker 2 says there is no track yet', /No track yet/i.test(a.s2 ?? '') && !a.b.speaker, a.s2)
  await setNative('[data-testid=podcast-speaker-2] select', 'pb')
  const b = await app.ev(`return { s2: document.querySelector('[data-testid=podcast-speaker-2]')?.textContent ?? null, sp: window.__mmPreview.project.audio[1].speaker }`)
  log('missing track B in slot 2 says the file is missing', b.sp === 2 && /missing/i.test(b.s2 ?? ''), b)
  await app.shot(path.join(shotsDir, 'ca-podcast-speakers.png'))

  // Levels: the long platform note is behind "?", the footer keeps the chapter actions reachable (review M1/M2).
  const m12 = await app.ev(`const d = document.querySelector('[data-testid=podcast-dialog]'); const dlg = d?.closest('[role=dialog]'); const foot = [...(dlg?.querySelectorAll('button') ?? [])].filter((x) => /^(Apply chapters|Add line at playhead)$/.test(x.textContent.trim())).map((x) => { const r = x.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight }); return { hint: !!d?.querySelector('[data-testid=podcast-levels-help]'), longNote: /Podcast platforms ask/.test(d?.textContent ?? ''), footerVisible: foot }`)
  log('levels note behind ? and chapter actions visible without scrolling', m12.hint && !m12.longNote && m12.footerVisible.length === 2 && m12.footerVisible.every(Boolean), m12)
  const lv0 = await app.ev(`return window.__mmPreview.project.render.audioMix?.normalize ?? null`)
  await btn(/^Set podcast target$/)
  const lv1 = await app.ev(`return window.__mmPreview.project.render.audioMix?.normalize ?? null`)
  log('podcast target writes -16 LUFS', lv1?.target === -16, { lv0, lv1 })
  await undo()
  const lv2 = await app.ev(`return window.__mmPreview.project.render.audioMix?.normalize ?? null`)
  log('undo restores the target', (lv2?.target ?? null) === (lv0?.target ?? null), { lv0, lv2 })
  await app.shot(path.join(shotsDir, 'ca-podcast-levels.png'))

  // Chapters.
  await setNative('[data-testid=podcast-dialog] textarea', '0:00 Intro\n0:30 Topic one\n1:10 Outro', 'HTMLTextAreaElement')
  const m0 = await app.ev(`return (window.__mmPreview.project.arrangement.markers ?? []).length`)
  await btn(/^Apply chapters$/)
  const m1 = await app.ev(`return (window.__mmPreview.project.arrangement.markers ?? []).map((m) => [m.t, m.name])`)
  log('three chapters written as markers', m0 === 0 && m1.length === 3 && m1[2][1] === 'Outro', { m0, m1 })
  await app.shot(path.join(shotsDir, 'ca-podcast-chapters.png'))
  await app.ev(`document.querySelector('[data-testid=podcast-dialog]')?.closest('[role=dialog]')?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await new Promise((r) => setTimeout(r, 400)); return 1`)
  await undo()
  const m2 = await app.ev(`return (window.__mmPreview.project.arrangement.markers ?? []).length`)
  log('one undo removes all chapters', m2 === 0, { m2 })

  // Themes.
  await app.ev(`${clickJs} document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', code: 'KeyK', ctrlKey: true, bubbles: true })); await sleep(600); const dlg = document.querySelector('[role="dialog"][aria-label="Command Search"]'); const inp = dlg?.querySelector('input'); if (inp) { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(inp, 'Podcast interview'); inp.dispatchEvent(new Event('input', { bubbles: true })); await sleep(600); const row = [...dlg.querySelectorAll('[role="option"], li, button')].find((x) => /Podcast interview/.test(x.textContent)); if (row) clk(row); await sleep(800) } return !!inp`)
  for (const t of THEMES) {
    await app.ev(`const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.theme)}; ${t.contrast ? `r.dataset.contrast = 'high'` : `delete r.dataset.contrast`}; await new Promise((x) => setTimeout(x, 500)); return 1`)
    const vis = await app.ev(`const d = document.querySelector('[data-testid=podcast-dialog]'); const r = d?.getBoundingClientRect(); return { open: !!d, inside: !!r && r.right <= innerWidth && r.bottom <= innerHeight + 400 }`)
    log(`dialog readable in ${t.id}`, vis.open, vis)
    await app.shot(path.join(shotsDir, `ca-podcast-${t.id}.png`))
  }
} catch (e) {
  log('check ran', false, String(e?.message ?? e))
} finally {
  await app?.stop()
}
const bad = out.filter((o) => !o.pass)
console.log(bad.length ? `FAILED ${bad.length}/${out.length}` : `ALL PASS ${out.length}`)
process.exit(bad.length ? 1 : 0)
