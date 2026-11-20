// Shared helper for in-app checks that need a clean app, a made-up project and a Preview-vs-export comparison (task H1).
//
// USAGE (from a check script in planning/app/checks/, run as `node planning/app/checks/<file>.mjs`):
//
//   import { startFresh } from './lib/fresh.mjs'
//   const app = await startFresh({ port: 9371 })          // isolated data under %TEMP%\mm-h1\<stamp>, first-run wizard + name done
//   const file = await app.makeProject({                   // a project built from a small spec, saved WITHOUT a native dialog
//     name: 'overlap', resolution: '1280x720', fps: 30, sceneLength: 2,
//     panels: [                                            // back to front; rect = fractions of the frame (overlap allowed)
//       { rect: { x: 0,   y: 0,   w: 0.6, h: 0.6 }, media: 'images/photo01.png' },
//       { rect: { x: 0.4, y: 0.4, w: 0.6, h: 0.6 }, media: 'images/photo02.png', opacity: 1, filter: 'none' },
//       { rect: { x: 0.3, y: 0.3, w: 0.4, h: 0.4 } }       // no media = an empty panel
//     ]
//   })                                                     // -> absolute path of <name>.montage.json
//   await app.open(file)                                   // reopen it (the app is restarted on the file, as the user would open it)
//   const r = await app.compare({ t: 1.0, region: { x: 0, y: 0, w: 1, h: 1 }, tag: 'before' })
//   //   -> { meanAbsDiff, maxDiff, pixelsOver8, samples, previewPng, exportPng, exportFile }
//   await app.ev(`return window.__mmPreview.project.arrangement.scenes[0].panels.map((p) => p.z ?? null)`)   // any page code
//   await app.stop()
//
// (G4) spec.layerMedia: extra-media items (id, path ABSOLUTE, name, kind, width, height, naturalDuration, ...); panel.bg: { color, a } or { media: <layerMedia id>, a }.
// Spec: media paths are relative to planning/spikes/tm (or absolute); photos are 640x480. Videos need `mediaInfo`
// ({ width, height, naturalDuration }) on the panel. Per panel: rect, media, opacity (0..1), z, filter (the media item's filter name).
// `layout: 'f1'` is not needed: every panel gets a rectangle, so the scene uses a custom layout.
// Every call into the page has a timeout, and saving checks for a native dialog hang: a Save that does not finish in 20 s throws
// "Save did not finish ... a native dialog is probably open" (the G2 hang: `saveProject(p, { plain: true, filePath })` ignores filePath on
// purpose, because "plain" is the Save-an-unencrypted-copy action and always asks; the helper saves normally, with `filePath`).
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { ensureCheckStats } from './check-stats.mjs'
ensureCheckStats()

const repo = process.cwd()
const tm = path.join(repo, 'planning', 'spikes', 'tm')
const ffmpeg = path.join(repo, 'node_modules', 'ffmpeg-static', 'ffmpeg.exe')
export const shotsDir = path.join(repo, 'planning', 'app', 'shots')
export const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const withTimeout = (p, ms, what) => Promise.race([p, new Promise((_, j) => setTimeout(() => j(new Error(`${what} did not finish in ${Math.round(ms / 1000)} s`)), ms))])

function electronExe() {
  const own = path.join(repo, 'node_modules', 'electron', 'dist', 'electron.exe')
  if (existsSync(own)) return own
  return path.join(process.env.USERPROFILE ?? '', 'Projects', 'montage-maker', 'node_modules', 'electron', 'dist', 'electron.exe')
}

