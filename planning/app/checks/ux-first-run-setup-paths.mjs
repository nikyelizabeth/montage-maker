// check: oneoff owner=ux-first-run-setup-paths retire-after=never
// UX-first-run-harness-and-shots cp1: fresh isolated data folder (under %TEMP%), Setup "skip" path.
// Launches the built app with MONTAGE_USER_DATA + MM_TEST_HOOKS, drives the first-run Setup like a user
// (Next once, then "Skip setup"), and reports whether the Home screen (.home-box) is reached.
// Usage (via planning/hw.ps1): node planning/app/checks/ux-first-run-setup-paths.mjs [skip|full] [screenshot.png]
// The "full" path (Next through every step, then Apply) is NOT run here: Apply writes the default export folder
// (Videos\Montage Maker Dev), which is outside the isolated data folder. See the report.
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

const repo = process.cwd()
const mode = process.argv[2] ?? 'skip'
const shotFile = process.argv[3]
const port = 9391
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
if (mode !== 'skip' && mode !== 'shots' && mode !== 'full') {
  console.log(JSON.stringify({ mode, result: 'not-run', reason: 'unknown mode' }))
  process.exit(3)
}
// 'full': Next through every step to the Summary, then "Finish later" (never Apply: Apply writes Videos\Montage Maker Dev, outside isolated data).
// 'shots': Next x5 to the Interface step (screenshot of Setup), Skip setup, then Help > Replay intro (screenshot).
const shotsDir = path.join(repo, 'planning', 'app', 'shots')

const data = path.join(tmpdir(), 'mm-ux-setup', `skip-${Date.now()}`)
if (!path.resolve(data).toLowerCase().startsWith(path.resolve(tmpdir()).toLowerCase() + path.sep)) throw new Error('data folder outside %TEMP%')
mkdirSync(data, { recursive: true })
const exe = path.join(repo, 'node_modules', 'electron', 'dist', 'electron.exe')
const env = { ...process.env, MONTAGE_USER_DATA: data, MM_TEST_HOOKS: '1' }
for (const k of ['MM_ENABLE_LOCK', 'MM_PROFILES_TEST', 'MM_PROFILES_ROOT', 'MM_TEST_OPEN_PATH']) delete env[k]
const child = spawn(exe, ['.', `--remote-debugging-port=${port}`, '--remote-debugging-address=127.0.0.1'], { cwd: repo, env, stdio: 'ignore' })
const kill = () => { if (child.pid) spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' }) }

async function page() {
  const targets = await (await fetch(`http://127.0.0.1:${port}/json`, { signal: AbortSignal.timeout(2000) })).json()
  return targets.find((t) => t.type === 'page' && t.url.startsWith('file:') && !t.url.includes('#text-worker')) ?? null
}
async function evaluate(expression) {
  const p = await page()
  if (!p) throw new Error('no app window yet')
  const ws = new WebSocket(p.webSocketDebuggerUrl)
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error('DevTools connection failed')) })
  let id = 0
  const pending = new Map()
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) pending.get(m.id)(m) }
  const send = (method, params = {}) => new Promise((resolve) => { const i = ++id; pending.set(i, resolve); ws.send(JSON.stringify({ id: i, method, params })) })
  try {
    const r = await send('Runtime.evaluate', { expression: `(async () => {\n${expression}\n})()`, awaitPromise: true, returnByValue: true })
    if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description ?? r.result.exceptionDetails.text)
    return r.result?.result?.value
  } finally { ws.close() }
}

