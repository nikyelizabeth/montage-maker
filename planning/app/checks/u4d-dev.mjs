// check: oneoff owner=u4d-dev retire-after=never
// U4d dev-app update checks:  node planning/app/checks/u4d-dev.mjs
//  S1  never-saved project + unsaved change -> Download -> Save Project & Update -> Save As (test hook answers with a path)
//      -> file exists and reads back -> install proceeds ("Restarting…").
//  S2  same, but the Save As is cancelled (hook value ':cancel') -> "save was cancelled", no restart, app still running.
//  S3  another profile open (a stand-in process that speaks the real run-registry protocol: pipe + .run file in <data>/run)
//      with unsaved work -> A's install blocked with the reason; with a running job -> blocked; clean -> "other windows will
//      close" confirmation -> install proceeds and the other process is asked to close.
// Everything lives under %TEMP%\mm-u4d (own data folders, local feed on 127.0.0.1:9446). Never touches stable or a real dev install.
// Writes planning/app/shots/u4d-*.png and planning/app/shots/u4d-dev-results.json.
import { spawn, spawnSync } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import net from 'node:net'
import { tmpdir } from 'node:os'
import path from 'node:path'

const repo = process.cwd()
const root = path.join(tmpdir(), 'mm-u4d')
const shots = path.resolve('planning/app/shots')
const PORT = 9361
const FEED = 9446
const results = []
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const rec = (name, pass, detail) => { results.push({ name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail !== undefined ? '  ' + JSON.stringify(detail).slice(0, 500) : ''}`) }

let child = null
let peer = null
let feed = null

// ---- DevTools helpers ----
async function page() {
  const targets = await (await fetch(`http://127.0.0.1:${PORT}/json`, { signal: AbortSignal.timeout(2000) })).json()
  return targets.find((t) => t.type === 'page' && t.url.startsWith('file:') && !t.url.includes('#text-worker')) ?? null
}
async function cdp(fn) {
  const p = await page()
  if (!p) throw new Error('no app window')
  const ws = new WebSocket(p.webSocketDebuggerUrl)
  let id = 0
  const pending = new Map()
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) pending.get(m.id)(m) }
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j })
  const send = (method, params = {}) => new Promise((resolve) => { const i = ++id; pending.set(i, resolve); ws.send(JSON.stringify({ id: i, method, params })) })
  try { return await Promise.race([fn(send), new Promise((_, j) => setTimeout(() => j(new Error('DevTools call timed out')), 25000))]) } finally { ws.close() }
}
async function ev(body) {
  return cdp(async (send) => {
    const r = await send('Runtime.evaluate', { expression: `(async () => {\n${body}\n})()`, awaitPromise: true, returnByValue: true })
    if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description ?? r.result.exceptionDetails.text)
    return r.result?.result?.value
  })
}
async function shot(name) {
  mkdirSync(shots, { recursive: true })
  const file = path.join(shots, `u4d-${name}.png`)
  await cdp(async (send) => {
    if (process.env.MM_TEST_WINDOW_MODE === 'foreground') await send('Page.bringToFront')
    await wait(250)
    const s = await send('Page.captureScreenshot', { format: 'png' })
    writeFileSync(file, Buffer.from(s.result.data, 'base64'))
  })
  return file
}
async function waitApp(ms = 60000) {
  const end = Date.now() + ms
  while (Date.now() < end) {
    try { if ((await ev('return typeof window.api?.updates?.get')) === 'function') return true } catch { /* not up yet */ }
    await wait(1000)
  }
  return false
}
const alive = async () => { try { return !!(await page()) } catch { return false } }
const BTN = `const btn = (re, root = document) => [...root.querySelectorAll('button')].find((b) => re.test(b.textContent.trim()) && !b.disabled);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));`

