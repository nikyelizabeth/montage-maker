// check: oneoff owner=daw-e5a-plugin-editor retire-after=never
// DAW-E5a cp5 in-app check (isolated test instance: startFresh = temp MM_DATA; project files only in the run's temp work folder).
// The test-only Mirage Stub Gain VST3 (now with a minimal editor) is scanned from a user folder and inserted on an audio track.
// (a) Editor button -> the host's native editor window opens (main lists it detached; the mm-plugin-host process owns a window
//     titled "Mirage Stub Gain - <track>"); quit (graceful), relaunch on the project: the editor comes back at the saved place.
// (b) With the editor open, set a PIN and lock the profile: the editor is gone, no plugin host window is left, the app answers.
// Native window evidence: `tasklist /v` window titles of mm-plugin-host.exe (the editor is a native window outside the page, so
// page screenshots cannot show it). Needs: npm run build, npm run build:native. Run: npm run harness:plugineditor
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import os from 'node:os'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const repo = process.cwd()
const stub = path.join(repo, 'native', 'audio-service', 'build', 'mm_host_stub_gain_artefacts', 'Release', 'VST3', 'MirageStubGain.vst3')
const publicDocs = process.env.PUBLIC ? path.join(process.env.PUBLIC, 'Documents') : os.tmpdir()
const folder = path.join(publicDocs, 'MM Test VST3 E5a')
rmSync(folder, { recursive: true, force: true })
mkdirSync(folder, { recursive: true })
cpSync(stub, path.join(folder, 'MirageStubGain.vst3'), { recursive: true })

const dir = path.join(os.tmpdir(), 'mm-e5a')
mkdirSync(dir, { recursive: true })
const wav = path.join(dir, 'tone.wav')
{
  const sr = 48000, frames = sr * 20
  const buf = Buffer.alloc(44 + frames * 4)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + frames * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34)
  buf.write('data', 36); buf.writeUInt32LE(frames * 4, 40)
  for (let i = 0; i < frames; i++) { const v = Math.round(Math.sin((2 * Math.PI * 220 * i) / sr) * 0.4 * 32767); buf.writeInt16LE(v, 44 + i * 4); buf.writeInt16LE(v, 46 + i * 4) }
  writeFileSync(wav, buf)
}

/** Window titles of every running mm-plugin-host.exe ("N/A" = no visible top-level window). */
function hostWindows() {
  const r = spawnSync('tasklist', ['/v', '/fo', 'csv', '/nh', '/fi', 'imagename eq mm-plugin-host.exe'], { encoding: 'utf8' })
  return (r.stdout ?? '').split(/\r?\n/).filter((l) => l.startsWith('"mm-plugin-host')).map((l) => { const c = l.split('","'); return { pid: c[1], title: (c.at(-1) ?? '').replace(/"$/, '') } })
}

const results = []
const check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '')) }
const size = '1366x768'
const app = await startFresh({ port: 9439, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size, MM_TEST_PLUGIN_FOLDERS: folder, MM_TEST_PICK_AUDIO: wav } })
const file = app.path('e5a-song.montage.json')
const poll = async (body, n = 80) => { for (let i = 0; i < n; i++) { const v = await app.ev(body).catch(() => null); if (v) return v; await wait(200) } return null }
const menu = (top, re) => app.ev(`
  const wait = (ms) => new Promise((r) => setTimeout(r, ms))
  const t = [...document.querySelectorAll('[role="menubar"] [role="menuitem"]')].find((e) => e.textContent.trim() === ${JSON.stringify(top)})
  if (!t) return 'no top menu'
  t.click(); await wait(300)
  const it = [...document.querySelectorAll('[role="menu"] [role^="menuitem"]')].find((e) => new RegExp(${JSON.stringify(re)}).test(e.textContent.trim()))
  if (!it) { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return 'no item' }
  it.click(); await wait(500)
  return 'clicked'`, 15000)
const closeDialog = () => app.ev(`[...document.querySelectorAll('[role="dialog"] .ui-dialog-actions button')].find((b) => b.textContent.trim() === 'Close')?.click(); await new Promise((r) => setTimeout(r, 300)); return true`)
const openSlots = async () => { await app.ev(`document.querySelector('[data-testid="mixer-chips"][data-plugins]')?.click(); return true`); return poll(`return !!document.querySelector('[data-testid="plugin-slots"]')`, 30) }
const PLAYING = `return document.querySelector('[data-testid="transport-play"]')?.getAttribute('aria-pressed') === 'true'`
const playBriefly = async () => {
  for (let i = 0; i < 4 && !(await app.ev(PLAYING)); i++) { await app.ev(`document.querySelector('[data-testid="transport-play"]').click(); return true`); if (await poll(PLAYING, 20)) break }
  await wait(2000)
  if (await app.ev(PLAYING)) await app.ev(`document.querySelector('[data-testid="transport-play"]').click(); return true`)
  await wait(500)
}
const slotReady = () => poll(`const s = document.querySelector('[data-testid="plugin-slot"]'); return s?.dataset.state === 'ready' || s?.dataset.state === 'restarted' ? s.dataset.state : null`, 60)
const editorList = () => app.ev(`return await window.api.plugins.editorList()`)
// tasklist names a process's top-level window whether it is shown or hidden (the hidden JUCE message window shows as
// "JUCEWindow"): this proves the editor window exists; shown vs hidden is proven by mm-plugin-host-test (IsWindowVisible).
const stubWin = (re = /Mirage ?Stub ?Gain - /) => hostWindows().find((w) => re.test(w.title))

