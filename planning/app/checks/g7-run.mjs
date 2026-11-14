// check: oneoff owner=g7-run retire-after=never
// G7: several Browser windows. Run: node planning/app/checks/g7-run.mjs  (after npm run build)
//  1 two extra windows   2 move a tab main -> window 2 -> back (id + history kept)   3 tear-out by (synthetic) drag, drop on another strip
//  4 open link in new window / move tab to new window (F3 menu actions)   5 merge all   6 window cap message
//  7 clean quit with 2 extra windows, restart restores them (tabs, positions)   8 Browser lock closes all windows, unlock brings them back
import { spawn, spawnSync } from 'node:child_process'
import { createServer } from 'node:http'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const results = []
const rec = (name, pass, detail) => { results.push({ name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(detail).slice(0, 900)}`) }
const PORT = 9371
const HTTP = 9391
const page = (t, extra = '') => `<!doctype html><title>${t}</title><body style="font:20px sans-serif;background:#223"><h1 style="color:#fff">${t}</h1>${extra}</body>`
const server = createServer((req, res) => {
  const u = req.url ?? '/'
  res.setHeader('content-type', 'text/html')
  if (u.startsWith('/link')) res.end(page('Link page', '<p><a id="l" href="/b" style="color:#9cf">go to B</a></p>'))
  else res.end(page(`Page ${u.slice(1, 8) || 'home'}`))
})
await new Promise((r) => server.listen(HTTP, '127.0.0.1', r))
const url = (p) => `http://127.0.0.1:${HTTP}/${p}`

async function targets() {
  return (await (await fetch(`http://127.0.0.1:${PORT}/json`, { signal: AbortSignal.timeout(3000) })).json()).filter((t) => t.type === 'page' && t.url.startsWith('file:') && !t.url.includes('#text-worker'))
}
const isExtra = (t) => /[?&]bw=1/.test(t.url)
const isEditor = (t) => !/[?&]view=/.test(t.url) && !/picker/i.test(t.title)
async function on(t, body, ms = 20000, shotTo = null) {
  const ws = new WebSocket(t.webSocketDebuggerUrl)
  let id = 0
  const pending = new Map()
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) pending.get(m.id)(m) }
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error('DevTools connection failed')) })
  const send = (method, params = {}) => new Promise((resolve) => { const i = ++id; pending.set(i, resolve); ws.send(JSON.stringify({ id: i, method, params })) })
  try {
    return await Promise.race([
      (async () => {
        let value
        if (body) {
          const r = await send('Runtime.evaluate', { expression: `(async () => {\n${body}\n})()`, awaitPromise: true, returnByValue: true })
          if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description ?? r.result.exceptionDetails.text)
          value = r.result?.result?.value
        }
        if (shotTo) {
          mkdirSync(path.dirname(shotTo), { recursive: true })
          await send('Page.enable')
          await send('Emulation.setFocusEmulationEnabled', { enabled: true })
          if (process.env.MM_TEST_WINDOW_MODE === 'foreground') await send('Page.bringToFront')
          await wait(500)
          const s = await send('Page.captureScreenshot', { format: 'png', fromSurface: true })
          writeFileSync(shotTo, Buffer.from(s.result.data, 'base64'))
        }
        return value
      })(),
      new Promise((_, j) => setTimeout(() => j(new Error('DevTools call timed out')), ms))
    ])
  } finally { ws.close() }
}
const editor = async () => (await targets()).find(isEditor)
const extras = async () => (await targets()).filter(isExtra)
const doIn = async (t, action, payload = {}) => on(t, `return await window.api.browser.do(${JSON.stringify(action)}, ${JSON.stringify(payload)})`)
const stateOf = async (t) => on(t, `const s = await window.api.browser.get(); return { win: s.state.windowId, windows: s.state.windows, active: s.state.active, tabs: s.state.tabs.map((x) => ({ id: x.id, url: x.url, title: x.title, back: x.canBack })) }`)
const shot = (name) => path.join(shotsDir, `g7-${name}.png`)
async function waitExtras(n, ms = 8000) {
  const end = Date.now() + ms
  while (Date.now() < end) { if ((await extras()).length === n) return true; await wait(300) }
  return false
}
async function showBrowser(ed) {
  await on(ed, `const b = [...document.querySelectorAll('button')].find((x) => (x.title || '').startsWith('Browse the web') || x.textContent.trim() === 'Browser'); b?.click(); await new Promise((r) => setTimeout(r, 1200)); return !!b`)
}
const bySt = async (t) => (await stateOf(t))
// Closes only the test instance (the one with our DevTools port), never other Electron programs.
const stop = async () => {
  try {
    const v = await (await fetch(`http://127.0.0.1:${PORT}/json/version`, { signal: AbortSignal.timeout(2000) })).json()
    const ws = new WebSocket(v.webSocketDebuggerUrl)
    await new Promise((r) => { ws.onopen = r; ws.onerror = r })
    ws.send(JSON.stringify({ id: 1, method: 'Browser.close' }))
    await wait(2500)
  } catch { /* already gone */ }
}

