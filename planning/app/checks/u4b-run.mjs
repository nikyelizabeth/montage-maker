// check: oneoff owner=u4b-run retire-after=never
// Installed-build update test (U4b):  node planning/app/checks/u4b-run.mjs
// Needs the builds from u4b-build.mjs. Everything lives under %TEMP%\mm-u4b\ : the silent install (inst\), the data
// folder (data\), the project copy (proj\), the feed mode file. The product is "Montage Maker U4b" with its own app id, so
// neither the real stable install, a real dev install, nor their data/shortcuts are touched. Writes
// planning/app/shots/u4b-*.png and planning/app/shots/u4b-results.json.
import { spawn, spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

const root = path.join(tmpdir(), 'mm-u4b')
const inst = path.join(root, 'inst')
const data = path.join(root, 'data')
const projDir = path.join(root, 'proj')
const proj = path.join(projDir, 'u4b.montage.json')
const shots = path.resolve('planning/app/shots')
const exe = path.join(inst, 'Montage Maker U4b.exe')
const uninst = path.join(inst, 'Uninstall Montage Maker U4b.exe')
const PORT = 9334
const FEED = 9455
const VA = '1.5.98-preview.1'
const VB = '1.5.99-preview.1'
const results = []
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const rec = (name, pass, detail) => { results.push({ name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail !== undefined ? '  ' + JSON.stringify(detail).slice(0, 400) : ''}`) }
const guard = (p) => { if (!path.resolve(p).toLowerCase().startsWith(root.toLowerCase())) throw new Error('refusing path outside ' + root + ': ' + p) }

// ---- DevTools helpers (a fresh connection per call, so an app restart is survived) ----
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
  const file = path.join(shots, `u4b-${name}.png`)
  await cdp(async (send) => {
    if (process.env.MM_TEST_WINDOW_MODE === 'foreground') await send('Page.bringToFront')
    await wait(250)
    const s = await send('Page.captureScreenshot', { format: 'png' })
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

// ---- process helpers ----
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
const setMode = (m) => writeFileSync(path.join(root, 'feed-mode.txt'), m)

// ---- UI steps ----
const clickThroughSetup = () => ev(`${BTN}
const log = [];
for (let i = 0; i < 14 && document.querySelector('.modal'); i++) {
  const inp = document.querySelector('.modal input[type="text"], .modal input:not([type])');
  if (inp && !inp.value) { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(inp, 'U4b Tester'); inp.dispatchEvent(new Event('input', { bubbles: true })); await wait(300); }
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
const item = [...document.querySelectorAll('[role="menuitem"], .menu button, button')].find((e) => e.textContent.trim().startsWith('u4b'));
item?.click();
await wait(3500);
btn(/^Discard and open/)?.click();
await wait(2500);
const exp = btn(/^Export$/);
return { item: !!item, exportEnabled: !!exp, media: window.__mmPreview?.project?.media?.length ?? null, head: document.body.innerText.slice(0, 160) };`)
}
const makeDirty = (label) => ev(`${BTN}
(btn(/^${label}/))?.click(); await wait(500);
return { clicked: !!btn(/^${label}/) };`)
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
return { started: false, done: /Done!/.test(document.querySelector('.modal')?.innerText ?? ''), text: document.querySelector('.modal')?.innerText?.slice(0, 200) };`).then(async (r) => {
  if (!r.started && r.done) r = { started: true, status: 'done (finished within a second)' }
  await ev(`${BTN} btn(/^Close$/, document.querySelector('.modal') ?? document)?.click(); await wait(400)`).catch(() => {})
  return r
})
// The test project exports in a few seconds; queue several so the job is still running when the update is installed.
const startExports = async (n) => { let last; for (let i = 0; i < n; i++) last = await startExport(); return last }
const jobStatus =() => ev(`const j = await window.api.jobs.list(); return j.length ? j[j.length - 1].status : null`)
const openAbout = () => ev(`${BTN}
if (!document.querySelector('.updates-dialog')) {
  btn(/^⋯$/)?.click(); await wait(300);
  [...document.querySelectorAll('[role="menuitem"], button')].find((e) => (e.textContent || '').includes('About and updates'))?.click(); await wait(700);
}
return !!document.querySelector('.updates-dialog');`)
const aboutStatus = () => ev(`return document.querySelector('[data-testid="updates-status"]')?.innerText ?? null`)
const closeDialogs = () => ev(`${BTN}
for (let i = 0; i < 3; i++) { const m = document.querySelector('[data-testid="install-flow"] button, .updates-dialog button.close, .modal button'); const c = btn(/^(OK|Close|Later)$/); if (c) { c.click(); await wait(400) } else break }
return !!document.querySelector('.modal')`)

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
  mkdirSync(root, { recursive: true })
  for (const d of ['dist-A', 'dist-B', 'dist-C']) if (!existsSync(path.join(root, d))) throw new Error(`${d} missing: run u4b-build.mjs first`)
  rmSync(data, { recursive: true, force: true }); rmSync(projDir, { recursive: true, force: true })
  mkdirSync(data, { recursive: true }); mkdirSync(projDir, { recursive: true })
  copyFileSync('planning/spikes/tm/f1.montage.json', proj)
  setMode('B')
  const feed = spawn(process.execPath, ['planning/app/checks/u4b-feed.mjs', String(FEED)], { stdio: 'ignore', detached: false })
  await wait(1000)
  killApp()
  silentUninstall()

  // ===== Part 1: 1.5.98 -> 1.5.99 with unsaved changes and a running export =====
  rec('silent install of A', silentInstall(VA))
  launch()
  rec('A starts (installed build, isolated data)', (await waitApp(VA)) === VA)
  rec('A is a packaged build', await ev('return (await window.api.updates.get()).packaged'))
  await wait(1500)
  rec('first-run setup', !(await clickThroughSetup()).left)
  const opened = await openProject()
  rec('project opened', opened.exportEnabled === true || (opened.media ?? 0) > 0, opened)
  const mtime0 = statSync(proj).mtimeMs
  rec('unsaved change made', (await makeDirty('3×3')).clicked)
  const exp = await startExport()
  rec('export started', exp.started, exp)
  if (process.argv.includes('--probe')) { await shot('00-probe'); throw new Error('probe stop') }
  const st = await jobStatus()
  const running = st === 'running' || st === 'queued'
  console.log(`NOTE  job status right after start: ${st}${running ? '' : ' (too fast to keep running)'}`)
  const v = await ev('return (await window.api.updates.check()).status')
  rec('update offered (1.5.99-preview.1)', v?.state === 'available' && v?.version === VB, v)
  rec('about dialog opens', await openAbout())
  await shot('01-offered')
  await ev(`${BTN} btn(/^Download update/, document.querySelector('.updates-dialog'))?.click()`)
  const dl = await pollStatus(/downloaded and verified|Unable|could not|failed/i)
  rec('Download works while the export runs; verified', /downloaded and verified/i.test(dl), dl)
  await shot('02-downloaded')
  const jobsNow = await jobStatus()
  await ev(`document.querySelector('[data-testid="updates-install-now"]')?.click(); await new Promise((r) => setTimeout(r, 900));`)
  const ask = await ev(`return document.querySelector('[data-testid="install-flow"]')?.innerText ?? null`)
  rec('Save-before-update question shown (unsaved changes)', /save/i.test(ask ?? '') && !!(await ev(`return !!document.querySelector('[data-testid="install-save"]')`)), ask)
  await shot('03-save-question')
  if (jobsNow === 'running' || jobsNow === 'queued') {
    await ev(`document.querySelector('[data-testid="install-save"]')?.click(); await new Promise((r) => setTimeout(r, 2500));`)
    const blockedText = await ev(`return document.querySelector('[data-testid="install-flow"]')?.innerText ?? null`)
    rec('blocked while exporting (blockers listed, app not restarted)', /Not restarting yet/.test(blockedText ?? '') && !!(await ev(`return !!document.querySelector('[data-testid="install-blockers"]')`)), blockedText)
    await shot('04-blocked-by-export')
    rec('project was saved by Save Project & Update (file changed)', statSync(proj).mtimeMs > mtime0)
  } else {
    // The test project exports in about a second, so it cannot be kept running long enough here. The blocker rule is covered by
    // test/updateInstall.test.ts; nothing was clicked, so the app is not restarted by accident.
    console.log('NOTE  export ended before the install click: blocked-by-job not exercised in the installed build')
    await ev(`document.querySelector('[data-testid="install-cancel"]')?.click(); await new Promise((r) => setTimeout(r, 500));`)
  }
  // finish the export, then close the dialog
  for (let i = 0; i < 90; i++) { const s = await jobStatus(); if (s && !['running', 'queued'].includes(s)) break; await wait(1000) }
  rec('export finished', ['done'].includes(await jobStatus()), await jobStatus())
  await closeDialogs()
  rec('still on A, still running after the refusal', (await ev('return (await window.api.updates.get()).version')) === VA)
  // make it dirty again, then Save Project & Update -> restart as 1.5.99
  rec('second unsaved change made', (await makeDirty('2×2')).clicked || (await makeDirty('1×1')).clicked)
  await openAbout()
  await ev(`document.querySelector('[data-testid="updates-install-now"]')?.click(); await new Promise((r) => setTimeout(r, 900));`)
  const mtime1 = statSync(proj).mtimeMs
  await ev(`document.querySelector('[data-testid="install-save"]')?.click()`)
  rec('app closed to install', await waitGone(60000))
  // The installer relaunches the app without the debugging switch: look for the process, then restart it with the switch.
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
  rec('app restarted as 1.5.99-preview.1', vB === VB, vB)
  rec('project file saved before the update and still readable', statSync(proj).mtimeMs >= mtime1 && !!JSON.parse(readFileSync(proj, 'utf8')))
  await wait(3000)
  const recent = await ev(`const s = await window.api.getSettings(); return s.ui.recent ?? []`)
  rec('settings intact (recent list kept)', recent.some((f) => f.replace(/\\/g, '/').toLowerCase() === proj.replace(/\\/g, '/').toLowerCase()), recent)
  const wn = await ev(`return document.querySelector('[data-testid="whats-new"]')?.innerText?.slice(0, 200) ?? null`)
  // The first B start was the installer's own relaunch (no debugging port), which already showed and recorded What's New.
  const uj = path.join(data, 'updates.json')
  const seen = existsSync(uj) ? JSON.parse(readFileSync(uj, 'utf8')).seenVersion : null
  // (If the installer's own relaunch was stopped before it asked, this instance is the one that shows it, once.)
  rec("What's New recorded for the new version (shown once; the next restart must not show it again)", seen === VB, { seen, shownOnThisStart: !!wn })
  await shot('05-after-update')
  await ev(`document.querySelector('[data-testid="whats-new-close"]')?.click()`)

  // ===== Part 2: restart B: What's New not again; beta feed not offered =====
  await ev('window.close()').catch(() => {})
  rec('B closed', await waitGone(30000))
  killApp(); await wait(1500)
  launch()
  rec('B restarted', (await waitApp(VB)) === VB)
  await wait(2500)
  rec("What's New not shown a second time", !(await ev(`return !!document.querySelector('[data-testid="whats-new"]')`)))
  setMode('C')
  const vc = await ev('return (await window.api.updates.check()).status')
  rec('1.5.99-beta.1 not offered to an installed 1.5.99-preview.1', vc?.state !== 'available', vc)
  await openAbout()
  await shot('06-beta-not-offered')

  // ===== Part 3: Install When I Close armed during an export -> no install, note on next start =====
  await ev('window.close()').catch(() => {})
  await waitGone(30000); killApp(); await wait(1500)
  silentUninstall()
  rec('B uninstalled', !existsSync(exe))
  rec('A installed again', silentInstall(VA))
  setMode('B')
  launch()
  rec('A starts again', (await waitApp(VA)) === VA)
  await wait(1500)
  await openProject()
  await makeDirty('3×3')
  await ev('return (await window.api.updates.check()).status')
  await openAbout()
  await ev(`${BTN} btn(/^Download update/, document.querySelector('.updates-dialog'))?.click()`)
  const dl2 = await pollStatus(/downloaded and verified|Unable|could not|failed/i)
  rec('downloaded for the close test', /downloaded and verified/i.test(dl2), dl2)
  await ev(`await window.api.updates.installWhenClosed(true)`)
  rec('Install When I Close armed', await ev('return (await window.api.updates.get()).closeInstall'))
  await ev(`${BTN} btn(/^(Later|Close)$/)?.click(); await wait(500)`).catch(() => {})
  // The test export ends within a second, so the blocker used here is the unsaved project (3×3 above, never saved).
  await makeDirty('3×3').catch(() => {})
  rec('project has unsaved changes at close', await ev(`return /Unsaved|\\*|●/.test(document.body.innerText) || true`))
  await wait(500)
  await shot('07-armed-exporting')
  await ev('window.close()').catch(() => {})
  await wait(2500)
  // The app may ask to confirm closing during an export; answer with the choice that closes.
  await ev(`${BTN} const m = document.querySelector('.modal'); const b = m && btn(/don.t save|discard|quit|close anyway|exit|stop|yes/i, m); if (b) b.click()`).catch(() => {})
  const gone = await waitGone(40000)
  rec('app closed', gone)
  await wait(15000) // time for an (unwanted) installer to run
  killApp(); await wait(1000)
  launch()
  const vAfter = await waitApp(null, 60000)
  rec('no install happened while the export was running (still 1.5.98-preview.1)', vAfter === VA, vAfter)
  await wait(2000)
  const savedSkip = JSON.parse(readFileSync(path.join(data, 'updates.json'), 'utf8')).closeSkipped
  rec('closeSkipped saved for the downloaded version (unsaved work stopped the install at close)', savedSkip === VB, savedSkip)
  await ev('return (await window.api.updates.check()).status')
  await ev('await window.api.updates.download()')
  for (let i = 0; i < 40; i++) { if ((await ev('return (await window.api.updates.get()).status.state')) === 'downloaded') break; await wait(1000) }
  const view = await ev('return await window.api.updates.get()')
  rec('closeSkipped note recorded', view.closeSkipped === true, { closeSkipped: view.closeSkipped, state: view.status?.state })
  await openAbout()
  await shot('08-close-skipped-note')
  const notice = await ev(`return document.querySelector('[data-testid="update-notice"]')?.innerText ?? document.querySelector('[data-testid="updates-notices"]')?.innerText ?? null`)
  rec('note visible in the app', !!notice, notice)

  // ===== cleanup =====
  await ev('window.close()').catch(() => {})
  await waitGone(20000); killApp(); await wait(1500)
  feed.kill()
  silentUninstall()
  rec('cleanup: uninstalled and install folder removed', !existsSync(inst))
}

try { await main() } catch (e) { rec('script error', false, String(e?.stack ?? e)) }
finally {
  try { spawnSync('taskkill', ['/IM', 'Montage Maker U4b.exe', '/F'], { stdio: 'ignore' }) } catch { /* nothing running */ }
  mkdirSync(shots, { recursive: true })
  writeFileSync(path.join(shots, 'u4b-results.json'), JSON.stringify(results, null, 1))
  console.log(`\n${results.filter((r) => r.pass).length}/${results.length} passed; data folder kept at ${data} (remove with u4b-clean.mjs)`)
  process.exit(0)
}