try {
  await wait(1500)
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); await new Promise((r) => setTimeout(r, 800)); return true`)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); await new Promise((r) => setTimeout(r, 2500)); return true`)
  check('Add audio... (test pick)', await app.ev(`const b = document.querySelector('[data-testid="music-empty-add-audio"]'); b?.click(); await new Promise((r) => setTimeout(r, 3500)); return !!b`))
  check('audio track strip in the mixer', await poll(`return !!document.querySelector('[data-testid="mixer-strip"]')`, 30))
  const m1 = await menu('Tools', '^Plugins')
  check('Tools > Plugins... opens', m1 === 'clicked' && await poll(`return !!document.querySelector('[data-testid="plugin-browser"]')`), m1)
  await app.ev(`document.querySelector('[data-testid="plugin-scan"]').click();return true`)
  check('scan lists the stub as Found', !!(await poll(`const r = [...document.querySelectorAll('[data-testid="plugin-list"] tbody tr')].map((x) => x.innerText).find((x) => /Stub ?Gain/i.test(x)); return r && /\\bFound\\b/.test(r) ? r : null`, 150)))
  await closeDialog()
  check('Plugins dialog opens', await openSlots())
  const opts = await app.ev(`const s = document.querySelector('[data-testid="plugin-slot-insert"]'); const sel = s?.tagName === 'SELECT' ? s : s?.querySelector('select'); return sel ? [...sel.options].map((o) => ({ v: o.value, t: o.textContent })) : null`)
  const pick = (opts ?? []).find((o) => /Stub ?Gain/i.test(o.t))
  if (pick) await app.ev(`const s = document.querySelector('[data-testid="plugin-slot-insert"]'); const sel = s.tagName === 'SELECT' ? s : s.querySelector('select'); const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set; set.call(sel, ${JSON.stringify(pick?.v ?? '')}); sel.dispatchEvent(new Event('change', { bubbles: true })); return true`)
  check('stub inserted', await poll(`return document.querySelector('[data-testid="plugin-slot"]')?.dataset.status === 'ok'`, 30))
  await closeDialog()
  const hasSlot = `const s = await window.api.getSession(); return !!s?.project?.music?.tracks?.some((t) => t.pluginSlots?.length)`
  check('recovery session holds the slot', await poll(hasSlot, 450))
  const first = await app.ev(`return await window.api.saveProject((await window.api.getSession()).project, { filePath: ${JSON.stringify(file)} })`, 20000)
  check('project written to the work folder', first === file, first)

  // (a) reopen on the file (main opens it, so it knows its protection), run the slot, open the editor
  await app.open(file, { music: true })
  check('reopened: mixer strip', await poll(`return !!document.querySelector('[data-testid="mixer-strip"]')`, 40))
  await playBriefly()
  await openSlots()
  check('slot running in the service', await slotReady())
  const btn = await app.ev(`const b = document.querySelector('[data-testid="plugin-slot-editor"]'); return b ? { label: b.getAttribute('aria-label'), disabled: b.disabled } : null`)
  check('slot row has an enabled Editor button', btn && !btn.disabled && /Show Mirage ?Stub ?Gain editor/.test(btn.label ?? ''), btn)
  await app.ev(`document.querySelector('[data-testid="plugin-slot-editor"]').click(); return true`)
  const shown = await poll(`const l = await window.api.plugins.editorList(); return Array.isArray(l) && l[0]?.state === 'detached' ? l[0] : null`, 40)
  check('main lists the editor as detached (shown)', !!shown, shown)
  let win = null
  for (let i = 0; i < 40 && !win; i++) { win = stubWin(); if (!win) await wait(250) }
  check('the plugin host shows the native editor window (title names plugin + track)', !!win && /Mirage ?Stub ?Gain - Audio 1/.test(win.title), hostWindows())
  await wait(800) // host bounds event -> main's list (DIP)
  const placed = (await editorList())?.[0]
  check('editor placement known after the host reported it', !!placed?.bounds && placed.bounds.width > 100, placed)
  await app.shot(path.join(shotsDir, `daw-e5a-slot-editor-open-${size}.png`))
  await closeDialog()
  const dock = await poll(`const r = document.querySelector('[data-testid="plugin-editor-row"]'); return r ? { state: r.dataset.state, text: r.innerText.replace(/\\s+/g, ' ').trim() } : null`, 20)
  check('music dock lists the editor (plugin, track, Dock, Close)', dock?.state === 'detached' && /Mirage ?Stub ?Gain/.test(dock.text) && /Dock/.test(dock.text) && /Close/.test(dock.text), dock)
  await app.shot(path.join(shotsDir, `daw-e5a-dock-list-${size}.png`))
  // Dock (park) from the list: window hidden, plugin keeps running; then Show again from the list
  await app.ev(`document.querySelector('[data-testid="plugin-editor-dock"]').click(); return true`)
  const parked = await poll(`const r = document.querySelector('[data-testid="plugin-editor-row"]'); return r?.dataset.state === 'parked' ? r.innerText.replace(/\\s+/g, ' ').trim() : null`, 20)
  await wait(600)
  check('Dock parks the editor (listed as Docked with Show)', !!parked && /Docked/.test(parked) && /Show/.test(parked), parked)
  check('parked: the plugin keeps running (same host process, slot still ready)', stubWin()?.pid === win?.pid && (await app.ev(`return (await window.api.plugins.testInstrumentStatus?.())?.ok !== false`)), hostWindows())
  await app.shot(path.join(shotsDir, `daw-e5a-dock-list-parked-${size}.png`))
  await app.ev(`document.querySelector('[data-testid="plugin-editor-show"]').click(); return true`)
  const again = await poll(`const l = await window.api.plugins.editorList(); return Array.isArray(l) && l[0]?.state === 'detached'`, 20)
  check('Show from the dock list opens the window again (listed detached, same host)', !!again && stubWin()?.pid === win?.pid, hostWindows())
  await wait(800)
  const saved = (await editorList())?.[0]

  // quit (graceful, like closing the window) -> plugineditors.json written; relaunch on the project -> restored
  await app.restart({ graceful: true })
  check('graceful quit', app.lastGraceful === true, app.lastGraceful)
  const pe = path.join(app.data, 'plugineditors.json')
  const savedFile = existsSync(pe) ? JSON.parse(readFileSync(pe, 'utf8')) : null
  const entry = savedFile ? Object.values(savedFile.projects ?? {}).flat()[0] : null
  check('plugineditors.json holds the editor (key, detached, bounds; no names or paths)', entry?.state === 'detached' && /^pluginEditor:t\./.test(entry.key) && !/Stub|Gain|\\\\|montage/i.test(JSON.stringify(savedFile)), savedFile)
  check('no plugin host window after quit', !stubWin(), hostWindows())
  // The user moved the window before quitting (a native drag the harness cannot do): the saved place is set to 300,220 (DIP).
  // The host's own move reports are proven by mm-plugin-host-test; this proves the relaunch uses the saved place.
  if (entry) { entry.bounds = { ...entry.bounds, x: 300, y: 220 }; writeFileSync(pe, JSON.stringify(savedFile)) }
  const moved = entry ? { ...entry.bounds } : null
  await app.open(file, { music: true })
  await poll(`return !!document.querySelector('[data-testid="mixer-strip"]')`, 40)
  await playBriefly() // the slot sync after the project opened restores its editors
  const restored = await poll(`const l = await window.api.plugins.editorList(); return Array.isArray(l) && l[0]?.state === 'detached' ? l[0] : null`, 60)
  check('relaunch: editor restored (detached)', !!restored, restored)
  let back = null
  for (let i = 0; i < 40 && !back; i++) { back = stubWin(); if (!back) await wait(250) }
  check('relaunch: the native editor window is back', !!back, hostWindows())
  await wait(800)
  const now = (await editorList())?.[0]
  const near = (a, b) => Math.abs(a - b) <= 2
  check('relaunch: restored at the saved place (300,220), host-reported rect agrees', !!now && !!moved && near(now.bounds.x, moved.x) && near(now.bounds.y, moved.y), { lastShown: saved?.bounds, savedPlace: moved, now: now?.bounds })

  // (b) lock with the editor open: editor gone, no plugin window, no crash
  check('PIN set', await app.ev(`const r = await window.api.security.setPrimary('', 'pin', '7391'); return r === undefined || r === true || r?.ok !== false`, 30000))
  await wait(1000)
  check('editor still open before the lock', !!stubWin(), hostWindows())
  await app.ev(`await window.api.security.lock(); return 1`)
  await wait(2500)
  check('locked: no plugin host window left', !stubWin(/./), hostWindows())
  check('locked: app answers (no crash)', (await app.ev('return 1 + 1').catch(() => null)) === 2)
  await app.shot(path.join(shotsDir, `daw-e5a-locked-${size}.png`))
} catch (error) {
  check('harness completed', false, { error: String(error) })
  await app.shot(path.join(shotsDir, 'daw-e5a-failure.png')).catch(() => {})
} finally {
  await app.stop()
  await wait(1000)
  try { rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 }) } catch (e) { console.log('NOTE test folder not removed yet:', String(e)) }
}
const failed = results.filter((r) => !r.pass)
console.log(`daw-e5a-plugin-editor: ${results.length - failed.length}/${results.length} passed`)
process.exit(failed.length ? 1 : 0)