let app
try {
  app = await startFresh({ port: PORT })
  rec('fresh instance', true, app.setupLog)
  let ed = await editor()
  await showBrowser(ed)
  // Main window: three tabs on the local server.
  for (const p of ['a', 'b', 'c']) await doIn(ed, 'open', { text: url(p) })
  await wait(2500)
  let main = await bySt(ed)
  const tabB = main.tabs.find((t) => t.url.endsWith('/b'))
  rec('main window has tabs a, b, c', !!tabB && main.tabs.length >= 3, main.tabs.map((t) => t.url))
  // Give tab B a history entry so moving can be shown to keep it.
  await doIn(ed, 'go', { id: tabB.id, text: url('b2') })
  await wait(1500)

  // 1 ---- two extra windows
  const r1 = await doIn(ed, 'newWindow', { text: url('w2') })
  const r2 = await doIn(ed, 'newWindow', { text: url('w3') })
  const two = await waitExtras(2)
  rec('1: two extra Browser windows open', r1.ok && r2.ok && two, { r1, r2, extras: (await extras()).length })
  await wait(2000)
  let ex = await extras()
  const s2 = await bySt(ex[0]); const s3 = await bySt(ex[1])
  rec('1: each window has its own tabs and the window list', s2.tabs.length === 1 && s3.tabs.length === 1 && main.windows.length >= 1 && s2.windows.length === 3, { w2: s2.tabs.map((t) => t.url), w3: s3.tabs.map((t) => t.url), list: s2.windows.map((w) => w.label) })
  await on(ed, null, 5000, shot('1-main'))
  await on(ex[0], null, 5000, shot('1-window2'))
  await on(ex[1], null, 5000, shot('1-window3'))

  // 2 ---- move main -> window 2 -> back
  const w2id = s2.win
  const mv = await doIn(ed, 'moveTab', { id: tabB.id, to: w2id })
  await wait(1200)
  const afterMove = await bySt(ex[0]); const mainAfter = await bySt(ed)
  const moved = afterMove.tabs.find((t) => t.id === tabB.id)
  rec('2: tab B moved to window 2, same id, history kept (can go back)', mv.ok && !!moved && moved.back && !mainAfter.tabs.some((t) => t.id === tabB.id), { mv, moved, mainTabs: mainAfter.tabs.length })
  await on(ex[0], null, 5000, shot('2-moved'))
  const back = await doIn(ed, 'moveTab', { id: tabB.id, to: 'here' })
  await wait(1200)
  const mainBack = await bySt(ed)
  const exAfter = await extras()
  const s2b = exAfter.length ? await bySt(exAfter.find((t) => t.id === ex[0].id) ?? exAfter[0]) : null
  rec('2: moved back to the main window; window 2 keeps its own first tab', back.ok && mainBack.tabs.some((t) => t.id === tabB.id && t.back) && s2b && s2b.tabs.length === 1, { back, main: mainBack.tabs.length, w2: s2b?.tabs.length })

  // 3 ---- tear out by a synthetic drag (dragend with no drop target), drop on another strip
  const tabC = mainBack.tabs.find((t) => t.url.endsWith('/c'))
  const tear = await on(ed, `
const tabs = [...document.querySelectorAll('.browser-tab')];
const el = tabs[${mainBack.tabs.findIndex((t) => t.id === tabC.id)}];
const dt = new DataTransfer();
el.dispatchEvent(new DragEvent('dragstart', { bubbles: true, cancelable: true, dataTransfer: dt }));
el.dispatchEvent(new DragEvent('dragend', { bubbles: true, cancelable: true, dataTransfer: dt, screenX: 420, screenY: 260 }));
await new Promise((r) => setTimeout(r, 1500));
return { types: [...dt.types] }`)
  const nowExtras = await extras()
  rec('3: dragging a tab out of the strip tears it into a new window', nowExtras.length === 3 && !(await bySt(ed)).tabs.some((t) => t.id === tabC.id), { extras: nowExtras.length, tear })
  // drop on another window's strip: take tab C (alone in its window) onto window 2
  const holder = (await Promise.all(nowExtras.map(async (t) => ({ t, s: await bySt(t) })))).find((x) => x.s.tabs.some((y) => y.id === tabC.id))
  const target = (await Promise.all(nowExtras.map(async (t) => ({ t, s: await bySt(t) })))).find((x) => x.s.win === w2id)
  const dropped = await on(target.t, `
const strip = document.querySelector('.browser-tabs');
const dt = new DataTransfer(); dt.setData('application/x-mm-browser-tab', ${JSON.stringify(String(tabC.id))});
strip.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: dt }));
strip.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt }));
await new Promise((r) => setTimeout(r, 1500));
return 1`)
  const afterDrop = await bySt(target.t)
  const left = await extras()
  rec('3: dropping a tab on another window’s strip merges it; the emptied window closes', afterDrop.tabs.some((t) => t.id === tabC.id) && left.length === 2, { w2tabs: afterDrop.tabs.length, extras: left.length, holder: holder?.s.win, dropped })
  await on(target.t, null, 5000, shot('3-merged'))

  // 4 ---- F3 menu actions: open link in new window, move this tab to new window
  const linkTab = await doIn(ed, 'open', { text: url('link') })
  await wait(1500)
  const lt = (await bySt(ed)).tabs.find((t) => t.url.includes('/link'))
  const ol = await doIn(ed, 'testMenu', { tabId: lt.id, id: 'link:newwindow', linkUrl: url('b') })
  const three = await waitExtras(3)
  rec('4: "Open link in new window"', linkTab.ok && ol.ok && three, { linkTab, ol, extras: (await extras()).length })
  const tw = await doIn(ed, 'testMenu', { tabId: lt.id, id: 'page:tabwindow' })
  const four = await waitExtras(4)
  rec('4: "Move this tab to new window"', tw.ok && four && !(await bySt(ed)).tabs.some((t) => t.id === lt.id), { tw, extras: (await extras()).length })

  // 6 ---- window cap (main + 7 extras = 8)
  let cap = null
  for (let i = 0; i < 6; i++) { const r = await doIn(ed, 'newWindow', { text: url(`cap${i}`) }); if (!r.ok) { cap = r; break } await wait(300) }
  rec('6: window cap with a clear message', !!cap && /Up to 8 Browser windows/.test(cap.error ?? ''), { cap, extras: (await extras()).length })
  await on(ed, null, 5000, shot('6-cap'))

  // 5 ---- merge all into the main window
  const mg = await doIn(ed, 'mergeAll', {})
  const gone = await waitExtras(0, 10000)
  const mm = await bySt(ed)
  rec('5: merge all windows into this one', gone && mm.windows.length === 1, { mg, tabs: mm.tabs.length, windows: mm.windows.length })
  await on(ed, null, 5000, shot('5-merged'))

  // 7 ---- restore after a clean quit: two extra windows with a tab each, then close the editor
  await doIn(ed, 'newWindow', { text: url('r1') })
  await doIn(ed, 'newWindow', { text: url('r2') })
  await waitExtras(2)
  await wait(2500)
  const placed = await Promise.all((await extras()).map(async (t) => (await stateOf(t)).tabs.map((x) => x.url)))
  await on(ed, `setTimeout(() => window.close(), 100); return 1`)
  let exited = false
  for (let i = 0; i < 40 && !exited; i++) { await wait(500); exited = await fetch(`http://127.0.0.1:${PORT}/json`, { signal: AbortSignal.timeout(1000) }).then(() => false).catch(() => true) }
  const fileAfter = JSON.parse(readFileSync(path.join(app.data, 'browser.json'), 'utf8'))
  rec('7: the app quit cleanly and wrote the windows (addresses and places only)', exited && fileAfter.windows.length === 2, { placed, windows: fileAfter.windows, session: fileAfter.session })
  if (!exited) await stop()
  await wait(2000)
  // relaunch on the same data, with the lock enabled for the lock check that follows
  const env = { ...process.env, MONTAGE_USER_DATA: app.data, MM_TEST_HOOKS: '1', MM_ENABLE_LOCK: '1' }
  const exe = path.join(process.cwd(), 'node_modules', 'electron', 'dist', 'electron.exe')
  spawn(exe, ['.', `--remote-debugging-port=${PORT}`, '--remote-debugging-address=127.0.0.1'], { cwd: process.cwd(), env, stdio: 'ignore' })
  let up = false
  for (let i = 0; i < 60 && !up; i++) { await wait(1000); up = await editor().then((e) => !!e).catch(() => false) }
  await wait(4000)
  ed = await editor()
  // the first-run state is done; if a profile tile or dialog is up, click through
  await on(ed, `const t = document.querySelector('[data-tile="me"]'); if (t) { t.click(); await new Promise((r) => setTimeout(r, 900)) } return 1`).catch(() => 0)
  await wait(3000)
  const restored = await extras()
  const urls = await Promise.all(restored.map(async (t) => (await stateOf(t)).tabs.map((x) => x.url)))
  rec('7: restart restores the two extra windows with their tabs', restored.length === 2 && JSON.stringify(urls.flat().sort()) === JSON.stringify(placed.flat().sort()), { restored: restored.length, urls, placed })
  for (const [i, t] of restored.entries()) await on(t, null, 5000, shot(`7-restored${i + 1}`))

  // 8 ---- Browser lock closes every window; unlock brings them back
  await on(ed, `return await window.api.security.setPrimary('', 'pin', '7391')`).then((r) => rec('8: PIN set for the lock check', !!r?.ok, r)).catch((e) => rec('8: PIN set for the lock check', false, String(e)))
  await showBrowser(ed)
  const lk = await doIn(ed, 'lock', {}).catch((e) => String(e))
  await wait(2000)
  const afterLock = await extras()
  const ls = await on(ed, `const s = await window.api.browser.get(); return { locked: s.state.locked, tabs: s.state.tabs.length }`)
  rec('8: Browser lock closes every extra window and locks the main one', afterLock.length === 0 && ls.locked && ls.tabs === 0, { lk, extras: afterLock.length, ls })
  await on(ed, null, 5000, shot('8-locked'))
  const un = await on(ed, `return await window.api.browser.do('unlock', { auth: '7391' })`)
  await wait(3500)
  const back2 = await extras()
  rec('8: unlocking brings the windows back', un.ok && back2.length === 2, { un, extras: back2.length })
  await on(ed, null, 5000, shot('8-unlocked'))
} catch (e) {
  rec('script error', false, String(e?.stack ?? e))
} finally {
  await stop()
  server.close()
  const out = path.join(process.cwd(), 'planning', 'app', 'shots', 'g7-results.json')
  mkdirSync(path.dirname(out), { recursive: true })
  writeFileSync(out, JSON.stringify(results, null, 1))
  console.log(`\n${results.filter((r) => r.pass).length}/${results.length} passed`)
  process.exit(0)
}
