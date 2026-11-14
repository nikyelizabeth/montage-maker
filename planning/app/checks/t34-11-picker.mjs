// check: oneoff owner=t34-11-picker retire-after=never
// T34-11 in-app check: the real picker process with a hidden profile, an unlisted profile and a listed one.
// Run: node planning/app/checks/t34-11-picker.mjs   (after npm run build). Isolated folders under %TEMP%\mm-p11 only.
import '../../../test/ts-hooks.mjs'
import { spawn, execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'

const { ProfileRegistry } = await import('../../../src/main/profileRegistry.ts')
const { writePrivacy } = await import('../../../src/main/profilePrivacy.ts')
const { hiddenPrivacy } = await import('../../../src/shared/privacy.ts')

const require = createRequire(import.meta.url)
const electron = require(path.resolve('node_modules/electron'))
const repo = path.resolve('.')
const root = path.join(os.tmpdir(), 'mm-p11')
fs.rmSync(root, { recursive: true, force: true })
const regRoot = path.join(root, 'reg')
const fam = path.join(root, 'fam')
fs.mkdirSync(fam, { recursive: true })
const shots = path.resolve('planning/app/shots')
fs.mkdirSync(shots, { recursive: true })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const results = {}
const HID_NAME = 'Zebulon Quux'
const HID_USER = 'quux_login'
const HID_PASS = 'p4ssw0rd-quux!'

// ---- fixture (default Argon2 settings: the picker uses them too) ----
const reg = new ProfileRegistry(regRoot)
await reg.init()
const meLoc = path.join(root, 'data-me')
const annLoc = path.join(root, 'data-ann')
fs.mkdirSync(meLoc, { recursive: true })
fs.mkdirSync(annLoc, { recursive: true })
const me = await reg.addVisible({ displayName: 'Me', location: meLoc, isAdmin: true })
const ann = await reg.addVisible({ displayName: 'Ann Listed', location: annLoc, username: 'annlogin', visibility: 'unlisted' })
const hidId = 'c0ffee0123456789'
const hidLoc = path.join(regRoot, hidId)
fs.mkdirSync(hidLoc, { recursive: true })
await writePrivacy(hidLoc, { ...hiddenPrivacy(), hidden: true })
const h = await reg.createHidden(HID_USER, HID_PASS, { displayName: HID_NAME, location: hidLoc, id: hidId })
h.zero()
fs.mkdirSync(path.join(regRoot, 'picker-data'), { recursive: true })
fs.writeFileSync(path.join(regRoot, 'picker-data', 'picker.json'), JSON.stringify({ openAutomatically: false, hiddenPossible: true }))

// ---- tiny CDP client ----
async function targetWs(port, ms = 30000) {
  const t = Date.now()
  while (Date.now() - t < ms) {
    try {
      const r = await fetch(`http://127.0.0.1:${port}/json`, { signal: AbortSignal.timeout(1500) })
      const page = (await r.json()).find((x) => x.type === 'page')
      if (page) return page.webSocketDebuggerUrl
    } catch {}
    await sleep(500)
  }
  return null
}
function cdp(url) {
  const ws = new WebSocket(url)
  let id = 0
  const pending = new Map()
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data)
    if (d.id && pending.has(d.id)) {
      pending.get(d.id)(d)
      pending.delete(d.id)
    }
  }
  const opened = new Promise((r) => (ws.onopen = r))
  const send = async (method, params = {}) => {
    await opened
    const n = ++id
    return new Promise((res) => {
      pending.set(n, res)
      ws.send(JSON.stringify({ id: n, method, params }))
    })
  }
  return { send, close: () => ws.close() }
}
async function html(c) {
  const d = await c.send('DOM.getDocument', { depth: -1 })
  const o = await c.send('DOM.getOuterHTML', { nodeId: d.result.root.nodeId })
  return o.result?.outerHTML ?? ''
}
async function click(c, selector) {
  const d = await c.send('DOM.getDocument', { depth: -1 })
  const q = await c.send('DOM.querySelector', { nodeId: d.result.root.nodeId, selector })
  if (!q.result?.nodeId) return false
  const b = await c.send('DOM.getBoxModel', { nodeId: q.result.nodeId })
  const [x1, y1, x2, , , y3] = b.result.model.content
  const x = (x1 + x2) / 2
  const y = (y1 + y3) / 2
  for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await c.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 })
  return true
}
async function typeInto(c, selector, text) {
  const d = await c.send('DOM.getDocument', { depth: -1 })
  const q = await c.send('DOM.querySelector', { nodeId: d.result.root.nodeId, selector })
  await c.send('DOM.focus', { nodeId: q.result.nodeId })
  await c.send('Input.insertText', { text })
}
async function enter(c) {
  for (const type of ['keyDown', 'keyUp']) await c.send('Input.dispatchKeyEvent', { type, key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: type === 'keyDown' ? '\r' : undefined })
}
async function shot(c, name) {
  const r = await c.send('Page.captureScreenshot', { format: 'png' })
  const f = path.join(shots, `t34-11-${name}.png`)
  fs.writeFileSync(f, Buffer.from(r.result.data, 'base64'))
  return f
}
function startPicker(port) {
  const env = { ...process.env, MONTAGE_USER_DATA: fam, MM_PROFILES_ROOT: regRoot }
  delete env.ELECTRON_RUN_AS_NODE
  const p = spawn(electron, ['.', '--mm-picker', `--remote-debugging-port=${port}`, '--remote-debugging-address=127.0.0.1'], { cwd: repo, env, stdio: 'ignore' })
  return p
}
const ps = (script) => execFileSync('powershell', ['-NoProfile', '-Command', script], { encoding: 'utf8' }).trim()
const findChild = (id) => ps(`Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like '*--mm-profile=${id}*' -and $_.CommandLine -notlike '*--type=*' } | Select-Object -First 1 -ExpandProperty ProcessId`)
async function waitChild(id, ms = 40000) {
  const t = Date.now()
  while (Date.now() - t < ms) {
    const pid = findChild(id)
    if (pid) return Number(pid)
    await sleep(1000)
  }
  return null
}
const killChildren = (id) => {
  try {
    ps(`Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like '*--mm-profile=${id}*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }`)
  } catch {}
}