try {
  // wait for the app
  let up = false
  for (let i = 0; i < 90 && !up; i++) { try { up = (await evaluate('return typeof window.api?.getSettings')) === 'function' } catch { /* not yet */ } if (!up) await wait(1000) }
  if (!up) throw new Error('app did not come up')
  await wait(1500)
  if (mode === 'shots') {
    const snap = async (file) => {
      const p = await page()
      const ws = new WebSocket(p.webSocketDebuggerUrl)
      await new Promise((r) => { ws.onopen = r })
      let id = 0
      const pending = new Map()
      ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) pending.get(m.id)(m) }
      const send = (method, params = {}) => new Promise((resolve) => { const i = ++id; pending.set(i, resolve); ws.send(JSON.stringify({ id: i, method, params })) })
      await send('Emulation.setFocusEmulationEnabled', { enabled: true })
      if (process.env.MM_TEST_WINDOW_MODE === 'foreground') await send('Page.bringToFront')
      await wait(600)
      const s = await send('Page.captureScreenshot', { format: 'png', fromSurface: true })
      mkdirSync(path.dirname(file), { recursive: true })
      writeFileSync(file, Buffer.from(s.result.data, 'base64'))
      ws.close()
      return file
    }
    const r1 = await evaluate(`
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const btn = (re) => [...document.querySelectorAll('button')].find((b) => !b.disabled && re.test(b.textContent.trim()));
const dlg = () => document.querySelector('.modal, [role="dialog"]');
const log = [];
for (let i = 0; i < 12 && dlg(); i++) {
  const inp = dlg().querySelector('input[type="text"], input:not([type])');
  if (inp && !inp.value) { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(inp, 'Tester'); inp.dispatchEvent(new Event('input', { bubbles: true })); await wait(300); }
  if (dlg().innerText.includes('Interface') && btn(/^Next$/) === undefined && btn(/^Apply$/)) break;
  const next = btn(/^Next$/);
  if (!next) break;
  log.push('Next'); next.click(); await wait(900);
  if (log.length >= 5) break;
}
await wait(600);
return { log, text: dlg() ? dlg().innerText.slice(0, 300) : null, hasApply: !!btn(/^Apply$/) };
`)
    console.log(JSON.stringify({ mode, setupSteps: r1 }, null, 1))
    await snap(path.join(shotsDir, 'ux-first-run-setup-interface.png'))
    const r2 = await evaluate(`
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const btn = (re, root = document) => [...root.querySelectorAll('button, [role="menuitem"], a')].find((b) => !b.disabled && re.test(b.textContent.trim()));
const skip = btn(/^Skip setup$/);
if (skip) { skip.click(); await wait(1200); }
// Command Search (Ctrl+Shift+P, as on the help page), type "Replay intro", pick it
const helpBtn = [...document.querySelectorAll('button.menubar-btn')].find((e) => e.textContent.trim() === 'Help');
if (helpBtn) { helpBtn.click(); await wait(700); }
const help = !!helpBtn;
const replay = [...document.querySelectorAll('[role="menuitem"]')].find((e) => /^Replay intro/.test(e.textContent.trim()));
if (replay) {
  for (const t of ['pointerover', 'pointerenter', 'mouseover', 'pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) {
    replay.dispatchEvent(new (t.startsWith('pointer') ? PointerEvent : MouseEvent)(t, { bubbles: true, cancelable: true, button: 0 }));
  }
  await wait(1500);
}
const dlg = document.querySelector('.modal, [role="dialog"]');
return { skipped: !!skip, helpMenu: !!help, replayFound: !!replay, dialogAfterReplay: dlg ? dlg.innerText.slice(0, 160) : null };
`)
    console.log(JSON.stringify({ mode, replay: r2 }, null, 1))
    await snap(path.join(shotsDir, 'ux-first-run-replay-intro.png'))
    if (!r2.replayFound) process.exitCode = 1
  } else {
  // drive Setup like a user: fill the name if empty, press Next once (Skip is offered after step 0), then Skip setup
  const log = await evaluate(`
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const log = [];
const btn = (re) => [...document.querySelectorAll('button')].find((b) => !b.disabled && re.test(b.textContent.trim()));
const onHome = () => [...document.querySelectorAll('h1, h2, .page-title, .home-title')].some((h) => h.textContent.trim() === 'Home') && !!btn(/^New project$|^Open\.\.\.$/);
for (let i = 0; i < 12; i++) {
  if (onHome() && !document.querySelector('.modal, [role="dialog"]')) { log.push('home'); break; }
  const tile = document.querySelector('[data-tile="me"]');
  if (tile) { log.push('profile chooser: open me'); tile.click(); await wait(900); continue; }
  const dlg = document.querySelector('.modal, [role="dialog"]');
  const skip = ${mode === 'full' ? 'null' : "btn(/^Skip setup$/)"};
  if (dlg && skip) { log.push('Skip setup'); skip.click(); await wait(1200); continue; }
  if (dlg) {
    const inp = dlg.querySelector('input[type="text"], input:not([type])');
    if (inp && !inp.value) { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(inp, 'Tester'); inp.dispatchEvent(new Event('input', { bubbles: true })); await wait(300); }
    const next = btn(/^Next$/);
    if (next) { log.push('Next'); next.click(); await wait(900); continue; }
    const later = btn(/^Finish later$/);
    if (later && !skip) {
      if (${mode === 'full'}) log.push('reached Summary'); log.push('Finish later (no Skip offered)'); later.click(); await wait(900); continue; }
  }
  await wait(500);
}
const dlg = document.querySelector('.modal, [role="dialog"]');
return { log, homeBox: onHome(), dialogOpen: !!dlg, dialogText: dlg ? dlg.innerText.slice(0, 120) : null };
`)
  console.log(JSON.stringify({ mode, data, ...log }, null, 1))
  if (shotFile) {
    const p = await page()
    const ws = new WebSocket(p.webSocketDebuggerUrl)
    await new Promise((r) => { ws.onopen = r })
    let id = 0
    const pending = new Map()
    ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) pending.get(m.id)(m) }
    const send = (method, params = {}) => new Promise((resolve) => { const i = ++id; pending.set(i, resolve); ws.send(JSON.stringify({ id: i, method, params })) })
    const s = await send('Page.captureScreenshot', { format: 'png', fromSurface: true })
    mkdirSync(path.dirname(shotFile), { recursive: true })
    writeFileSync(shotFile, Buffer.from(s.result.data, 'base64'))
    ws.close()
    console.log('screenshot ' + shotFile)
  }
  if (!log.homeBox) process.exitCode = 1
  }
} catch (e) {
  console.log('FAILED: ' + e.message)
  process.exitCode = 1
} finally {
  kill()
  await wait(1500)
  try { rmSync(data, { recursive: true, force: true }) } catch { /* locked; leave it in %TEMP% */ }
}
