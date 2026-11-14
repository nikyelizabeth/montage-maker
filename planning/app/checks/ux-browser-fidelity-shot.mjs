// check: oneoff owner=ux-browser-fidelity-shot retire-after=never
// UX-browser-fidelity: Browser page at 1440x900 for the BrowserV3 side-by-side.
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-browser-fidelity-shot.mjs
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { startFresh, wait } from './lib/fresh.mjs'

const out = { shots: [] }
// PNG of one page target (DevTools Page.captureScreenshot on that target's own webContents).
async function capturePageTarget(t) {
  const ws = new WebSocket(t.webSocketDebuggerUrl)
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error('DevTools connection failed')) })
  const res = await new Promise((resolve, reject) => {
    const to = setTimeout(() => reject(new Error('page capture timed out')), 15000)
    ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id === 1) { clearTimeout(to); resolve(m) } }
    ws.send(JSON.stringify({ id: 1, method: 'Page.captureScreenshot', params: { format: 'png', fromSurface: true } }))
  })
  ws.close()
  return Buffer.from(res.result.data, 'base64')
}
const app = await startFresh({ port: 9379, env: { MM_TEST_WINDOW_SIZE: '1440x900' } })
try {
  await wait(1500)
  const f = await app.makeProject({ name: 'browser-fid', panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }], sceneLength: 4 })
  await app.open(f)
  await wait(1500)
  out.nav = await app.ev(`
    document.querySelector('.studio-bar-title')?.click()
    await new Promise((r) => setTimeout(r, 400))
    const it = [...document.querySelectorAll('[role="menuitemradio"]')].find((e) => e.textContent.trim().startsWith('Browser'))
    it?.click()
    await new Promise((r) => setTimeout(r, 1500))
    return { found: !!it, lock: !!document.querySelector('.browser-address-lock'), tabs: document.querySelectorAll('.browser-tab').length }`)
  const html = fs.readFileSync(path.resolve('planning/app/checks/assets/browser-fid-page.html'))
  // Images the page embeds: small inline SVGs served from /media/ so "Media on this page" has real items to list.
  const svg = (c) => `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="${c}"/></svg>`
  const pics = { '/media/waves.svg': svg('#7fb3c8'), '/media/gulls.svg': svg('#a9c4d6'), '/media/dunes.svg': svg('#d8c39a') }
  const srv = http.createServer((q, r) => {
    if (pics[q.url]) { r.setHeader('content-type', 'image/svg+xml'); return r.end(pics[q.url]) }
    r.setHeader('content-type', 'text/html'); r.end(html)
  })
  await new Promise((r) => srv.listen(0, '127.0.0.1', r))
  const url = `http://127.0.0.1:${srv.address().port}/packs/coastal-ambience`
  out.load = await app.ev(`
    const inp = document.querySelector('.browser-address input')
    inp.focus()
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
    set.call(inp, ${JSON.stringify(url)})
    inp.dispatchEvent(new Event('input', { bubbles: true }))
    await new Promise((r) => setTimeout(r, 200))
    inp.form.requestSubmit()
    await new Promise((r) => setTimeout(r, 300))
    return { value: inp.value }`)
  // The test page's images show in the Media side panel once the page has loaded and been scanned.
  await wait(3000)
  out.load.media = await app.ev(`
    const t = [...document.querySelectorAll('[role="tab"]')].find((b) => /^Media/.test(b.textContent.trim()) && !b.disabled)
    if (t && t.getAttribute('aria-selected') !== 'true') t.click()
    await new Promise((r) => setTimeout(r, 600))
    ;[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Save to Library')?.click()
    await new Promise((r) => setTimeout(r, 800))
    const sw = document.querySelector('.browser-sidewrap')
    return { items: document.querySelectorAll('.media-list .media-item').length, sideText: sw?.innerText.slice(0, 300), tabs: document.querySelectorAll('.browser-tab').length, tabH: document.querySelector('.browser-tab')?.getBoundingClientRect().height }`)
  const p = path.resolve('planning/app/shots/browser-fidelity.png')
  await app.shot(p)
  out.shots.push(p)
  // The page is a native view placed over the renderer's .browser-page box, so the editor capture leaves it blank.
  // Capture the page's own DevTools target and paste it into that box (harness-only; no main-process change).
  const rect = await app.ev(`const r = document.querySelector('.browser-page')?.getBoundingClientRect(); return r ? { x: r.left, y: r.top, w: r.width, h: r.height, dpr: window.devicePixelRatio } : null`)
  const targets = await (await fetch(`http://127.0.0.1:${app.port}/json`, { signal: AbortSignal.timeout(2000) })).json()
  const pageT = targets.find((t) => t.type === 'page' && t.url.startsWith(`http://127.0.0.1:${srv.address().port}/`))
  out.pageTarget = { found: !!pageT, rect }
  if (pageT && rect) {
    const pageBuf = await capturePageTarget(pageT)
    const pagePath = path.resolve('planning/app/shots/browser-fidelity-page.png')
    fs.writeFileSync(pagePath, pageBuf)
    out.shots.push(pagePath)
    const sharp = (await import('sharp')).default
    const dpr = rect.dpr || 1
    const fitted = await sharp(pageBuf).resize(Math.round(rect.w * dpr), Math.round(rect.h * dpr), { fit: 'fill' }).png().toBuffer()
    const base = fs.readFileSync(p)
    await sharp(base).composite([{ input: fitted, left: Math.round(rect.x * dpr), top: Math.round(rect.y * dpr) }]).png().toFile(p)
  }
  srv.close()
} catch (e) { out.error = String(e?.stack ?? e) }
await app.stop()
console.log(JSON.stringify(out, null, 1))
process.exit(0)