// ---- process helpers ----
function electronExe() {
  const own = path.join(repo, 'node_modules', 'electron', 'dist', 'electron.exe')
  if (existsSync(own)) return own
  return path.join(process.env.USERPROFILE ?? '', 'Projects', 'montage-maker', 'node_modules', 'electron', 'dist', 'electron.exe')
}
function launch(dataDir, saveAs) {
  const env = { ...process.env, MONTAGE_USER_DATA: dataDir, MM_TEST_HOOKS: '1', MM_UPDATE_DEV_CHECK: '1', MM_UPDATE_FEED_URL: `http://127.0.0.1:${FEED}/` }
  for (const k of ['MM_ENABLE_LOCK', 'MM_PROFILES_TEST', 'MM_PROFILES_ROOT', 'MM_TEST_SAVEAS_PATH']) delete env[k]
  if (saveAs) env.MM_TEST_SAVEAS_PATH = saveAs
  mkdirSync(dataDir, { recursive: true })
  child = spawn(electronExe(), ['.', `--remote-debugging-port=${PORT}`, '--remote-debugging-address=127.0.0.1'], { cwd: repo, env, stdio: 'ignore' })
}
function killApp() {
  if (child?.pid) spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
  child = null
}

// ---- stand-in for a second profile process (same registry protocol as src/main/runRegistry.ts) ----
async function startPeer(dataDir, state) {
  const scope = `dev-${createHash('sha256').update(dataDir.toLowerCase()).digest('hex').slice(0, 8)}`
  const pipe = `mm-run-${scope}-${randomBytes(12).toString('hex')}`
  const runDir = path.join(dataDir, 'run')
  mkdirSync(runDir, { recursive: true })
  const p = { state, closedAsked: false, server: null, file: path.join(runDir, `${pipe}.run`) }
  p.server = net.createServer((sock) => {
    let buf = ''
    sock.setEncoding('utf8')
    sock.on('data', (d) => {
      buf += d
      const i = buf.indexOf('\n')
      if (i < 0) return
      const line = buf.slice(0, i)
      buf = ''
      if (line === 'state') sock.end(JSON.stringify(p.state) + '\n')
      else if (line === 'close') { p.closedAsked = true; sock.end('ok\n'); setTimeout(() => stopPeer(p), 100) }
      else sock.end('ok\n')
    })
    sock.on('error', () => {})
  })
  await new Promise((resolve, reject) => { p.server.once('error', reject); p.server.listen({ path: `\\\\.\\pipe\\${pipe}`, exclusive: true }, resolve) })
  writeFileSync(p.file, '')
  return p
}
function stopPeer(p) {
  if (!p) return
  try { p.server.close() } catch { /* already closed */ }
  rmSync(p.file, { force: true })
}

// ---- UI steps ----
const clickThroughSetup = () => ev(`${BTN}
const log = [];
for (let i = 0; i < 14 && document.querySelector('.modal'); i++) {
  const inp = document.querySelector('.modal input[type="text"], .modal input:not([type])');
  if (inp && !inp.value) { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(inp, 'U4d Tester'); inp.dispatchEvent(new Event('input', { bubbles: true })); await wait(300); }
  const bs = [...document.querySelectorAll('.modal button')];
  const pick = bs.find((b) => /^(Finish|Done|Start|Get started)/i.test(b.textContent.trim()) && !b.disabled) ?? bs.find((b) => /^(Next|Continue|Skip)/i.test(b.textContent.trim()) && !b.disabled);
  if (!pick) break;
  log.push(pick.textContent.trim()); pick.click(); await wait(600);
}
return { left: !!document.querySelector('.modal'), log };`)
const makeDirty = () => ev(`${BTN}
const b = btn(/^3×3/); b?.click(); await wait(500); return { clicked: !!b };`)
const openAbout = () => ev(`${BTN}
if (!document.querySelector('.updates-dialog')) {
  btn(/^⋯$/)?.click(); await wait(300);
  [...document.querySelectorAll('[role="menuitem"], button')].find((e) => (e.textContent || '').includes('About and updates'))?.click(); await wait(700);
}
return !!document.querySelector('.updates-dialog');`)
const aboutStatus = () => ev(`return document.querySelector('[data-testid="updates-status"]')?.innerText ?? null`)
async function pollStatus(re, ms = 60000) {
  const end = Date.now() + ms
  let last = ''
  while (Date.now() < end) {
    last = (await aboutStatus().catch(() => '')) ?? ''
    if (re.test(last)) return last
    await wait(700)
  }
  return last
}
const flowText = () => ev(`return document.querySelector('[data-testid="install-flow"]')?.innerText ?? null`).catch(() => undefined)

