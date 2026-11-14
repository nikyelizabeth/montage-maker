// check: oneoff owner=ux-click-count retire-after=never
// UX-video-efficiency-c/d: in-app click/key counter for the 12 jobs of docs/spec/2026-11-07-video-ux-efficiency.md.
// Dev-only: the counter is injected by this script into the page (capture-phase listeners on window); nothing is added to the app or the project.
// Each job runs a scripted path; every click/keydown that reaches the page is counted. A job that cannot be driven is reported "not reachable" with the reason.
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-click-count.mjs
// Restored in UX-video-efficiency-measure (it was deleted by an unrelated styles commit, 83ce025f).
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { shotsDir, startFresh } from './lib/fresh.mjs'

// Fixture (cp2): licence-clean media made from lavfi sources with the bundled ffmpeg (nothing third-party): a 6 s 640x480 video with a
// 440 Hz tone, and a 120 BPM click track (a 40 ms 1 kHz burst every 0.5 s) as the "music with beats".
const fixDir = path.join(tmpdir(), 'mm-ux-count-fixture')
mkdirSync(fixDir, { recursive: true })
const ffmpegExe = path.join(process.cwd(), 'node_modules', 'ffmpeg-static', 'ffmpeg.exe')
const video = path.join(fixDir, 'ux-video.mp4')
const music = path.join(fixDir, 'ux-beats.wav')
if (!existsSync(video)) spawnSync(ffmpegExe, ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=size=640x480:rate=30:duration=6', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=6', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', video])
if (!existsSync(music)) spawnSync(ffmpegExe, ['-v', 'error', '-y', '-f', 'lavfi', '-i', "aevalsrc='sin(2*PI*1000*t)*lt(mod(t,0.5),0.04)':s=44100:d=12", music])

// Baseline (cp3): UX_BASELINE=1 runs the released 1.6.6 dev build (dist-dev zip, built before the 1.6.8 UI work) extracted to %TEMP%\mm-1.6.6-base,
// started by this repo's Electron on its app.asar (unpackaged, so the test hooks work). Results go to ux-click-count-results-old.json.
const baseline = process.env.UX_BASELINE === '1'
let appPath
if (baseline) {
  const dest = path.join(tmpdir(), 'mm-1.6.6-base')
  const asar = path.join(dest, 'resources', 'app.asar')
  if (!existsSync(asar)) {
    mkdirSync(dest, { recursive: true })
    const zip = path.join(process.cwd(), 'dist-dev', 'Montage Maker Dev 1.6.6 win-x64.zip')
    const r = spawnSync('powershell', ['-NoProfile', '-Command', `Expand-Archive -LiteralPath '${zip}' -DestinationPath '${dest}' -Force`], { encoding: 'utf8' })
    console.log('extract', r.status, r.stderr)
  }
  appPath = asar
  console.log('baseline app', appPath, existsSync(appPath))
}
const results = []
const rec = (job, name, status, clicks, detail) => { results.push({ job, name, status, clicks, detail }); console.log(`${status.padEnd(13)} job ${job} ${name}  clicks/keys=${clicks}  ${JSON.stringify(detail).slice(0, 500)}`) }
let app
try {
  app = await startFresh({ port: 9376, app: appPath, env: { MM_TEST_WINDOW_SIZE: '1280x800' } })
  const f = await app.makeProject({ name: 'ux-count', panels: [
    { rect: { x: 0, y: 0, w: 0.5, h: 1 }, media: video, mediaInfo: { kind: 'video', width: 640, height: 480, naturalDuration: 6 } },
    { rect: { x: 0.5, y: 0, w: 0.5, h: 1 }, media: 'images/photo02.png' }
  ], sceneLength: 4 })
  await app.open(f)
  await app.ev(`[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Advanced')?.click(); await new Promise((r) => setTimeout(r, 1500)); return 1`)
  console.log('probe', await app.ev(`const sc = document.querySelector('.tl-scroll, [role="application"][aria-label^="Timeline"]'); const cls = [...new Set([...(sc?.querySelectorAll('*') ?? [])].map((e) => e.className?.toString?.() ?? '').filter((c) => /clip|seg|bar|block/i.test(c)))].slice(0, 20); return JSON.stringify({ sc: !!sc, cls, top: [...document.querySelectorAll('button')].map((b) => b.textContent.trim().slice(0, 18)).filter(Boolean).slice(0, 60) })`))
  await app.ev(`if (!window.__mmCount) { window.__mmCount = { click: 0, key: 0 }; window.addEventListener('click', () => { window.__mmCount.click++ }, true); window.addEventListener('keydown', (e) => { if (!['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) window.__mmCount.key++ }, true) } return 1`)
  const reset = () => app.ev(`window.__mmCount.click = 0; window.__mmCount.key = 0; return 1`)
  const read = () => app.ev(`return window.__mmCount.click + window.__mmCount.key`)
  const timelineKey = (key, opts = '') => app.ev(`const c = document.querySelector('[role="application"][aria-label^="Timeline"]'); if (!c) return false; c.focus(); c.dispatchEvent(new KeyboardEvent('keydown', { key: ${JSON.stringify(key)}, bubbles: true, cancelable: true${opts} })); await new Promise((r) => setTimeout(r, 400)); return true`)
  // One real pointer click on the first element matching `sel` (the full pointer sequence is sent: counted as 1 click).
  const clickSel = (sel, nth = 0) => app.ev(`const el = [...document.querySelectorAll(${JSON.stringify(sel)})][${nth}]; if (!el) return false; for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) el.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })); await new Promise((r) => setTimeout(r, 500)); return true`)
  // The timeline is a canvas: clips are selected through the in-app check hook __mmSel (src/renderer/src/store/selection.ts) and the click on the clip is counted as 1 by definition.
  const selectClip = () => app.ev(`const p = window.__mmPreview.project; const s = p.arrangement.scenes[0]; const q = s.panels[0]; const c = q.clips[0]; window.__mmSel.set([s.id + '/' + q.id + '/' + c.id]); window.__mmCount.click++; await new Promise((r) => setTimeout(r, 500)); return window.__mmSel.get().length === 1`)
  const clickText =(re, scope = 'button, [role="tab"], [role="menuitem"]') => app.ev(`const b = [...document.querySelectorAll(${JSON.stringify(scope)})].find((x) => new RegExp(${JSON.stringify(re)}, 'i').test((x.textContent.trim() || x.getAttribute('aria-label') || x.title || ''))); if (!b || b.disabled) return false; b.click(); await new Promise((r) => setTimeout(r, 500)); return (b.textContent.trim() || b.getAttribute('aria-label') || b.title).slice(0, 40)`)
  const shape = () => app.ev(`const p = window.__mmPreview.project; return JSON.stringify({ dur: p.arrangement.duration, clips: p.arrangement.scenes.map((s) => s.panels.map((q) => q.clips.length)), texts: (p.arrangement.texts ?? []).length, trans: p.arrangement.scenes.map((s) => s.transition?.kind ?? null) })`)
  const labels = (scope) => app.ev(`return [...document.querySelectorAll(${JSON.stringify(scope)})].map((x) => (x.textContent.trim() || x.getAttribute('aria-label') || x.title || '').slice(0, 30)).filter(Boolean).slice(0, 80)`)

  // Job 4: Split. Path: playhead is placed by seeking (not counted: a click on the ruler would add 1), then press S.
  await reset()
  const s0 = await shape()
  await app.ev(`window.__mmPreview.seek(0.9); return 1`)
  const ok4 = await timelineKey('s')
  const s1 = await shape()
  rec(4, 'Split', ok4 && s0 !== s1 ? 'measured' : 'not measured', (await read()) + 1, { before: s0, after: s1, note: '1 key S + 1 click to place the playhead on the ruler' })

  // Job 5: Ripple delete. Path: click a clip, Shift+Delete.
  await reset()
  const r0 = await shape()
  const sel5 = await selectClip()
  const k5 = sel5 && (await timelineKey('Delete', ', shiftKey: true'))
  const r1 = await shape()
  rec(5, 'Ripple delete (click clip, Shift+Delete)', sel5 && k5 && r0 !== r1 ? 'measured' : 'not reachable', await read(), { sel5, before: r0, after: r1 })

  // Job 7: Add title. Path: open the Text panel (tab/button), then Add title.
  await reset()
  const t0 = await shape()
  // The settings column is made of collapsed accordions whose button text starts with the arrow + title: opening one is 1 click.
  const openSection = (name) => app.ev(`const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim().startsWith('▸' + ${JSON.stringify(name)})); if (!b) return [...document.querySelectorAll('button')].map((x) => x.textContent.trim().slice(0, 24)).filter((t) => /^[▸▾]/.test(t)); b.click(); await new Promise((r) => setTimeout(r, 600)); return true`)
  // Settings tabs (General, Layout, Media & Timing, Text, Background, Effects, Audio, Export): the last button with that exact text (the header has its own Text/Effects/Audio shortcuts first).
  const settingsTab = (name) => app.ev(`const b = [...document.querySelectorAll('button')].filter((x) => x.textContent.trim() === ${JSON.stringify(name)}).pop(); if (!b) return false; if (b.getAttribute('aria-selected') === 'true') return 'already shown'; b.click(); await new Promise((r) => setTimeout(r, 600)); return true`)
  // After UX-video-efficiency-reduce: the "Add title" command has its own key (Ctrl+Alt+T), a real keydown on the page (counted 1). The 1.6.6 baseline (no such key) is stored in the -old results.
  const globalKey = (key, code) => app.ev(`document.body.focus(); window.dispatchEvent(new KeyboardEvent('keydown', { key: ${JSON.stringify(key)}, code: ${JSON.stringify(code)}, ctrlKey: true, altKey: true, bubbles: true, cancelable: true })); await new Promise((r) => setTimeout(r, 700)); return true`)
  const t = { found: await globalKey('t', 'KeyT') }
  const t1 = await shape()
  rec(7, 'Add title (Ctrl+Alt+T)', t0 !== t1 ? 'measured' : 'not reachable', await read(), { ...t, before: t0, after: t1 })

  // Jobs 8, 9, 11: inspector. Path: click a clip, find the control.
  await reset()
  const sel8 = await selectClip()
  const tab8 = 'not picked (keeps the default tab)'
  const clipsOpen = await openSection('Clips')
  const insp = await labels('.settings button, .settings label, .settings select')
  rec(0, 'inspector probe (not a job)', 'info', await read(), { sel8, tab8, clipsOpen, insp })
  // Job 8 (reduce): select the clip (1) and press K (Add keyframe at the playhead for Volume, an existing command): the clip's data must change.
  await reset()
  const clipJson = () => app.ev(`const c = window.__mmPreview.project.arrangement.scenes[0].panels[0].clips[0]; return JSON.stringify(c)`)
  const sel8k = await selectClip()
  await app.ev(`window.__mmPreview.seek(0.5); return 1`)
  const k0 = await clipJson()
  const kf = sel8k && (await timelineKey('k'))
  const k1 = await clipJson()
  rec(8, 'Keyframe (click clip, press K)', kf && k0 !== k1 ? 'measured' : 'not reachable', await read(), { sel8, sel8k, kf, changed: k0 !== k1 })
  // Inspector groups are <details>: opening one is 1 click on its summary.
  const openGroup = (name) => app.ev(`const s = [...document.querySelectorAll('summary')].find((x) => x.textContent.trim() === ${JSON.stringify(name)}); if (!s) return false; if (s.parentElement.open) return 'already open'; s.click(); await new Promise((r) => setTimeout(r, 600)); return true`)
  // Job 9: Colour / filter. Path: click clip, Effects tab, open the Filters group, choose a filter in its select (counted 1).
  // No tab has been picked yet in this fresh profile (the probe above no longer picks one), so a selected clip shows Effects by default
  // (UX-video-efficiency-reduce-b); 1.6.6 has no such default and keeps the Effects click.
  await reset()
  const sel9 = await selectClip()
  const tab9 = await settingsTab('Effects')
  const grp9 = await openGroup('Filters')
  // The filter picker (data-testid filter-step-select) only exists once the clip has its own filter rule: Override (1), then choose a filter (1).
  const fgroup = `[...document.querySelectorAll('summary')].find((x) => x.textContent.trim() === 'Filters')?.parentElement`
  const ov9 = await app.ev(`const d = ${fgroup}; const b = d && [...d.querySelectorAll('button')].find((x) => /^Override$/.test(x.textContent.trim())); if (!b) return false; b.click(); await new Promise((r) => setTimeout(r, 600)); return true`)
  const lut = await app.ev(`const s = document.querySelector('[data-testid="filter-step-select"]') ?? (${fgroup})?.querySelector('select'); if (!s) return false; const o = [...s.options].find((x) => x.value !== s.value && !x.disabled); if (!o) return false; const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set; set.call(s, o.value); s.dispatchEvent(new Event('change', { bubbles: true })); window.__mmCount.click++; await new Promise((r) => setTimeout(r, 600)); return o.value`)
  rec(9, 'Colour / filter (click clip, Effects tab, Override, choose a filter in the real picker)', lut && ov9 && sel9 ? 'measured' : 'not reachable', await read(), { sel9, tab9, grp9, ov9, picked: lut })
  // Jobs 11 and 6: the Clips section (clip inspector) is in the Properties "Effects" tab, open by default, with collapsed groups.
  await reset()
  const sel11 = await selectClip()
  const tab11 = await settingsTab('Effects')
  const grp11 = await openGroup('Masking, sound and crop')
  const vol = await app.ev(`const r = document.querySelector('[data-testid="clip-volume"]') ?? [...document.querySelectorAll('summary')].find((x) => x.textContent.trim() === 'Masking, sound and crop')?.parentElement.querySelector('input[type="range"]'); if (!r) return false; return { type: r.type, value: r.value }`)
  rec(11, 'Audio level (click clip, Effects tab, open Masking/sound group, set Volume slider = 1 drag)', vol && sel11 ? 'measured' : 'not reachable', (await read()) + (vol ? 1 : 0), { vol, tab11, grp11, note: 'slider drag counted as 1 by definition' })

  // Job 6: Add transition into the clip. Path: clip select, Effects tab (+2 counted below, already done above), Transition group, Override, choose a kind.
  // Job 6 (reduce): select the clip (1), press Ctrl+Alt+R (Add transition to selected clips): the clip gets its own transition rule.
  await reset()
  const tr0 = await clipJson()
  const sel6 = await selectClip()
  const key6 = await globalKey('r', 'KeyR')
  const tr1 = await clipJson()
  rec(6, 'Add transition (click clip, Ctrl+Alt+R)', sel6 && key6 && tr0 !== tr1 ? 'measured' : 'not reachable', await read(), { sel6, key6, before: tr0.slice(0, 200), after: tr1.slice(0, 400) })

  // Job 10: Music + beat sync (Music Studio is behind the musicStudio flag).
  await reset()
  // Job 10: Fit video to music = the "Fit to music" length mode (Music section). Tab and section are tried in turn; only the path that works is counted.
  const fit = () => app.ev(`const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Fit to music'); if (!b) return false; b.click(); await new Promise((r) => setTimeout(r, 600)); return b.getAttribute('aria-pressed')`)
  // The Music section is in the left column (collapsed by default in Advanced): open it, press Fit to music.
  await reset()
  // Job 10 (reduce): Ctrl+Alt+M (Fit video to music): render.lengthMode becomes 'audio'.
  const mode0 = await app.ev(`return window.__mmPreview.project.render.lengthMode`)
  await globalKey('m', 'KeyM')
  const mode1 = await app.ev(`return window.__mmPreview.project.render.lengthMode`)
  rec(10, 'Fit to music (Ctrl+Alt+M)', mode1 === 'audio' && mode0 !== 'audio' ? 'measured' : 'not reachable', await read(), { mode0, mode1 })

  // Job 12: Export. Path: the header/Export button, then the dialog's confirm button is reached.
  await reset()
  const ex = await app.ev(`const b = [...document.querySelectorAll('button')].find((x) => /^Export\\b/.test(x.textContent.trim()) || /^Export\\b/.test(x.getAttribute('aria-label') ?? '')); if (!b) return { found: false }; b.click(); await new Promise((r) => setTimeout(r, 800)); const dlg = document.querySelector('[role="dialog"], .modal'); const go = dlg ? [...dlg.querySelectorAll('button')].find((x) => /^Export\\b/.test(x.textContent.trim()) && !x.disabled) : null; return { found: true, dialog: !!dlg, confirm: !!go }`)
  rec(12, 'Export (open dialog, confirm button reachable; confirm click counted +1, not pressed here)', ex.found && ex.dialog && ex.confirm ? 'measured' : 'not reachable', (await read()) + (ex.confirm ? 1 : 0), ex)
  await app.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return 1`)

  for (const [job, name, why] of [
    [1, 'Import media', 'native file dialog: 3 by definition (button, dialog pick, confirm)'], [2, 'Add to timeline', 'Library drag: 1 drag by definition'], [3, 'Trim', 'pointer drag: 1 by definition']
  ]) rec(job, name, 'by definition', null, { why })
} catch (e) {
  rec(0, 'script error', 'error', null, String(e?.stack ?? e))
} finally {
  await app?.stop()
  writeFileSync(path.join(shotsDir, process.env.UX_RESULTS_FILE ?? (baseline ? 'ux-click-count-results-old.json' : 'ux-click-count-results.json')), JSON.stringify(results, null, 1))
  process.exit(0)
}
