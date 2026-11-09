// FIX-browser-bar-panels-lock-previews CP4: Browser at 1440x900 in mirage/light/hc with the bookmarks bar,
// the Media box with previews, the Bookmarks / History / Browser settings boxes, and the locked Browser (unlock card).
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/fix-browser-boxes-shot.mjs
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { startFresh, wait } from './lib/fresh.mjs'

const out = { steps: {}, shots: [] }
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
const THEMES = [['dark', '', 'mirage'], ['light', '', 'light'], ['dark', 'high', 'hc']]
const app = await startFresh({ port: 9381, env: { MM_TEST_WINDOW_SIZE: '1440x900' } })
let srv
try {
  await wait(1500)
  const f = await app.makeProject({ name: 'browser-boxes', panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }], sceneLength: 4 })
  await app.open(f)
  await wait(1500)
  // A PIN profile so the Browser can be locked (the Browser lock reuses the app lock).
  out.steps.pin = await app.ev(`return await window.api.security.setPrimary('', 'pin', '7391')`)
  out.steps.nav = await app.ev(`
    document.querySelector('.studio-bar-title')?.click()
    await new Promise((r) => setTimeout(r, 400))
    const it = [...document.querySelectorAll('[role="menuitemradio"]')].find((e) => e.textContent.trim().startsWith('Browser'))
    it?.click()
    await new Promise((r) => setTimeout(r, 1500))
    return { found: !!it, tabs: document.querySelectorAll('.browser-tab').length }`)
  const html = fs.readFileSync(path.resolve('planning/app/checks/assets/browser-fid-page.html'))
  const svg = (c) => `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="${c}"/><circle cx="200" cy="150" r="90" fill="#ffffff" opacity="0.5"/></svg>`
  const pics = { '/media/waves.svg': svg('#7fb3c8'), '/media/gulls.svg': svg('#a9c4d6'), '/media/dunes.svg': svg('#d8c39a') }
  srv = http.createServer((q, r) => {
    if (pics[q.url]) { r.setHeader('content-type', 'image/svg+xml'); return r.end(pics[q.url]) }
    r.setHeader('content-type', 'text/html'); r.end(html)
  })
  await new Promise((r) => srv.listen(0, '127.0.0.1', r))
  const port = srv.address().port
  const url = `http://127.0.0.1:${port}/packs/coastal-ambience`
  out.steps.load = await app.ev(`
    const inp = document.querySelector('.browser-address input')
    inp.focus()
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
    set.call(inp, ${JSON.stringify(url)})
    inp.dispatchEvent(new Event('input', { bubbles: true }))
    await new Promise((r) => setTimeout(r, 200))
    inp.form.requestSubmit()
    await new Promise((r) => setTimeout(r, 3000))
    // Bookmark the page so the bookmarks bar shows.
    const star = document.querySelector('.browser-address-star')
    if (star && star.getAttribute('aria-pressed') !== 'true') star.click()
    await new Promise((r) => setTimeout(r, 800))
    return { value: inp.value, bar: document.querySelectorAll('.bm-chip').length }`)

  async function shoot(name, withPage = true) {
    const p = path.resolve(`planning/app/shots/${name}.png`)
    await app.shot(p)
    if (withPage) {
      const rect = await app.ev(`const r = document.querySelector('.browser-page')?.getBoundingClientRect(); return r && r.width > 0 ? { x: r.left, y: r.top, w: r.width, h: r.height, dpr: window.devicePixelRatio } : null`)
      const targets = await (await fetch(`http://127.0.0.1:${app.port}/json`, { signal: AbortSignal.timeout(2000) })).json()
      const pageT = targets.find((t) => t.type === 'page' && t.url.startsWith(`http://127.0.0.1:${port}/`))
      if (pageT && rect) {
        const sharp = (await import('sharp')).default
        const dpr = rect.dpr || 1
        const fitted = await sharp(await capturePageTarget(pageT)).resize(Math.round(rect.w * dpr), Math.round(rect.h * dpr), { fit: 'fill' }).png().toBuffer()
        const base = fs.readFileSync(p)
        await sharp(base).composite([{ input: fitted, left: Math.round(rect.x * dpr), top: Math.round(rect.y * dpr) }]).png().toFile(p + '.tmp.png')
        fs.renameSync(p + '.tmp.png', p)
      }
    }
    out.shots.push(p)
  }
  const setTheme = (t, c) => app.ev(`document.documentElement.dataset.theme = '${t}'; document.documentElement.dataset.contrast = '${c}'; await new Promise((r) => setTimeout(r, 300)); return 1`)
  const openBox = (js) => app.ev(`${js}; await new Promise((r) => setTimeout(r, 700)); const s = document.querySelector('.browser-side'); return { box: s?.getAttribute('aria-label') ?? null, text: s?.innerText.slice(0, 200) ?? null }`)

  // Media box (previews) in every theme.
  out.steps.media = await openBox(`document.querySelector('[data-testid="browser-media"]')?.click()`)
  out.steps.mediaItems = await app.ev(`return { items: document.querySelectorAll('.media-list .media-item').length, imgs: [...document.querySelectorAll('.media-list .media-item img')].filter((i) => i.complete && i.naturalWidth > 0).length, placeholders: document.querySelectorAll('[data-testid="media-placeholder"]').length, blank: [...document.querySelectorAll('.media-list .media-item')].filter((m) => !m.querySelector('img.media-thumb, [data-testid="media-placeholder"]')).length }`)
  for (const [t, c, n] of THEMES) { await setTheme(t, c); await shoot(`fix-browser-media-${n}`) }
  await setTheme('dark', '')
  // Bookmarks, History, Browser settings boxes (mirage).
  out.steps.bookmarks = await openBox(`document.querySelector('[data-testid="browser-bookmarks"]')?.click()`)
  await shoot('fix-browser-bookmarks-mirage')
  out.steps.history = await openBox(`document.querySelector('[data-testid="browser-history-btn"]')?.click()`)
  await shoot('fix-browser-history-mirage')
  out.steps.settings = await openBox(`
    document.querySelector('[aria-label="More Browser actions"]')?.click()
    await new Promise((r) => setTimeout(r, 300))
    ;[...document.querySelectorAll('[role="menuitem"]')].find((e) => e.textContent.trim().startsWith('Browser settings'))?.click()`)
  await shoot('fix-browser-settings-mirage')
  // Locked Browser: the unlock card and nothing else.
  out.steps.lock = await app.ev(`
    const b = document.querySelector('[data-testid="browser-lock"]')
    const disabled = b?.disabled
    b?.click()
    for (let i = 0; i < 40 && !document.querySelector('[data-testid="browser-locked"]'); i++) await new Promise((r) => setTimeout(r, 100))
    return { disabled, locked: !!document.querySelector('[data-testid="browser-locked"]'), tabs: document.querySelectorAll('.browser-tab').length, side: !!document.querySelector('.browser-side'), page: !!document.querySelector('.browser-page'), keypad: !!document.querySelector('.keypad') }`)
  for (const [t, c, n] of THEMES) { await setTheme(t, c); await shoot(`fix-browser-locked-${n}`, false) }
  await setTheme('dark', '')
  // Unlock again through the card's keypad (one try).
  out.steps.unlock = await app.ev(`
    for (const k of ['7','3','9','1']) { document.querySelector('.keypad [data-key="' + k + '"]')?.click(); await new Promise((r) => setTimeout(r, 60)) }
    document.querySelector('.keypad [data-key="enter"]')?.click()
    for (let i = 0; i < 50 && document.querySelector('[data-testid="browser-locked"]'); i++) await new Promise((r) => setTimeout(r, 100))
    await new Promise((r) => setTimeout(r, 1500))
    return { locked: !!document.querySelector('[data-testid="browser-locked"]'), tabs: document.querySelectorAll('.browser-tab').length }`)
  await shoot('fix-browser-unlocked-mirage')
} catch (e) { out.error = String(e?.stack ?? e) }
srv?.close()
await app.stop()
console.log(JSON.stringify(out, null, 1))
process.exit(0)