export async function startFresh(opts = {}) {
  // A fixed test size needs a scale the display can hold: at the OS scale (300 % on a 3840x2160 panel = 1281x720 DIP) Windows
  // clamps a 1366x768 or 1440x900 window to the screen, so every size gave the same 1285x700 layout. Scale 1 unless the
  // check sets MM_TEST_DPR itself (the shot is then pinned to exactly WxH, see shot()).
  // The caller's env object is kept by reference (checks change it between relaunches, e.g. MM_TEST_SAVE_WAV): the DPR default is applied at launch.
  const callerEnv = opts.env
  const dprDefault = /^\d+x\d+$/.test(callerEnv?.MM_TEST_WINDOW_SIZE ?? '') && !callerEnv.MM_TEST_DPR
  if (dprDefault) opts = { ...opts, env: new Proxy(callerEnv, { get: (t, k) => (k === 'MM_TEST_DPR' && !t[k] ? '1' : t[k]), ownKeys: (t) => [...new Set([...Reflect.ownKeys(t), 'MM_TEST_DPR'])], getOwnPropertyDescriptor: (t, k) => (k === 'MM_TEST_DPR' && !t[k] ? { value: '1', enumerable: true, configurable: true, writable: true } : Reflect.getOwnPropertyDescriptor(t, k)) }) }
  const port = opts.port ?? 9371
  // Page.bringToFront can activate the OS window (and switch the owner to the test desktop): only in foreground mode.
  const foreground = (opts.env?.MM_TEST_WINDOW_MODE ?? process.env.MM_TEST_WINDOW_MODE) === 'foreground'
  const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14)
  const root = path.join(tmpdir(), 'mm-h1')
  const data = opts.data ?? path.join(root, `fresh-${stamp}`)
  if (!path.resolve(data).toLowerCase().startsWith(path.resolve(tmpdir()).toLowerCase() + path.sep)) throw new Error(`Refusing data folder outside %TEMP%: ${data}`)
  mkdirSync(data, { recursive: true })
  // Optional synthetic first-run settings. Never replace an existing profile or encrypted settings.
  // QA uses this because the normal settings IPC deliberately preserves the Library directory.
  if (opts.initialSettings) {
    if (existsSync(path.join(data, 'settings.enc'))) throw new Error('Refusing to seed encrypted settings')
    writeFileSync(path.join(data, 'settings.json'), JSON.stringify(opts.initialSettings), { flag: 'wx' })
  }
  const work = path.join(root, `work-${stamp}`)
  mkdirSync(work, { recursive: true })
  let child = null
  let launchFailure = null
  let launchOutput = ''

  const launch = (project) => {
    launchFailure = null
    launchOutput = ''
    // MM_TEST_HOOKS=1 (unpackaged app + isolated data only): the Open dialog is answered with MM_TEST_OPEN_PATH (src/shared/testHooks.ts).
    const env = { ...process.env, MONTAGE_USER_DATA: data, MM_TEST_HOOKS: '1' }
    for (const k of ['MM_ENABLE_LOCK', 'MM_PROFILES_TEST', 'MM_PROFILES_ROOT', 'MM_TEST_SAVEAS_PATH', 'MM_UPDATE_DEV_CHECK', 'MM_UPDATE_FEED_URL', 'MM_TEST_OPEN_PATH']) delete env[k]
    if (project) env.MM_TEST_OPEN_PATH = project
    Object.assign(env, opts.env ?? {}) // e.g. { MM_ENABLE_LOCK: '1' } to test the lock in an isolated run
    // opts.app: another build's app folder or app.asar run by this repo's Electron (the old-flow baseline of the click counter); default = this repo.
    // opts.cwd: run from another folder (the app looks for vendor/ffmpeg relative to its working folder; an empty folder = npm ffmpeg-static).
    const args = [opts.app ?? (opts.cwd ? repo : '.'), `--remote-debugging-port=${port}`, '--remote-debugging-address=127.0.0.1', ...(opts.args ?? [])] // opts.args e.g. Chromium no-throttle flags (harness only)
    child = spawn(electronExe(), args, { cwd: opts.cwd ?? repo, env, stdio: ['ignore', 'pipe', 'pipe'] })
    const launched = child
    const capture = (bytes) => { if (child === launched) launchOutput = (launchOutput + String(bytes)).slice(-12000) }
    child.stdout.on('data', capture)
    child.stderr.on('data', capture)
    child.on('error', (error) => { if (child === launched) launchFailure = error.message })
    child.on('exit', (code, signal) => { if (child === launched) launchFailure = `Electron exited (${code ?? signal})` })
  }
  const kill = () => {
    if (child?.pid) spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
    child = null
  }

  async function page() {
    const targets = await (await fetch(`http://127.0.0.1:${port}/json`, { signal: AbortSignal.timeout(2000) })).json()
    // The editor window: not the text worker, not a picker/other page (pop-out views carry a hash too).
    const pages = targets.filter((t) => t.type === 'page' && t.url.startsWith('file:') && !t.url.includes('#text-worker'))
    return pages.find((t) => !/picker|#view|#popout|[?&]view=/i.test(t.url) && !/picker/i.test(t.title)) ?? pages[0] ?? null
  }
  async function cdp(fn, ms) {
    const p = await page()
    if (!p) throw new Error('no app window')
    const ws = new WebSocket(p.webSocketDebuggerUrl)
    let id = 0
    const pending = new Map()
    ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) pending.get(m.id)(m) }
    await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error('DevTools connection failed')) })
    const send = (method, params = {}) => new Promise((resolve) => { const i = ++id; pending.set(i, resolve); ws.send(JSON.stringify({ id: i, method, params })) })
    try { return await withTimeout(fn(send), ms, 'DevTools call') } finally { ws.close() }
  }
  /** Runs an async function body in the app window; `return` a JSON-able value. Throws on a page error or timeout (default 30 s). */
  const ev = (body, ms = 30000) =>
    cdp(async (send) => {
      const r = await send('Runtime.evaluate', { expression: `(async () => {\n${body}\n})()`, awaitPromise: true, returnByValue: true })
      if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description ?? r.result.exceptionDetails.text)
      return r.result?.result?.value
    }, ms)
  /** All page targets (editor, pop-outs, extra Browser windows): [{ url, title, webSocketDebuggerUrl }]. */
  const targets = async () => (await (await fetch(`http://127.0.0.1:${port}/json`, { signal: AbortSignal.timeout(2000) })).json()).filter((t) => t.type === 'page' && t.url.startsWith('file:') && !t.url.includes('#text-worker'))
  /** Like `ev`, but in the first page whose target matches `pick(target)` (e.g. a pop-out Browser window: t.url includes 'view=browser'). Returns { value, shotPng(file) } access via `on`. */
  const evOn = async (pick, body, ms = 30000) => {
    const t = (await targets()).find(pick)
    if (!t) throw new Error('no such window')
    const ws = new WebSocket(t.webSocketDebuggerUrl)
    let id = 0
    const pending = new Map()
    ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) pending.get(m.id)(m) }
    await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error('DevTools connection failed')) })
    const send = (method, params = {}) => new Promise((resolve) => { const i = ++id; pending.set(i, resolve); ws.send(JSON.stringify({ id: i, method, params })) })
    try {
      return await withTimeout((async () => {
        if (body === null) return { send }
        const r = await send('Runtime.evaluate', { expression: `(async () => {\n${body}\n})()`, awaitPromise: true, returnByValue: true })
        if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description ?? r.result.exceptionDetails.text)
        return r.result?.result?.value
      })(), ms, 'DevTools call')
    } finally { ws.close() }
  }
  /** Screenshot of the window matched by `pick` into `file`. */
  const shotOf = async (pick, file) => {
    const t = (await targets()).find(pick)
    if (!t) throw new Error('no such window')
    const ws = new WebSocket(t.webSocketDebuggerUrl)
    let id = 0
    const pending = new Map()
    ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) pending.get(m.id)(m) }
    await new Promise((r) => { ws.onopen = r })
    const send = (method, params = {}) => new Promise((resolve) => { const i = ++id; pending.set(i, resolve); ws.send(JSON.stringify({ id: i, method, params })) })
    try {
      mkdirSync(path.dirname(file), { recursive: true })
      await send('Emulation.setFocusEmulationEnabled', { enabled: true })
      if (foreground) await send('Page.bringToFront')
      await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: -1, y: -1, button: 'none', buttons: 0 })
      await wait(500)
      const s = await send('Page.captureScreenshot', { format: 'png', fromSurface: true })
      writeFileSync(file, Buffer.from(s.result.data, 'base64'))
      return file
    } finally { ws.close() }
  }
  const shot = async (file) => {
    // The profile chooser ("Choose who's using Montage Maker") covers the editor until its tile is clicked: leave it first.
    await ev(`const t = document.querySelector('[data-tile="me"]'); if (t) { t.click(); await new Promise((r) => setTimeout(r, 900)); } return !!t`, 10000).catch(() => false)
    return shotNow(file)
  }
  const shotNow = (file) =>
    cdp(async (send) => {
      mkdirSync(path.dirname(file), { recursive: true })
      await send('Page.enable')
      await send('Emulation.setFocusEmulationEnabled', { enabled: true })
      if (foreground) await send('Page.bringToFront')
      // The real OS cursor may rest over the window (hover): park a synthetic pointer outside the content first.
      await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: -1, y: -1, button: 'none', buttons: 0 })
      // A run with MM_TEST_WINDOW_SIZE + MM_TEST_DPR pins the viewport for the shot: at a fractional scale the OS window frame rounds the content size
      // (2057x1158 or 2052x1157 for 1366x768@150, expected 2049x1152), so the shot size drifted per machine/placement.
      const pin = /^(\d+)x(\d+)$/.exec(opts.env?.MM_TEST_WINDOW_SIZE ?? '') && Number(opts.env?.MM_TEST_DPR) > 0 ? [0, ...opts.env.MM_TEST_WINDOW_SIZE.split('x'), opts.env.MM_TEST_DPR] : null
      if (pin) await send('Emulation.setDeviceMetricsOverride', { width: Number(pin[1]), height: Number(pin[2]), deviceScaleFactor: Number(pin[3]), mobile: false })
      await wait(pin ? 700 : 500)
      const s = await send('Page.captureScreenshot', { format: 'png', fromSurface: true })
      if (pin) await send('Emulation.clearDeviceMetricsOverride')
      writeFileSync(file, Buffer.from(s.result.data, 'base64'))
      return file
    }, 20000)

  async function waitApp(ms = 60000) {
    const end = Date.now() + ms
    while (Date.now() < end) {
      if (launchFailure) throw new Error(`${launchFailure} before the app was ready on port ${port}. ${launchOutput}`)
      try { if ((await ev('return typeof window.api?.getSettings', 5000)) === 'function') return } catch { /* not up yet */ }
      await wait(1000)
    }
    throw new Error(`The app did not come up on port ${port} within ${Math.round(ms / 1000)} s. ${launchOutput}`)
  }

  /** First-run wizard ("Finish later"), the "What should we call you?" screen and any other start-up dialog. */
  async function clickThroughSetup() {
    const log = await ev(`
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const log = [];
for (let i = 0; i < 20; i++) {
  const tile = document.querySelector('[data-tile="me"]');
  if (tile) { log.push('Home: open as me'); tile.click(); await wait(900); continue; }
  const all = [...document.querySelectorAll('button, a')].filter((b) => !b.disabled);
  const later = all.find((b) => /^Finish later$/.test(b.textContent.trim()));
  if (later) { log.push('Finish later'); later.click(); await wait(700); continue; }
  const dlg = document.querySelector('.modal, [role="dialog"]');
  if (!dlg) break;
  const inp = dlg.querySelector('input[type="text"], input:not([type])');
  if (inp && !inp.value) { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(inp, 'Tester'); inp.dispatchEvent(new Event('input', { bubbles: true })); await wait(300); }
  const bs = [...dlg.querySelectorAll('button')].filter((b) => !b.disabled);
  const pick = bs.find((b) => /^(Continue|Finish|Done|Start|Get started)/i.test(b.textContent.trim())) ?? bs.find((b) => /^(Next|Skip|No protection|Close|OK|Not now)/i.test(b.textContent.trim()));
  if (!pick) break;
  log.push(pick.textContent.trim()); pick.click(); await wait(700);
}
return { left: !!document.querySelector('.modal, [role="dialog"]'), log, dialog: (document.querySelector('.modal, [role="dialog"]')?.innerText ?? '').slice(0, 300) };`, 60000)
    if (log.left) throw new Error(`A start-up dialog could not be cleared: ${JSON.stringify(log)}`)
    return log.log
  }

  /** True once a project with media is loaded in the Preview (the empty start-up project has none). */
  async function waitLoaded(ms, file) {
    // The app may reopen its last project at start-up; the right one is told by its first media id (the file's own).
    let want = null
    // (Only for the files made here, whose media ids start with h1m; the legacy base project's ids are renamed on opening.)
    try { const id = file ? JSON.parse(readFileSync(file, 'utf8')).media?.[0]?.id : null; want = /^h1m/.test(id ?? '') ? id : null } catch { /* unreadable: any project will do */ }
    const baseCount = file && /f1\.montage\.json$/.test(file) ? 8 : null // the legacy base project: told by its 8 photos
    const end = Date.now() + ms
    while (Date.now() < end) {
      if (await ev(`const m = window.__mmPreview?.project?.media ?? []; return m.length > 0 && (${JSON.stringify(want)} === null || m[0].id === ${JSON.stringify(want)}) && (${baseCount} === null || m.length === ${baseCount})`, 5000).catch(() => false)) return true
      await wait(500)
    }
    return false
  }
  /** What the window shows now (for error messages), and a screenshot in planning/app/shots/h1-fail.png. */
  async function diag() {
    await shot(path.join(shotsDir, 'h1-fail.png')).catch(() => {})
    return ev(`const p = window.__mmPreview?.project; return { media: (p?.media ?? []).map((m) => m.id).slice(0, 4), buttons: [...document.querySelectorAll('.modal button, [role="dialog"] button')].map((b) => b.textContent.trim()).slice(0, 8), text: document.body.innerText.slice(0, 200) }`, 5000).catch((e) => String(e))
  }
  /** Project > Open… (answered by the test hook with the file the app was started for), then "Discard and open" if asked. */
  async function openByMenu() {
    return ev(`
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const starts = (t) => [...document.querySelectorAll('button, [role="menuitem"]')].find((b) => b.textContent.trim().startsWith(t));
const exact = (t) => [...document.querySelectorAll('button, [role="menuitem"]')].find((x) => x.textContent.trim() === t);
const press = (el) => { for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) el?.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })); };
// Wide header: a "File" menu-bar button. Compact header (current): the hamburger button (aria-label "Menu"), then its "File" entry.
let b = exact('File') ?? starts('Project');
if (!b) {
  b = document.querySelector('button[aria-label="Menu"]');
  press(b);
  await wait(500);
  const file = starts('File');
  press(file);
} else press(b);
await wait(600);
const open = starts('Open…');
open?.click();
await wait(2500);
let discards = 0;
for (let i = 0; i < 4; i++) {
  const discard = starts('Discard and open') ?? starts("Don't save") ?? starts('Don’t save');
  if (!discard) { await wait(800); if (!starts("Don't save") && !starts('Discard and open')) break; continue; }
  discard.click(); discards++;
  await wait(1500);
}
return { menu: !!b, open: !!open, discards };`, 40000)
  }

  const app = {
    port, data, work, ev, shot, evOn, shotOf, targets,
    /**
     * A small test Library in the isolated data folder (`<data>\library`): creates it and imports the fixture files (paths relative to
     * planning/spikes/tm, or absolute) as copies. Returns { assets, total }. Run once the first-run screens are done (startFresh does that).
     */
    async makeLibrary(files = ['images/photo01.png', 'images/photo02.png', 'videos/clip01.mp4', 'gif/still.gif']) {
      const abs = files.map((f) => (path.isAbsolute(f) ? f : path.join(tm, f)))
      for (const f of abs) if (!existsSync(f)) throw new Error(`Test media not found: ${f}`)
      return ev(`
await window.api.library.create();
const n = await window.api.library.import(${JSON.stringify(abs)}, 'copy', null, false, 'keep');
await new Promise((r) => setTimeout(r, 1500));
const s = await window.api.library.snapshot();
return { imported: n, keys: Object.keys(s).slice(0, 12), total: (s.assets ?? s.items ?? []).length };`, 60000)
    },
    /** Fixed paths for this run: work folder for projects and exports. */
    path: (...p) => path.join(work, ...p),
    /** Kills the app and removes the isolated data + work folders this run created under %TEMP%\mm-h1 (never a caller-supplied data folder). `keep: true` leaves them for a post-run scan; MM_KEEP_TEMP=1 keeps them for debugging. */
    async stop(o = {}) {
      kill()
      if (o.keep || process.env.MM_KEEP_TEMP === '1') return
      await wait(300) // let Windows release file handles after taskkill
      for (const dir of [work, opts.data ? null : data]) {
        if (dir && path.resolve(dir).toLowerCase().startsWith(path.resolve(root).toLowerCase() + path.sep)) {
          try { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }) } catch { /* best effort; weekly prune catches leftovers */ }
        }
      }
    },
    /** Closes the app (as the user quitting) and starts it again on the same data folder, no project; waits until it answers and clears start-up screens. */
    async restart(opts = {}) {
      if (opts.graceful && child?.pid) {
        // Like closing the window: taskkill without /F asks the windows to close, so the app saves its session and windows on a clean exit.
        const c = child
        let gone = false
        c.once('exit', () => { gone = true })
        spawnSync('taskkill', ['/PID', String(c.pid)], { stdio: 'ignore' })
        for (let i = 0; i < 30 && !gone; i++) await wait(500)
        this.lastGraceful = gone
      }
      kill()
      await wait(2500)
      launch(null)
      await waitApp()
      await wait(2500)
      return clickThroughSetup()
    },

    /** Restarts the app on a project file (as when the user opens it), then clears dialogs and waits for the project. */
    async open(file, { music = false } = {}) {
      kill()
      await wait(1500)
      launch(file)
      await waitApp()
      await wait(1200)
      await clickThroughSetup()
      // (The app reopens its last project at start-up; the file is opened over it the way the user does, Project > Open….)
      const how = await openByMenu()
      if (music) {
        // The recovery session is written up to the autosave interval (default 60 s) after the open, so it is not a
        // signal here. The open adds the file to the top of the recent list (settings written ~0.4 s later); with no
        // dialog left and a music project live (Music studio lanes/mixer, or the Video editor's project), it is open.
        const f = JSON.stringify(file)
        for (let i = 0; i < 30; i++) {
          if (await ev(`const s = await window.api.getSession(); if (s?.filePath === ${f}) return true;
const st = await window.api.getSettings(); if (st?.ui?.recent?.[0] !== ${f}) return false;
if (document.querySelector('.modal, [role="dialog"], [role="alertdialog"]')) return false;
return !!(window.__mmPreview?.project?.music || document.querySelector('[data-testid="arrangement"], [data-testid="music-lanes"], [data-testid="mixer-db"]'))`, 5000).catch(() => false)) return file
          await wait(500)
        }
      } else if (await waitLoaded(15000, file)) return file
      throw new Error(`The project did not open: ${file}: ${JSON.stringify({ how, ...(await diag()) })}`)
    },

    /** Builds a project from `spec` (see the top of this file), saves it to <work>/<name>.montage.json without a native dialog. */
    async makeProject(spec, outFile) {
      const out = outFile ?? path.join(work, `${spec.name ?? 'h1'}.montage.json`)
      const norm = {
        resolution: '1280x720', fps: 30, sceneLength: 2, background: undefined, ...spec,
        panels: spec.panels.map((p) => {
          const abs = p.media ? (path.isAbsolute(p.media) ? p.media : path.join(tm, p.media)) : null
          if (abs && !existsSync(abs)) throw new Error(`Test media not found: ${abs}`)
          return { ...p, media: abs }
        })
      }
      // The base is the small legacy project (8 photos), which the app opens and upgrades; the spec replaces its content.
      // Work on a COPY in the temp folder, so a check that protects/renames/saves can never alter the shared fixture (CURRENT-RULES 2026-11-10).
      const shared = path.join(tm, 'f1.montage.json')
      if (!existsSync(shared)) throw new Error(`Base project missing: ${shared}`)
      const baseDir = path.join(work, 'base')
      mkdirSync(baseDir, { recursive: true })
      const base = path.join(baseDir, 'f1.montage.json')
      writeFileSync(base, readFileSync(shared))
      kill()
      await wait(500)
      launch(base)
      await waitApp()
      await wait(1200)
      await clickThroughSetup()
      const how = await openByMenu()
      if (!(await waitLoaded(15000, base))) throw new Error('The base project did not open: ' + JSON.stringify({ how, ...(await diag()) }))
      const saved = await withTimeout(
        ev(`
const spec = ${JSON.stringify(norm)};
const p = JSON.parse(JSON.stringify(window.__mmPreview.project));
const dur = spec.sceneLength;
const sc = p.arrangement.scenes[0];
p.arrangement.scenes = [sc];
p.media = spec.panels.map((q, i) => q.media && ({ id: 'h1m' + i, path: q.media, name: q.media.split(/[\\\\/]/).pop(), kind: q.mediaInfo?.kind ?? (/\\.(mp4|mov|mkv|webm|avi|m4v)$/i.test(q.media) ? 'video' : 'image'), naturalDuration: q.mediaInfo?.naturalDuration ?? null,
  width: q.mediaInfo?.width ?? 640, height: q.mediaInfo?.height ?? 480, durationOverride: null, filter: q.filter ?? 'inherit', panels: [], orientation: 1, hasAudio: false, ...(q.mediaInfo?.alpha ? { alpha: true } : {}) })).filter(Boolean);
const tpl = sc.panels[0];
sc.layout = { kind: 'custom', rects: spec.panels.map((q) => q.rect) };
sc.duration = dur; sc.fixed = true; sc.start = 0;
delete sc.transition; delete sc.frameLook; delete sc.bg; delete sc.bgLayers;
sc.panels = spec.panels.map((q, i) => {
  const m = p.media.find((x) => x.id === 'h1m' + i);
  const panel = { ...JSON.parse(JSON.stringify(tpl)), id: 'h1p' + i, index: i, mirrorOf: null, flip: 'none', offset: 0, length: m ? dur : 0, itemCount: m ? 1 : 0, passLength: dur,
    clips: m ? [{ id: 'h1p' + i + '.0', sourceId: m.id, start: 0, duration: dur, hold: 0, filter: 'none' }] : [] };
  delete panel.effects; delete panel.link; delete panel.opacity; delete panel.z;
  if (q.opacity !== undefined) panel.opacity = q.opacity;
  if (q.z !== undefined) panel.z = q.z;
  if (q.bg) panel.bg = q.bg;
  return panel;
});
p.panels = spec.panels.map((_, i) => JSON.parse(JSON.stringify(p.panels[i] ?? p.panels[0] ?? {})));
p.render = { ...p.render, layout: spec.panels.length, resolution: spec.resolution, fps: spec.fps, photoDuration: dur };
if (spec.background) p.render.background = spec.background;
p.arrangement.duration = dur; p.arrangement.mediaDuration = dur; p.arrangement.edited = true;
delete p.arrangement.layers; delete p.arrangement.texts;
p.audio = [];
if (spec.layerMedia) p.layerMedia = spec.layerMedia;
const file = await window.api.saveProject(p, { filePath: ${JSON.stringify(out)} });
return { file, panels: sc.panels.map((q) => q.id) };`, 25000),
        20000,
        'Save'
      ).catch((e) => {
        throw new Error(`Save did not finish: ${e.message}. A native dialog is probably open (never pass plain:true with filePath; use saveProject(p, { filePath })).`)
      })
      if (!saved?.file || !existsSync(out)) throw new Error(`The project was not saved: ${JSON.stringify(saved)}`)
      return out
    },

    /** Preview frame at `t` seconds as a full-size PNG file (scale 1, settled). */
    async previewFrame(t, file) {
      const url = await ev(`
const e = window.__mmPreview; const keep = e.scale;
e.setScale(1); e.pause(); e.seek(${t});
const settled = await e.settled(10000); await new Promise((r) => setTimeout(r, 200));
const png = e.canvas.toDataURL('image/png'); e.setScale(keep);
return { settled, png, w: e.canvas.width, h: e.canvas.height };`, 30000)
      if (!url.settled) throw new Error('The Preview did not settle (media still loading)')
      writeFileSync(file, Buffer.from(url.png.split(',')[1], 'base64'))
      return { file, w: url.w, h: url.h }
    },

    /** Exports the whole project (the "all" scope) as a short clip and returns the output file. */
    async exportClip(name) {
      const outDir = path.join(work, 'export')
      mkdirSync(outDir, { recursive: true })
      const res = await ev(`
const s = await window.api.getSettings();
await window.api.setSettings({ ...s, outputDir: ${JSON.stringify(outDir)} });
const project = JSON.parse(JSON.stringify(window.__mmPreview.project));
const id = await window.api.addRenderJob(project, [], { scope: 'all', name: ${JSON.stringify(name)}, collision: 'replace' });
let job = null;
for (let i = 0; i < 360; i++) {
  await new Promise((r) => setTimeout(r, 500));
  job = (await window.api.jobs.list()).find((j) => j.id === id);
  if (job && ['done', 'failed', 'cancelled'].includes(job.status)) break;
}
return { status: job?.status ?? null, error: job?.error ?? null, file: job?.outputs?.[0] ?? null };`, 200000)
      if (res.status !== 'done' || !res.file) throw new Error(`Export did not finish: ${JSON.stringify(res)}`)
      return res.file
    },

    /** Frame at `t` seconds of a video file, as a PNG. */
    frameFromFile(file, t, png) {
      const r = spawnSync(ffmpeg, ['-v', 'error', '-y', '-ss', String(t), '-i', file, '-frames:v', '1', png], { encoding: 'utf8' })
      if (r.status !== 0 || !existsSync(png)) throw new Error(`ffmpeg could not grab the frame: ${r.stderr}`)
      return png
    },

    /**
     * Preview frame vs the same frame of a fresh export. `region`: fractions of the frame (default all). Returns mean and max absolute
     * difference of the RGB values (0..255) and how many sampled values differ by more than 8. PNGs go to planning/app/shots/h1-<tag>-*.png.
     */
    async compare({ t = 1, region = { x: 0, y: 0, w: 1, h: 1 }, tag = 'cmp', exportFile, exportShift = 0 } = {}) {
      mkdirSync(shotsDir, { recursive: true })
      const previewPng = path.join(shotsDir, `h1-${tag}-preview.png`)
      const exportPng = path.join(shotsDir, `h1-${tag}-export.png`)
      const fps = await ev(`return window.__mmPreview.project.render.fps`, 5000)
      const tt = Math.floor(t * fps) / fps + 0.5 / fps // the middle of a frame
      const pv = await this.previewFrame(tt, previewPng)
      const file = exportFile ?? (await this.exportClip(`h1-${tag}`))
      // `exportShift` (seconds, K4): grab the export that much earlier, e.g. -0.5/fps to hit the same frame number as the Preview (default: the old behaviour).
      this.frameFromFile(file, Math.max(0, tt + exportShift), exportPng)
      const raw = (png) => {
        const r = spawnSync(ffmpeg, ['-v', 'error', '-i', png, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 1 << 28 })
        if (r.status !== 0) throw new Error(`ffmpeg could not read ${png}`)
        return r.stdout
      }
      const a = raw(previewPng)
      const b = raw(exportPng)
      const W = pv.w
      const H = a.length / 3 / W
      if (a.length !== b.length) throw new Error(`Frame sizes differ: preview ${a.length / 3} px, export ${b.length / 3} px`)
      const x0 = Math.floor(region.x * W), x1 = Math.ceil((region.x + region.w) * W)
      const y0 = Math.floor(region.y * H), y1 = Math.ceil((region.y + region.h) * H)
      let sum = 0, max = 0, n = 0, big = 0
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) for (let c = 0; c < 3; c++) {
        const d = Math.abs(a[(y * W + x) * 3 + c] - b[(y * W + x) * 3 + c])
        sum += d; n++; if (d > max) max = d; if (d > 8) big++
      }
      return { t: tt, meanAbsDiff: +(sum / n).toFixed(3), maxDiff: max, pixelsOver8: big, samples: n, previewPng, exportPng, exportFile: file }
    },

    /** Reads one pixel (fractions) of a PNG written by `compare` or `previewFrame` as [r, g, b]. */
    pixel(png, fx, fy) {
      const r = spawnSync(ffmpeg, ['-v', 'error', '-i', png, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 1 << 28 })
      const probe = spawnSync(ffmpeg, ['-i', png], { encoding: 'utf8' })
      const m = /(\d+)x(\d+)/.exec(probe.stderr.split('Stream')[1] ?? '')
      const W = Number(m[1]), H = Number(m[2])
      const x = Math.min(W - 1, Math.round(fx * W)), y = Math.min(H - 1, Math.round(fy * H))
      return [0, 1, 2].map((c) => r.stdout[(y * W + x) * 3 + c])
    }
  }

  try {
    launch(null)
    await waitApp()
    await wait(1500)
    app.setupLog = await clickThroughSetup()
  } catch (e) {
    kill()
    throw e
  }
  return app
}

export { readFileSync, rmSync }
