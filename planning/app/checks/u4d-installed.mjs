// check: oneoff owner=u4d-installed retire-after=never
// U4d installed-build check:  node planning/app/checks/u4d-installed.mjs
// Needs the installers from u4b-build.mjs (%TEMP%\mm-u4b\dist-A, dist-B). Same sandbox as u4b-run.mjs ("Montage Maker U4b",
// own app id, data under %TEMP%\mm-u4b\data). Checks: a LONG export (planning/spikes/tm/f1-long.montage.json, 4K60, ~minutes)
// is still running when Restart & Install Now is clicked -> refused with the running job listed, app not restarted; after the
// export finishes the install works (app closes, comes back as the new version, project kept).
// Writes planning/app/shots/u4d-inst-*.png and u4d-installed-results.json.
import { spawn, spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

const root = path.join(tmpdir(), 'mm-u4b')
const inst = path.join(root, 'inst')
const data = path.join(root, 'data')
const projDir = path.join(root, 'proj')
const proj = path.join(projDir, 'u4d.montage.json')
const shots = path.resolve('planning/app/shots')
const exe = path.join(inst, 'Montage Maker U4b.exe')
const uninst = path.join(inst, 'Uninstall Montage Maker U4b.exe')
const PORT = 9334
const FEED = 9455
const VA = '1.5.98-preview.1'
const VB = '1.5.99-preview.1'
const results = []
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const rec = (name, pass, detail) => { results.push({ name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail !== undefined ? '  ' + JSON.stringify(detail).slice(0, 500) : ''}`) }
const guard = (p) => { if (!path.resolve(p).toLowerCase().startsWith(root.toLowerCase())) throw new Error('refusing path outside ' + root + ': ' + p) }
let feed = null

async function page() {
  const targets = await (await fetch(`http://127.0.0.1:${PORT}/json`, { signal: AbortSignal.timeout(2000) })).json()
  const pages = targets.filter((t) => t.type === 'page' && t.url.startsWith('file:') && !t.url.includes('#text-worker'))
  const sig = JSON.stringify(pages.map((t) => [t.title, t.url.slice(-60)]))
  if (sig !== page.last) { page.last = sig; console.log('TARGETS', sig) }
  // After first-run setup the installed build can have a profile picker page next to the editor: use the editor.
  return pages.find((t) => !/picker/i.test(t.url) && !/who|picker/i.test(t.title)) ?? pages[0] ?? null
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
  const file = path.join(shots, `u4d-inst-${name}.png`)
  await cdp(async (send) => {
    await send('Page.enable')
    await send('Emulation.setFocusEmulationEnabled', { enabled: true })
    if (process.env.MM_TEST_WINDOW_MODE === 'foreground') await send('Page.bringToFront')
    await wait(700)
    const s = await send('Page.captureScreenshot', { format: 'png', fromSurface: true })
    writeFileSync(file, Buffer.from(s.result.data, 'base64'))
  })
  return file
}
async function waitApp(version, ms = 90000) {
  const end = Date.now() + ms
  while (Date.now() < end) {
    try {
      const v = await ev('return (await window.api.updates.get()).version')
      if (!version || v === version) return v
    } catch { /* not up yet */ }
    await wait(1500)
  }
  return null
}
async function waitGone(ms = 40000) {
  const end = Date.now() + ms
  while (Date.now() < end) {
    try { await page() } catch { return true }
    await wait(1000)
  }
  return false
}
const BTN = `const btn = (re, root = document) => [...root.querySelectorAll('button')].find((b) => re.test(b.textContent.trim()) && !b.disabled);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));`

function launch() {
  const env = { ...process.env, MONTAGE_USER_DATA: data }
  for (const k of ['MM_UPDATE_DEV_CHECK', 'MM_UPDATE_FEED_URL', 'MM_ENABLE_LOCK', 'MM_PROFILES_TEST', 'MM_PROFILES_ROOT', 'MM_TEST_HOOKS']) delete env[k]
  spawn(exe, [`--remote-debugging-port=${PORT}`, '--remote-debugging-address=127.0.0.1'], { env, detached: true, stdio: 'ignore' }).unref()
}
function killApp() { spawnSync('taskkill', ['/IM', 'Montage Maker U4b.exe', '/F'], { stdio: 'ignore' }) }
function silentInstall(version) {
  guard(inst)
  const setup = path.join(root, version === VA ? 'dist-A' : 'dist-B', `Montage-Maker-Setup-${version}.exe`)
  for (let i = 0; i < 3; i++) {
    const r = spawnSync(setup, ['/S', `/D=${inst}`], { windowsVerbatimArguments: true, timeout: 180000 })
    if (r.status === 0 && existsSync(exe)) return true
    console.log(`install attempt ${i + 1}: exit ${r.status}, error ${r.error?.code ?? 'none'}`)
    spawnSync(process.execPath, ['-e', 'setTimeout(()=>{},6000)'])
  }
  return false
}
function silentUninstall() {
  guard(inst)
  if (existsSync(uninst)) spawnSync(uninst, ['/S', `_?=${inst}`], { windowsVerbatimArguments: true, timeout: 120000 })
  rmSync(inst, { recursive: true, force: true })
}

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
const openProject = async () => {
  await ev(`${BTN}
const FILE = ${JSON.stringify(proj.replace(/\\/g, '/'))};
const s = await window.api.getSettings();
await window.api.setSettings({ ...s, ui: { ...s.ui, recent: [FILE, ...(s.ui.recent ?? []).filter((f) => f !== FILE)] } });
setTimeout(() => location.reload(), 100);
return 'reloading';`)
  await wait(5000)
  await waitApp(null, 30000)
  return ev(`${BTN}
btn(/^Project/)?.click(); await wait(500);
const item = [...document.querySelectorAll('[role="menuitem"], .menu button, button')].find((e) => e.textContent.trim().startsWith('u4d'));
item?.click();
await wait(3500);
btn(/^Discard and open/)?.click();
await wait(2500);
const exp = btn(/^Export$/);
return { item: !!item, exportEnabled: !!exp, media: window.__mmPreview?.project?.media?.length ?? null };`)
}
const startExport = () => ev(`${BTN}
const before = (await window.api.jobs.list()).length;
btn(/^Export$/)?.click(); await wait(1500);
const dlg = document.querySelector('.modal.export-dialog') ?? document.querySelector('.modal');
const go = dlg && [...dlg.querySelectorAll('button.primary')].find((b) => /^Export/.test(b.textContent.trim()));
if (!go || go.disabled) return { started: false, text: dlg?.innerText?.slice(0, 300) };
go.click();
for (let i = 0; i < 20; i++) {
  await wait(500);
  const m = document.querySelector('.modal'); const alt = m && btn(/keep both|new name|rename|use .*name/i, m); if (alt) alt.click();
  const jobs = await window.api.jobs.list();
  if (jobs.length > before) return { started: true, status: jobs[jobs.length - 1].status };
}
return { started: false, text: document.querySelector('.modal')?.innerText?.slice(0, 200) };`).then(async (r) => {
  await ev(`${BTN} btn(/^(Close|Hide|Minimi[sz]e|Run in background)$/, document.querySelector('.modal') ?? document)?.click(); await wait(400)`).catch(() => {})
  return r
})
const jobInfo = () => ev(`const j = await window.api.jobs.list(); const l = j[j.length - 1]; return l ? { status: l.status, progress: l.progress ?? l.percent ?? null, name: l.title ?? l.name ?? l.label ?? null } : null`)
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

async function main() {
  for (const d of ['dist-A', 'dist-B']) if (!existsSync(path.join(root, d))) throw new Error(`${d} missing: run u4b-build.mjs first`)
  rmSync(data, { recursive: true, force: true }); rmSync(projDir, { recursive: true, force: true })
  mkdirSync(data, { recursive: true }); mkdirSync(projDir, { recursive: true })
  copyFileSync('planning/spikes/tm/f1-long.montage.json', proj)
  writeFileSync(path.join(root, 'feed-mode.txt'), 'B')
  feed = spawn(process.execPath, ['planning/app/checks/u4b-feed.mjs', String(FEED)], { stdio: 'ignore' })
  await wait(1000)
  killApp()
  silentUninstall()

  rec('silent install of A (1.5.98-preview.1)', silentInstall(VA))
  launch()
  rec('A starts (installed build)', (await waitApp(VA)) === VA)
  await wait(1500)
  rec('first-run setup', !(await clickThroughSetup()).left)
  const opened = await openProject()
  rec('long project opened', opened.exportEnabled === true || (opened.media ?? 0) > 0, opened)
  const exp = await startExport()
  rec('long export started', exp.started, exp)
  const t0 = Date.now()
  await wait(2000)
  const j0 = await jobInfo()
  rec('export is running', j0?.status === 'running' || j0?.status === 'queued', j0)
  const st = await ev('return (await window.api.updates.check()).status')
  rec('update offered', st?.state === 'available' && st?.version === VB, st)
  rec('about dialog opens', await openAbout())
  await ev(`${BTN} btn(/^Download update/, document.querySelector('.updates-dialog'))?.click()`)
  const dl = await pollStatus(/downloaded and verified|Unable|could not|failed/i)
  rec('downloaded and verified while the export runs', /downloaded and verified/i.test(dl), dl)
  const j1 = await jobInfo()
  console.log(`NOTE  export after ${Math.round((Date.now() - t0) / 1000)} s: ${JSON.stringify(j1)}`)
  const explain = await ev(`return document.querySelector('[data-testid="updates-install-explain"]')?.innerText ?? null`)
  rec('About dialog tells what Restart & Install Now does', /will close, install the update and reopen/.test(explain ?? ''), explain)
  rec('export still running at the install click (the point of the long project)', j1?.status === 'running' || j1?.status === 'queued', j1)
  await shot('01-before-install-click')
  await ev(`document.querySelector('[data-testid="updates-install-now"]')?.click(); await new Promise((r) => setTimeout(r, 2500));`)
  const blocked = await ev(`return document.querySelector('[data-testid="install-flow"]')?.innerText ?? null`)
  await shot('02-refused-export-running')
  rec('Restart & Install Now refused: "Not restarting yet" + the running job listed', /Not restarting yet/.test(blocked ?? '') && /A job is running \(an export/.test(blocked ?? ''), blocked)
  rec('still on A, app still open', (await ev('return (await window.api.updates.get()).version')) === VA)
  await ev(`${BTN} btn(/^Install Later$/)?.click(); await wait(500)`)
  const j2 = await jobInfo()
  rec('export kept running after the refusal', j2?.status === 'running' || j2?.status === 'queued' || j2?.status === 'done', j2)
  // wait for the export to end
  let last = null
  for (let i = 0; i < 480; i++) { last = await jobInfo(); if (last && !['running', 'queued'].includes(last.status)) break; await wait(1000) }
  console.log(`NOTE  export took about ${Math.round((Date.now() - t0) / 1000)} s in total; ended as ${JSON.stringify(last)}`)
  rec('export finished', last?.status === 'done', last)
  await openAbout()
  await shot('03-after-export')
  const mt = statSync(proj).mtimeMs
  await ev(`document.querySelector('[data-testid="updates-install-now"]')?.click()`)
  rec('install allowed after the export: app closed to install', await waitGone(60000))
  let relaunched = false
  for (let i = 0; i < 60 && !relaunched; i++) {
    await wait(2000)
    relaunched = String(spawnSync('tasklist', ['/FI', 'IMAGENAME eq Montage Maker U4b.exe', '/FO', 'CSV', '/NH']).stdout).includes('Montage Maker U4b.exe')
  }
  rec('installer relaunched the app by itself', relaunched)
  await wait(8000)
  killApp(); await wait(2000)
  launch()
  const vB = await waitApp(VB, 120000)
  rec('app is now 1.5.99-preview.1', vB === VB, vB)
  rec('project file untouched/readable', statSync(proj).mtimeMs === mt && !!JSON.parse(readFileSync(proj, 'utf8')))
  await wait(2500)
  await shot('04-after-update')
  await ev('window.close()').catch(() => {})
  await waitGone(20000); killApp(); await wait(1500)
  silentUninstall()
  rec('cleanup: uninstalled', !existsSync(inst))
}

try { await main() } catch (e) { rec('script error', false, String(e?.stack ?? e)) }
finally {
  killApp()
  feed?.kill()
  mkdirSync(shots, { recursive: true })
  writeFileSync(path.join(shots, 'u4d-installed-results.json'), JSON.stringify(results, null, 1))
  console.log(`\n${results.filter((r) => r.pass).length}/${results.length} passed`)
  process.exit(0)
}
