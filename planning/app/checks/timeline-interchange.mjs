// check: oneoff owner=timeline-interchange retire-after=never
// FEATURE-timeline-interchange-roundtrip-and-shots cp1/cp2: real app, isolated data (%TEMP%), a COPY of the tm fixtures.
// Builds a two-panel project (video clip + photo, split screen), then:
//  - File › Export submenu lists "Timeline for other editors…" and "Send timeline to…";
//  - Export timeline (answered by MM_TEST_SAVE_TIMELINE) writes .otio, .xml and .edl; the result dialog lists the not-translated items;
//  - Send timeline to… lists DaVinci Resolve (or the "none found" text); picking it saves the file (the harness never starts programs).
// Shots: planning/app/shots/timeline-interchange-<menu|result|send>-<theme>-<size>.png for mirage/light/hc. The three timeline
// files are kept in the printed folder (under %TEMP%) for importing into a real editor.
// Run (after `npm run build`): powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/timeline-interchange.mjs [1366x768|1440x900]
import { existsSync, mkdtempSync, readFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'

const size = process.argv[2] ?? '1366x768'
const THEMES = [
  { id: 'mirage', skin: 'mirage', theme: 'dark' },
  { id: 'light', skin: 'mirage', theme: 'light' },
  { id: 'hc', skin: 'mirage', theme: 'dark', contrast: 'high' }
]
const scratch = mkdtempSync(path.join(os.tmpdir(), 'mm-interchange-'))
const results = []
const check = (name, pass, detail) => {
  results.push({ name, pass: !!pass, detail })
  console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? ''))
}
const shots = []

// Mutated between launches: startFresh reads opts.env at every launch.
const env = { MM_TEST_WINDOW_SIZE: size, MM_TEST_SAVE_TIMELINE: path.join(scratch, 'Interchange.otio') }
const app = await startFresh({ port: 9531, env })
const look = (t) =>
  app.ev(`const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.theme)}; ${t.contrast ? `r.dataset.contrast = 'high'` : `delete r.dataset.contrast`}; await new Promise((x) => setTimeout(x, 400)); return true`)
const shoot = async (kind) => {
  for (const t of THEMES) {
    await look(t)
    const f = path.join(shotsDir, `timeline-interchange-${kind}-${t.id}-${size}.png`)
    await app.shot(f)
    shots.push(f)
  }
  await look(THEMES[0])
}
/** File › Export submenu open; returns the submenu labels. */
const openExportSub = () =>
  app.ev(`
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await wait(200);
const file = [...document.querySelectorAll('.menubar-btn')].find((x) => x.textContent.trim() === 'File');
if (!file) return null;
file.click(); await wait(600);
const row = [...document.querySelectorAll('button[role="menuitem"][aria-haspopup="menu"]')].find((b) => b.querySelector('.menu-label')?.textContent.trim() === 'Export');
if (!row) return { rows: [...document.querySelectorAll('[role="menuitem"]')].map((i) => i.textContent.trim()) };
row.click(); await wait(500);
const sub = row.parentElement.querySelectorAll('.menu-label');
return { sub: [...sub].map((s) => s.textContent.trim()).filter((s) => s !== 'Export') };`)
const pick = (label) =>
  app.ev(`const b = [...document.querySelectorAll('button[role="menuitem"]')].find((x) => x.querySelector('.menu-label')?.textContent.trim() === ${JSON.stringify(label)});
    if (!b || b.disabled) return false; b.click(); await new Promise((r) => setTimeout(r, 300)); return true`)
const resultDialog = () =>
  app.ev(`for (let i = 0; i < 40 && !document.querySelector('[data-testid="midi-file-message"]'); i++) await new Promise((r) => setTimeout(r, 250));
    const d = document.querySelector('[data-testid="midi-file-message"]')?.closest('[role="dialog"], .ui-dialog');
    return d ? { title: d.querySelector('h1, h2, .ui-dialog-title')?.textContent.trim() ?? '', message: d.querySelector('[data-testid="midi-file-message"]').textContent, warnings: [...d.querySelectorAll('[data-testid="midi-file-warnings"] li')].map((l) => l.textContent) } : null`)
const closeResult = () => app.ev(`document.querySelector('[data-testid="midi-file-ok"]')?.click(); await new Promise((r) => setTimeout(r, 400)); return !document.querySelector('[data-testid="midi-file-ok"]')`)

