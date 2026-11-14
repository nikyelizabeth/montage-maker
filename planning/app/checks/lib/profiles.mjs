// Harness for a family of profile processes (QA3e). With MM_PROFILES_TEST the app opens DevTools itself on a random local port per
// process and writes it to DevToolsActivePort in that process's data folder, so lib/fresh.mjs (fixed --remote-debugging-port) cannot
// connect. This helper starts the family, finds every live process by scanning those files, evaluates code in any of them, and drives
// the picker (a script-less data: page: read with DOM.*, click with real mouse input).
//
//   const fam = await startFamily()                       // legacy process, isolated data + registry under %TEMP%
//   await fam.ev(fam.window(), `return 1`)               // the editor window of whichever process has one
//   await fam.relaunch()                                  // closes everything, starts again on the same folders (picker or profile)
//   await fam.pickerCards()                               // names shown by the picker, or null when no picker is open
//   await fam.pickerClick('Bea')                         // clicks that card
//   await fam.stop()
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { ensureCheckStats } from './check-stats.mjs'
ensureCheckStats()

const repo = process.cwd()
export const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const withTimeout = (p, ms, what) => Promise.race([p, new Promise((_, j) => setTimeout(() => j(new Error(`${what} did not finish in ${Math.round(ms / 1000)} s`)), ms))])
const electronExe = () => {
  const own = path.join(repo, 'node_modules', 'electron', 'dist', 'electron.exe')
  return existsSync(own) ? own : path.join(process.env.USERPROFILE ?? '', 'Projects', 'montage-maker', 'node_modules', 'electron', 'dist', 'electron.exe')
}
function activePortFiles(roots) {
  const found = []
  const walk = (d, depth) => {
    let names = []
    try { names = readdirSync(d) } catch { return }
    for (const n of names) {
      const p = path.join(d, n)
      if (n === 'DevToolsActivePort') found.push(p)
      else if (depth > 0) { try { if (statSync(p).isDirectory()) walk(p, depth - 1) } catch { /* gone */ } }
    }
  }
  for (const r of roots) walk(r, 4)
  return found
}