try {
  // ---- run A: list, form, wrong credentials, hidden credentials ----
  const pA = startPicker(9340)
  const wsA = await targetWs(9340)
  if (!wsA) throw new Error('picker window did not appear')
  const c = cdp(wsA)
  await sleep(1500)
  const list = await html(c)
  results.listShowsMe = list.includes('Me')
  results.listHidesUnlisted = !list.includes('Ann Listed')
  results.listHidesHidden = !list.includes(HID_NAME) && !list.toLowerCase().includes('quux')
  results.listHasUsernameLink = list.includes('mm-user://form')
  results.shotList = await shot(c, 'picker-list')

  results.openedForm = await click(c, 'a[href="mm-user://form"]')
  await sleep(1500)
  const form = await html(c)
  results.formShown = form.includes('Sign in with a username') && form.includes('name="p"')
  results.shotForm = await shot(c, 'picker-form')

  await typeInto(c, 'input[name=u]', HID_USER)
  await typeInto(c, 'input[name=p]', 'wrong-password-1')
  await enter(c)
  await sleep(6000)
  const afterWrong = await html(c)
  results.wrongShowsSameMessage = afterWrong.includes('No profile matches that username and password.')
  results.wrongStartedNothing = !findChild(hidId)
  results.shotWrong = await shot(c, 'picker-wrong')

  // Fill the form again (the page was reloaded with the error).
  await typeInto(c, 'input[name=u]', HID_USER)
  await typeInto(c, 'input[name=p]', HID_PASS)
  await enter(c)
  const pid = await waitChild(hidId)
  results.hiddenProcessStarted = !!pid
  if (pid) {
    await sleep(8000)
    const title = ps(`(Get-Process -Id ${pid}).MainWindowTitle`)
    results.hiddenWindowTitle = title
    results.hiddenTitleHasNoName = !title.toLowerCase().includes('quux') && !title.toLowerCase().includes('zebulon')
    const cmd = ps(`(Get-CimInstance Win32_Process -Filter "ProcessId=${pid}").CommandLine`)
    results.hiddenCommandLineHasNoSecrets = !/quux|zebulon|p4ssw0rd/i.test(cmd)
    results.hiddenCommandLine = cmd.replace(/\\/g, '/').slice(-160)
  }
  c.close()
  killChildren(hidId)
  await sleep(1500)
  try { pA.kill() } catch {}

  // ---- run B: a visible profile that is off the list is reached by its username alone ----
  const pB = startPicker(9341)
  const wsB = await targetWs(9341)
  const c2 = cdp(wsB)
  await sleep(1500)
  await click(c2, 'a[href="mm-user://form"]')
  await sleep(1500)
  await typeInto(c2, 'input[name=u]', 'annlogin')
  await enter(c2)
  const pidB = await waitChild(ann.id)
  results.unlistedReachedByUsername = !!pidB
  c2.close()
  killChildren(ann.id)
  try { pB.kill() } catch {}
} catch (e) {
  results.error = String(e)
}
killChildren(hidId)
console.log(JSON.stringify(results, null, 2))
