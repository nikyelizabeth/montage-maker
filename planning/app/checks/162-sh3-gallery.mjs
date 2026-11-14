// check: oneoff owner=162-sh3-gallery retire-after=1.6.2
// SH3 gallery screenshots + keyboard check. Run after `npm run build`: node planning/app/checks/162-sh3-gallery.mjs
import { spawn, spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

const repo = process.cwd()
const port = 9377
const data = path.join(tmpdir(), 'mm-h1', `sh3-${Date.now()}`)
mkdirSync(data, { recursive: true })
const shots = path.join(repo, 'planning', 'app', 'shots')
mkdirSync(shots, { recursive: true })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const env = { ...process.env, MONTAGE_USER_DATA: data, MM_TEST_HOOKS: '1', MM_TEST_GALLERY: 'music' }
const child = spawn(path.join(repo, 'node_modules', 'electron', 'dist', 'electron.exe'), ['.', `--remote-debugging-port=${port}`, '--remote-debugging-address=127.0.0.1'], { cwd: repo, env, stdio: 'ignore' })

async function target() {
  for (let i = 0; i < 60; i++) {
    try {
      const t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((x) => x.type === 'page' && x.url.includes('view=music-gallery'))
      if (t) return t
    } catch { /* not up */ }
    await wait(1000)
  }
  throw new Error('gallery window not found')
}

const results = {}
try {
  const t = await target()
  const ws = new WebSocket(t.webSocketDebuggerUrl)
  await new Promise((r) => (ws.onopen = r))
  let id = 0
  const pending = new Map()
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) pending.get(m.id)(m) }
  const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })) })
  const ev = async (expr) => (await send('Runtime.evaluate', { expression: `(async()=>{${expr}})()`, awaitPromise: true, returnByValue: true })).result?.result?.value
  const shot = async (name) => {
    await wait(600)
    const s = await send('Page.captureScreenshot', { format: 'png', fromSurface: true })
    const f = path.join(shots, `162-sh3-${name}.png`)
    writeFileSync(f, Buffer.from(s.result.data, 'base64'))
    return f
  }
  const set = (sel, v) => ev(`const s=document.querySelector(${JSON.stringify(sel)}); const d=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value'); d.set.call(s, ${JSON.stringify(v)}); s.dispatchEvent(new Event('change',{bubbles:true}));`)
  await send('Page.enable')
  await send('Emulation.setFocusEmulationEnabled', { enabled: true })
  const view = async (w, h, dpr) => send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr, mobile: false })

  results.gallery = await ev(`return document.querySelectorAll('.mu-gallery').length`)
  await view(1280, 720, 1)
  results.dark720 = await shot('dark-1280x720')
  await set('.mu-gallery-head label:nth-of-type(1) select', 'light')
  await view(1920, 1080, 1)
  results.light1080 = await shot('light-1920x1080')
  await set('.mu-gallery-head label:nth-of-type(2) select', 'teal')
  await set('.mu-gallery-head label:nth-of-type(1) select', 'dark')
  await set('.mu-gallery-head label:nth-of-type(3) select', '1.25')
  await view(1280, 720, 1.5)
  results.dpr15 = await shot('dark-teal-125-dpr1.5')

  // Keyboard: focus the first fader, press ArrowUp / Shift+ArrowUp / Home; toggle Mute by Space; canvas backing size follows DPR.
  const key = async (k, shift = false) => {
    const mod = shift ? 8 : 0
    await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: k, code: k, modifiers: mod, windowsVirtualKeyCode: { ArrowUp: 38, Home: 36, ' ': 32 }[k] ?? 0 })
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code: k, modifiers: mod })
  }
  await ev(`document.querySelector('.mu-strip [role=slider][aria-orientation=vertical]').focus()`)
  const val = () => ev(`return document.activeElement.getAttribute('aria-valuetext')`)
  results.faderStart = await val()
  await key('ArrowUp'); results.faderUp = await val()
  await key('ArrowUp', true); results.faderShiftUp = await val()
  await key('Home'); results.faderHome = await val()
  await ev(`document.querySelector('.mu-strip .mu-toggle').focus()`)
  const pressed = () => ev(`return document.activeElement.getAttribute('aria-pressed')`)
  results.muteBefore = await pressed()
  await ev(`document.activeElement.click()`)
  results.muteAfter = await pressed()
  results.canvas = await ev(`const c=document.querySelector('canvas.mu-ruler'); return {css:[c.clientWidth,c.clientHeight], px:[c.width,c.height], dpr:devicePixelRatio}`)
  await view(1280, 720, 1.5)
  results.focusShot = await shot('focus-fader')
  ws.close()
} catch (e) {
  results.error = String(e)
} finally {
  spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
}
console.log(JSON.stringify(results, null, 1))