try {
  const made = await app.makeProject({
    name: 'Interchange',
    resolution: '1920x1080',
    fps: 30,
    sceneLength: 4,
    panels: [
      { rect: { x: 0, y: 0, w: 0.5, h: 1 }, media: 'videos/clip01.mp4', mediaInfo: { width: 640, height: 360, naturalDuration: 6 } },
      { rect: { x: 0.5, y: 0, w: 0.5, h: 1 }, media: 'images/photo01.png' }
    ]
  })
  await app.open(made)
  await wait(1500)

  for (const ext of ['otio', 'xml', 'edl']) {
    const out = path.join(scratch, `Interchange.${ext}`)
    if (ext !== 'otio') {
      env.MM_TEST_SAVE_TIMELINE = out
      await app.open(made)
      await wait(1500)
    }
    const menu = await openExportSub()
    if (ext === 'otio') {
      check('File › Export lists both timeline rows', menu?.sub?.includes('Timeline for other editors…') && menu?.sub?.includes('Send timeline to…'), menu)
      await shoot('menu')
    }
    check(`${ext}: Timeline for other editors… clicked`, await pick('Timeline for other editors…'))
    const r = await resultDialog()
    // (The fixture builder marks media hasAudio: false, so the panel sound track is correctly left out.)
    check(`${ext}: result dialog says Saved and lists not-translated items`, r && new RegExp(`^Saved Interchange\\.${ext} \\(2 video tracks, 0 sound tracks\\)`).test(r.message) && r.warnings.some((w) => /Split-screen/.test(w)), r)
    check(`${ext}: file written`, existsSync(out), out)
    if (existsSync(out)) {
      const text = readFileSync(out, 'utf8')
      const shape =
        ext === 'otio' ? (() => { try { const j = JSON.parse(text); return j.OTIO_SCHEMA === 'Timeline.1' && j.name === 'Interchange' && j.tracks?.children?.length === 2 } catch { return false } })()
        : ext === 'xml' ? /<xmeml version="5">/.test(text) && /<name>Interchange<\/name>/.test(text) && (text.match(/<clipitem /g) ?? []).length === 2 && !/<audio><channelcount>/.test(text)
        : /^TITLE: Interchange\r?$/m.test(text) && /^001 /m.test(text)
      check(`${ext}: file has the expected structure`, shape, { bytes: text.length })
    }
    if (ext === 'otio') {
      // 3514gb1a item 1: the next step names the import menus (a timeline is imported, not opened).
      check('result names the import menus', r && r.message.includes('Import it in your editor (DaVinci Resolve: File › Import › Timeline…; Premiere Pro: File › Import…).'), r?.message)
      const lines = await app.ev(`const m = document.querySelector('[data-testid="midi-file-message"]'); const lh = parseFloat(getComputedStyle(m).lineHeight) || 18; return Math.round(m.getBoundingClientRect().height / lh)`)
      console.log('result message lines', lines)
      await shoot('result')
    }
    await closeResult()
  }

  // Send timeline to… (the file goes to MM_TEST_SAVE_TIMELINE; with test hooks no program is started).
  env.MM_TEST_SAVE_TIMELINE = path.join(scratch, 'Interchange-send.otio')
  await app.open(made)
  await wait(1500)
  await openExportSub()
  check('Send timeline to… clicked', await pick('Send timeline to…'))
  const send = await app.ev(`for (let i = 0; i < 40 && !document.querySelector('[data-testid="send-timeline-apps"], [data-testid="send-timeline-none"]'); i++) await new Promise((r) => setTimeout(r, 250));
    await new Promise((r) => setTimeout(r, 200));
    const first = document.querySelector('[data-testid="send-timeline-apps"] [role="listitem"] button');
    return { apps: [...document.querySelectorAll('[data-testid="send-timeline-apps"] [role="listitem"]')].map((a) => a.textContent.trim()), details: [...document.querySelectorAll('[data-testid="send-timeline-app-detail"]')].map((d) => d.textContent.trim()), firstFocused: !!first && document.activeElement === first, none: document.querySelector('[data-testid="send-timeline-none"]')?.textContent ?? null }`)
  check('Send dialog lists DaVinci Resolve or says none found', send.apps.some((a) => /Resolve/.test(a)) || !!send.none, send)
  if (send.apps.length) {
    // 3514gb1a items 2 and 3: each row says the file type and that it starts the editor; focus starts on the first editor.
    check('Send rows show file type and "starts <editor>"', send.details.length === send.apps.length && send.details.every((d) => /^(OTIO|FCP 7 XML|EDL) file · starts .+/.test(d)) && send.details.some((d) => d === 'OTIO file · starts DaVinci Resolve'), send.details)
    check('Send dialog focuses the first editor row', send.firstFocused, send)
  }
  // 3514gb1a item 5: the "none found" text gives the full menu path (this PC has Resolve, so the state is checked by its string).
  const noneText = send.none ?? (readFileSync(path.resolve('src/renderer/src/store/timelineInterchange.ts'), 'utf8').match(/NO_TIMELINE_APPS_TEXT =\s*'([^']+)'/)?.[1] ?? '')
  check('"None found" text names File › Export › Timeline for other editors…', noneText.includes('Use File › Export › Timeline for other editors… to save a file for any editor.'), noneText)
  await shoot('send')
  if (send.apps.length) {
    await app.ev(`[...document.querySelectorAll('[data-testid="send-timeline-apps"] [role="listitem"] button, [data-testid="send-timeline-apps"] [role="listitem"] [role="button"]')][0]?.click(); await new Promise((r) => setTimeout(r, 300)); return true`)
    const r = await resultDialog()
    check('Send: result dialog names the editor and its import menu', r && /is starting: choose .+ there/.test(r.message), r)
    check('Send: file written', existsSync(env.MM_TEST_SAVE_TIMELINE), env.MM_TEST_SAVE_TIMELINE)
    await shoot('send-result')
    await closeResult()
  }
} catch (e) {
  check('script error', false, String(e?.stack ?? e))
} finally {
  await app.stop()
  console.log(JSON.stringify({ size, scratch, shots: shots.length, pass: results.every((r) => r.pass) }))
  process.exit(results.every((r) => r.pass) ? 0 : 1)
}