/** Up to the downloaded update, in the About dialog; returns the explanation text next to the button. */
async function toDownloaded(label) {
  rec(`${label}: app starts`, await waitApp())
  await wait(1500)
  rec(`${label}: first-run setup done`, !(await clickThroughSetup()).left)
  const status = await ev('return (await window.api.updates.check()).status')
  rec(`${label}: update offered`, status?.state === 'available', status)
  rec(`${label}: about dialog opens`, await openAbout())
  await ev(`${BTN} btn(/^Download update/, document.querySelector('.updates-dialog'))?.click()`)
  const dl = await pollStatus(/downloaded and verified|Unable|could not|failed/i)
  rec(`${label}: downloaded and verified`, /downloaded and verified/i.test(dl), dl)
}

async function main() {
  mkdirSync(root, { recursive: true })
  rmSync(path.join(root, 'data1'), { recursive: true, force: true })
  rmSync(path.join(root, 'data2'), { recursive: true, force: true })
  rmSync(path.join(root, 'data3'), { recursive: true, force: true })
  rmSync(path.join(root, 'saved'), { recursive: true, force: true })
  mkdirSync(path.join(root, 'saved'), { recursive: true })
  feed = spawn(process.execPath, ['planning/app/checks/u2-feed.mjs', String(FEED)], { stdio: 'ignore' })
  await wait(1000)

  // ===== S1: Save As answered by the hook =====
  const target = path.join(root, 'saved', 'u4d-never-saved.montage.json')
  launch(path.join(root, 'data1'), target)
  await toDownloaded('S1')
  // Item 4: the explanation before Restart & Install Now (dialog and in-app notice).
  const explain = await ev(`return document.querySelector('[data-testid="updates-install-explain"]')?.innerText ?? null`)
  rec('S1: About dialog says Montage Maker will close, install the update and reopen', /Montage Maker will close, install the update and reopen/.test(explain ?? ''), explain)
  await shot('01-about-downloaded')
  await ev(`${BTN} btn(/^(Later|Close)$/, document.querySelector('.updates-dialog'))?.click(); await wait(500)`)
  const noticeText = await ev(`return document.querySelector('[data-testid="update-notice"]')?.innerText ?? null`)
  rec('S1: in-app notice says it as well, next to Restart & Install Now', /Montage Maker will close, install the update and reopen/.test(noticeText ?? '') && /Restart & Install Now/.test(noticeText ?? ''), noticeText)
  await shot('02-notice-downloaded')
  rec('S1: unsaved change made (never-saved project)', (await makeDirty()).clicked)
  await ev(`document.querySelector('[data-testid="notice-install-now"]')?.click(); await new Promise((r) => setTimeout(r, 900));`)
  const ask = await flowText()
  rec('S1: save question shown', /Save your project before updating\?/.test(ask ?? '') && !!(await ev(`return !!document.querySelector('[data-testid="install-save"]')`)), ask)
  await shot('03-save-question')
  rec('S1: no file before the save', !existsSync(target))
  await ev(`document.querySelector('[data-testid="install-save"]')?.click()`)
  const seen = []
  let goneAt = null
  for (let i = 0; i < 60; i++) {
    await wait(250)
    const t = await flowText()
    if (t === undefined) { if (!(await alive())) { goneAt = i; break } continue }
    if (t && !seen.includes(t)) { seen.push(t); if (/Restarting/.test(t)) await shot('04-restarting').catch(() => {}) }
  }
  rec('S1: Save As used the test-hook path; file exists and reads back as a project', existsSync(target) && Array.isArray(JSON.parse(readFileSync(target, 'utf8')).media), { exists: existsSync(target) })
  rec('S1: install proceeded (Restarting… shown or the app closed)', seen.some((t) => /Restarting/.test(t)) || goneAt !== null, { seen: seen.map((t) => t.replace(/\n+/g, ' / ').slice(0, 100)), goneAt })
  rec('S1: no failure message', !seen.some((t) => /not started|could not be saved|cancelled/i.test(t)))
  killApp(); await wait(2000)

  // ===== S2: Save As cancelled =====
  const target2 = path.join(root, 'saved', 'should-not-exist.montage.json')
  launch(path.join(root, 'data2'), ':cancel')
  await toDownloaded('S2')
  await ev(`${BTN} btn(/^(Later|Close)$/, document.querySelector('.updates-dialog'))?.click(); await wait(500)`)
  rec('S2: unsaved change made', (await makeDirty()).clicked)
  await ev(`document.querySelector('[data-testid="notice-install-now"]')?.click(); await new Promise((r) => setTimeout(r, 900));`)
  await ev(`document.querySelector('[data-testid="install-save"]')?.click()`)
  await wait(2500)
  const cancelled = await flowText()
  await shot('05-save-cancelled')
  rec('S2: cancelled Save As -> "The update was not started … cancelled. Nothing was changed."', /not started/.test(cancelled ?? '') && /cancelled/.test(cancelled ?? ''), cancelled)
  await wait(4000)
  const stillThere = await alive()
  const view = stillThere ? await ev('return { state: (await window.api.updates.get()).status.state }').catch(() => null) : null
  rec('S2: no restart: app still running and update still waiting', stillThere && view?.state === 'downloaded', view)
  rec('S2: no project file written', !existsSync(target2))
  killApp(); await wait(2000)

  // ===== S3: another profile process =====
  const d3 = path.join(root, 'data3')
  launch(d3, null)
  await toDownloaded('S3')
  await ev(`${BTN} btn(/^(Later|Close)$/, document.querySelector('.updates-dialog'))?.click(); await wait(500)`)
  peer = await startPeer(d3, { role: 'profile', jobsRunning: false, unsaved: true })
  await wait(500)
  await ev(`document.querySelector('[data-testid="notice-install-now"]')?.click(); await new Promise((r) => setTimeout(r, 2500));`)
  const b1 = await flowText()
  await shot('06-blocked-other-unsaved')
  rec('S3: other profile has unsaved work -> A blocked and says why', /Not restarting yet/.test(b1 ?? '') && /Another profile has a project with unsaved changes/.test(b1 ?? ''), b1)
  await ev(`${BTN} btn(/^Install Later$/)?.click(); await wait(500)`)
  peer.state = { role: 'profile', jobsRunning: true, unsaved: false }
  await ev(`document.querySelector('[data-testid="notice-install-now"]')?.click(); await new Promise((r) => setTimeout(r, 2500));`)
  const b2 = await flowText()
  await shot('07-blocked-other-job')
  rec('S3: other profile has a running job -> A blocked and says why', /Not restarting yet/.test(b2 ?? '') && /A job is running/.test(b2 ?? ''), b2)
  await ev(`${BTN} btn(/^Install Later$/)?.click(); await wait(500)`)
  rec('S3: A still running', await alive())
  peer.state = { role: 'profile', jobsRunning: false, unsaved: false }
  await ev(`document.querySelector('[data-testid="notice-install-now"]')?.click(); await new Promise((r) => setTimeout(r, 2500));`)
  const b3 = await flowText()
  await shot('08-others-will-close')
  rec('S3: resolved -> A asks to confirm closing the other window', /Other Montage Maker windows will close/.test(b3 ?? ''), b3)
  await ev(`${BTN} btn(/^Restart & Install Now$/, document.querySelector('[data-testid="install-flow"]'))?.click()`)
  const seen3 = []
  let gone3 = null
  for (let i = 0; i < 60; i++) {
    await wait(250)
    const t = await flowText()
    if (t === undefined) { if (!(await alive())) { gone3 = i; break } continue }
    if (t && !seen3.includes(t)) seen3.push(t)
  }
  rec('S3: install proceeded and the other process was asked to close', (seen3.some((t) => /Restarting/.test(t)) || gone3 !== null) && peer.closedAsked, { seen: seen3.map((t) => t.replace(/\n+/g, ' / ').slice(0, 100)), gone3, closedAsked: peer.closedAsked })
  killApp()
  stopPeer(peer)
  feed.kill()
}

try { await main() } catch (e) { rec('script error', false, String(e?.stack ?? e)) }
finally {
  killApp()
  stopPeer(peer)
  feed?.kill()
  mkdirSync(shots, { recursive: true })
  writeFileSync(path.join(shots, 'u4d-dev-results.json'), JSON.stringify(results, null, 1))
  console.log(`\n${results.filter((r) => r.pass).length}/${results.length} passed`)
  process.exit(0)
}