export async function startFamily(opts = {}) {
  const stamp = Date.now()
  const data = opts.data ?? path.join(tmpdir(), 'mm-h1', `fam-${stamp}`)
  const reg = `${data}-profiles`
  if (!path.resolve(data).toLowerCase().startsWith(path.resolve(tmpdir()).toLowerCase() + path.sep)) throw new Error(`Refusing data folder outside %TEMP%: ${data}`)
  mkdirSync(data, { recursive: true })
  mkdirSync(reg, { recursive: true })

  const launch = () => {
    const env = { ...process.env, MONTAGE_USER_DATA: data, MM_PROFILES_TEST: '1', MM_PROFILES_ROOT: reg, MM_TEST_HOOKS: '1' }
    for (const k of ['MM_ENABLE_LOCK', 'MM_TEST_OPEN_PATH', 'MM_TEST_SAVEAS_PATH']) delete env[k]
    spawn(electronExe(), ['.'], { cwd: repo, env, stdio: 'ignore', detached: false })
  }

  /** Every live process: [{ port, file, targets }] (stale files, whose port no longer answers, are skipped). */
  async function procs() {
    const out = []
    for (const file of activePortFiles([data, reg])) {
      const port = Number(readFileSync(file, 'utf8').split(/\r?\n/)[0])
      try {
        const targets = await (await fetch(`http://127.0.0.1:${port}/json`, { signal: AbortSignal.timeout(1500) })).json()
        out.push({ port, file, targets })
      } catch { /* stale */ }
    }
    return out
  }
  const isEditor = (t) => t.type === 'page' && t.url.startsWith('file:') && !/#text-worker|picker|#view|#popout|view=/i.test(t.url)
  const isPicker = (t) => t.type === 'page' && t.url.startsWith('data:text/html')
  /** The first live editor window (any process), as { port, target }, or null. */
  async function window() {
    for (const p of await procs()) { const t = p.targets.find(isEditor); if (t) return { port: p.port, target: t } }
    return null
  }
  async function picker() {
    for (const p of await procs()) { const t = p.targets.find(isPicker); if (t) return { port: p.port, target: t } }
    return null
  }
  async function waitFor(fn, ms, what) {
    const end = Date.now() + ms
    while (Date.now() < end) { const r = await fn().catch(() => null); if (r) return r; await wait(700) }
    throw new Error(`Timed out waiting for ${what}`)
  }
  async function conn(target) {
    const ws = new WebSocket(target.webSocketDebuggerUrl)
    let id = 0
    const pend = new Map()
    ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) pend.get(m.id)(m) }
    await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error('DevTools connection failed')) })
    const send = (method, params = {}) => new Promise((resolve) => { const i = ++id; pend.set(i, resolve); ws.send(JSON.stringify({ id: i, method, params })) })
    return { send, close: () => ws.close() }
  }
  /** Runs an async function body in the given window ({ target }); `return` a JSON-able value. */
  async function ev(w, body, ms = 30000) {
    const c = await conn(w.target)
    try {
      return await withTimeout((async () => {
        const r = await c.send('Runtime.evaluate', { expression: `(async () => {\n${body}\n})()`, awaitPromise: true, returnByValue: true })
        if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description ?? r.result.exceptionDetails.text)
        return r.result?.result?.value
      })(), ms, 'DevTools call')
    } finally { c.close() }
  }
  async function shot(w, file) {
    const c = await conn(w.target)
    try {
      mkdirSync(path.dirname(file), { recursive: true })
      await c.send('Emulation.setFocusEmulationEnabled', { enabled: true })
      // Page.bringToFront can activate the OS window (and switch the owner's virtual desktop): foreground mode only.
      if (process.env.MM_TEST_WINDOW_MODE === 'foreground') await c.send('Page.bringToFront')
      await c.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: -1, y: -1, button: 'none', buttons: 0 })
      await wait(500)
      const s = await c.send('Page.captureScreenshot', { format: 'png', fromSurface: true })
      writeFileSync(file, Buffer.from(s.result.data, 'base64'))
      return file
    } finally { c.close() }
  }

  /** The picker's cards: [{ name, sub }] read from the page's own HTML (it runs no script), or null when no picker window is open. */
  async function pickerCards() {
    const w = await picker()
    if (!w) return null
    const c = await conn(w.target)
    try {
      const doc = await c.send('DOM.getDocument', { depth: -1 })
      const html = (await c.send('DOM.getOuterHTML', { nodeId: doc.result.root.nodeId })).result.outerHTML
      const cards = [...html.matchAll(/<a class="card[^"]*"[^>]*>(.*?)<\/a>/gs)].map((m) => ({ name: /class="nm">([^<]*)</.exec(m[1])?.[1] ?? '', sub: /class="sub">([^<]*)</.exec(m[1])?.[1] ?? '' }))
      const text = html.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
      return { cards, text }
    } finally { c.close() }
  }
  /** Real mouse click on the centre of the first element matching `selector` (or the card whose name is `name`) in the picker window. */
  async function pickerClick({ name, selector }) {
    const w = await picker()
    if (!w) throw new Error('no picker window')
    const c = await conn(w.target)
    try {
      await c.send('DOM.enable')
      const doc = await c.send('DOM.getDocument', { depth: -1 })
      const sel = selector ?? 'a.card'
      const all = (await c.send('DOM.querySelectorAll', { nodeId: doc.result.root.nodeId, selector: sel })).result.nodeIds
      let node = null
      for (const nodeId of all) {
        const html = (await c.send('DOM.getOuterHTML', { nodeId })).result.outerHTML
        if (!name || new RegExp(`class="nm">${name}<`).test(html)) { node = nodeId; break }
      }
      if (!node) throw new Error(`no element for ${name ?? sel}`)
      const q = (await c.send('DOM.getContentQuads', { nodeId: node })).result.quads[0]
      const x = (q[0] + q[2] + q[4] + q[6]) / 4, y = (q[1] + q[3] + q[5] + q[7]) / 4
      for (const [type, extra] of [['mouseMoved', {}], ['mousePressed', { button: 'left', clickCount: 1 }], ['mouseReleased', { button: 'left', clickCount: 1 }]]) await c.send('Input.dispatchMouseEvent', { type, x, y, ...extra })
      return true
    } finally { c.close() }
  }
  /** Types into a picker form field (click it, then insert the text). */
  async function pickerType(selector, text) {
    await pickerClick({ selector })
    const w = await picker()
    const c = await conn(w.target)
    try { await c.send('Input.insertText', { text }) } finally { c.close() }
  }
  async function pickerKey(key) {
    const w = await picker()
    const c = await conn(w.target)
    try {
      const code = key === 'Enter' ? 13 : 0
      await c.send('Input.dispatchKeyEvent', { type: 'keyDown', key, code: key, windowsVirtualKeyCode: code, text: key === 'Enter' ? '\r' : undefined })
      await c.send('Input.dispatchKeyEvent', { type: 'keyUp', key, code: key, windowsVirtualKeyCode: code })
    } finally { c.close() }
  }

  /** Asks every live process to close (Browser.close over its DevTools socket): no process ids are needed. */
  async function closeAll() {
    for (const p of await procs()) {
      try {
        const v = await (await fetch(`http://127.0.0.1:${p.port}/json/version`, { signal: AbortSignal.timeout(1500) })).json()
        const c = await conn({ webSocketDebuggerUrl: v.webSocketDebuggerUrl })
        c.send('Browser.close').catch(() => {})
        await wait(300)
        c.close()
      } catch { /* already gone */ }
    }
    for (let i = 0; i < 20 && (await procs()).length; i++) await wait(500)
  }

  const fam = {
    data, reg, procs, window, picker, ev, shot, waitFor, pickerCards, pickerClick, pickerType, pickerKey, closeAll,
    async relaunch() { await closeAll(); await wait(2000); launch() },
    /** Closes every process, then removes the isolated data + registry folders this run created under %TEMP%\mm-h1 (never a caller-supplied data folder). MM_KEEP_TEMP=1 keeps them for debugging. */
    async stop() {
      await closeAll()
      if (opts.data || process.env.MM_KEEP_TEMP === '1') return
      await wait(2000) // processes must exit before their folders can go
      const root = path.resolve(tmpdir(), 'mm-h1').toLowerCase() + path.sep
      for (const dir of [data, reg]) {
        if (path.resolve(dir).toLowerCase().startsWith(root)) {
          try { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }) } catch { /* best effort; weekly prune catches leftovers */ }
        }
      }
    }
  }
  launch()
  await waitFor(() => window(), 90000, 'the first editor window')
  return fam
}

/** First-run wizard ("Finish later"), the name screen, and the "open as me" tile, in the given window. Returns the click log. */
export const SETUP_JS = `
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
  if (inp && !inp.value) { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(inp, NAME); inp.dispatchEvent(new Event('input', { bubbles: true })); await wait(300); }
  const bs = [...dlg.querySelectorAll('button')].filter((b) => !b.disabled);
  const pick = bs.find((b) => /^(Continue|Finish|Done|Start|Get started)/i.test(b.textContent.trim())) ?? bs.find((b) => /^(Next|Skip|No protection|Close|OK)/i.test(b.textContent.trim()));
  if (!pick) break;
  log.push(pick.textContent.trim()); pick.click(); await wait(700);
}
return { left: !!document.querySelector('.modal, [role="dialog"]'), log };`
export const setupBody = (name) => `const NAME = ${JSON.stringify(name)};\n${SETUP_JS}`
