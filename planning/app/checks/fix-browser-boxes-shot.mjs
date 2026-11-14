// check: oneoff owner=fix-browser-boxes-shot retire-after=never
// FIX-browser-bar-panels-lock-previews CP4 + 3451yi1a CP9: Browser in mirage/light/hc with the bookmarks bar, the Media
// box with previews, the Bookmarks / History / Browser settings boxes, and the locked Browser (unlock card).
// Size: first argument or MM_SHOT_SIZE (default 1440x900). 1440 shots keep their old names; other sizes get a -<w> suffix.
// It also measures the side-box layout: content inset from the panel edge, rows clear of the scrollbar, one-line
// media titles, untruncated Settings values.
// Run: node planning/app/checks/fix-browser-boxes-shot.mjs [1366x768]   (after npm run build)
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
const SIZE = process.argv.slice(2).find((a) => /^\d+x\d+$/.test(a)) ?? process.env.MM_SHOT_SIZE ?? '1440x900'
const SUF = SIZE === '1440x900' ? '' : `-${SIZE.split('x')[0]}`
out.size = SIZE
// Layout facts of the open side box (CP1, CP2, CP4 "done when").
const MEASURE = `
  const wrap = document.querySelector('.browser-sidewrap'), side = document.querySelector('.browser-side')
  if (!wrap || !side) return null
  const w = wrap.getBoundingClientRect(), sb = side.offsetWidth - side.clientWidth
  const inner = side.getBoundingClientRect().right - sb
  let minInset = 1e9, minRight = 1e9, worst = '', worstRight = ''
  for (const el of side.querySelectorAll('h3, h4, input, select, button, .media-item, .browser-bm, .browser-card, label')) {
    const r = el.getBoundingClientRect()
    if (!r.width || el.closest('.info-pop') || el.closest('details:not([open])')) continue
    if (r.left - w.left < minInset) { minInset = r.left - w.left; worst = el.className || el.tagName }
    if (inner - r.right < minRight) { minRight = inner - r.right; worstRight = (el.className || el.tagName) + ':' + (el.textContent || '').trim().slice(0, 30) }
  }
  const titles = [...side.querySelectorAll('.media-title')].map((t) => ({ text: t.textContent, lines: Math.round(t.getBoundingClientRect().height / parseFloat(getComputedStyle(t).lineHeight || '16')), cut: t.scrollWidth > t.clientWidth }))
  // rows of the filter + Scan again controls (centres within 8 px count as one row)
  const mids = [...side.querySelectorAll('.browser-media-tools [role="tab"], .browser-media-tools > button')].map((b) => { const r = b.getBoundingClientRect(); return r.top + r.height / 2 }).sort((a, b) => a - b)
  const filterRows = mids.reduce((n, m, i) => n + (i === 0 || m - mids[i - 1] > 8 ? 1 : 0), 0)
  const fields = [...side.querySelectorAll('.field input, .field select')].map((f) => ({ label: f.closest('.field')?.querySelector('span')?.textContent?.trim(), value: f.tagName === 'SELECT' ? f.selectedOptions[0]?.textContent : f.value, fits: f.tagName === 'SELECT' ? f.scrollWidth <= f.clientWidth + 1 : f.scrollWidth <= f.clientWidth + 1 }))
  const paragraphs = [...side.querySelectorAll(':scope > p, .browser-card > p')].map((p) => p.textContent.trim()).filter((t) => t.length > 80)
  return { box: side.getAttribute('aria-label'), minInsetPx: Math.round(minInset), worst, minGapToScrollbarPx: Math.round(minRight), worstRight, scrollbarPx: sb, titles, filterRows, fields, longParagraphs: paragraphs.length }`
const app = await startFresh({ port: 9381, env: { MM_TEST_WINDOW_SIZE: SIZE } })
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
    const focusAfterLoad = document.activeElement === inp
    const selAfterLoad = inp.selectionEnd - inp.selectionStart
    // Bookmark the page so the bookmarks bar shows.
    const star = document.querySelector('.browser-address-star')
    if (star && star.getAttribute('aria-pressed') !== 'true') star.click()
    await new Promise((r) => setTimeout(r, 800))
    // A second, list-only bookmark: the bar then shows its "All bookmarks" menu (review #8).
    set.call(inp, ${JSON.stringify(url.replace('coastal-ambience', 'harbour-sounds'))})
    inp.dispatchEvent(new Event('input', { bubbles: true }))
    inp.form.requestSubmit()
    await new Promise((r) => setTimeout(r, 2500))
    document.querySelector('.browser-address-star')?.click()
    await new Promise((r) => setTimeout(r, 800))
    const snap = await window.api.browser.get()
    const second = snap.data.bookmarks.find((b) => b.url.includes('harbour-sounds'))
    if (second) await window.api.browser.do('bookmarkEdit', { id: second.id, patch: { showOnBar: false, title: 'Harbour sounds' } })
    set.call(inp, ${JSON.stringify(url)})
    inp.dispatchEvent(new Event('input', { bubbles: true }))
    inp.form.requestSubmit()
    await new Promise((r) => setTimeout(r, 3000))
    return { value: inp.value, focusAfterLoad, selAfterLoad, focusNow: document.activeElement === inp, bar: document.querySelectorAll('.browser-bookmarks .bm-row .bm-chip').length, allBookmarks: !!document.querySelector('[data-testid="bookmarks-bar-all"]') }`)

  async function shoot(name, withPage = true) {
    const p = path.resolve(`planning/app/shots/${name}${SUF}.png`)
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
  out.measure = {}
  out.measure.media = await app.ev(MEASURE)
  for (const [t, c, n] of THEMES) { await setTheme(t, c); await shoot(`fix-browser-media-${n}`) }
  await setTheme('dark', '')
  // One item ticked: the selection row and the bulk actions show (only then).
  out.steps.mediaSelected = await app.ev(`
    const before = { bulk: !!document.querySelector('[data-testid="browser-media-bulk"]') }
    document.querySelector('.media-list .media-item input[type="checkbox"]')?.click()
    await new Promise((r) => setTimeout(r, 300))
    return { before, bulk: !!document.querySelector('[data-testid="browser-media-bulk"]'), text: document.querySelector('[data-testid="browser-media-bulk"]')?.innerText }`)
  await shoot('fix-browser-media-selected-mirage')
  // Bookmarks, History, Browser settings boxes (mirage; Settings also light/hc).
  out.steps.bookmarks = await openBox(`document.querySelector('[data-testid="browser-bookmarks"]')?.click()`)
  out.measure.bookmarks = await app.ev(MEASURE)
  await shoot('fix-browser-bookmarks-mirage')
  out.steps.history = await openBox(`document.querySelector('[data-testid="browser-history-btn"]')?.click()`)
  out.measure.history = await app.ev(MEASURE)
  await shoot('fix-browser-history-mirage')
  out.steps.settings = await openBox(`
    document.querySelector('[aria-label="More Browser actions"]')?.click()
    await new Promise((r) => setTimeout(r, 300))
    ;[...document.querySelectorAll('[role="menuitem"]')].find((e) => e.textContent.trim().startsWith('Browser settings'))?.click()`)
  out.measure.settings = await app.ev(MEASURE)
  for (const [t, c, n] of THEMES) { await setTheme(t, c); await shoot(`fix-browser-settings-${n}`) }
  await setTheme('dark', '')
  // The two locks: the app "Lock" in the menu row and the Browser toolbar lock.
  out.steps.locks = await app.ev(`
    const b = document.querySelector('[data-testid="browser-lock"]')
    const lab = b?.querySelector('.browser-tb-label')
    return { browserLock: { title: b?.title, label: lab && getComputedStyle(lab).display !== 'none' ? lab.textContent : null, glyph: b?.querySelector('path')?.getAttribute('d')?.slice(0, 12) }, appLock: [...document.querySelectorAll('button')].filter((x) => /^\\s*Lock\\s*$/.test(x.textContent) || x.getAttribute('aria-label') === 'Lock').map((x) => ({ text: x.textContent.trim(), title: x.title, glyph: x.querySelector('path')?.getAttribute('d')?.slice(0, 12) })) }`)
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
  // Settings > Security > Browser for the help page (review #13: the help image had the old short history hint).
  out.steps.security = await app.ev(`
    window.dispatchEvent(new CustomEvent('mm-open-security', { detail: 'browser' }))
    for (let i = 0; i < 30 && !document.querySelector('[data-testid="browser-security"]'); i++) await new Promise((r) => setTimeout(r, 100))
    await new Promise((r) => setTimeout(r, 500))
    const dlg = document.querySelector('[role="dialog"], .modal')
    // Security asks for the PIN first on a protected profile.
    const pin = dlg?.querySelector('input[type="password"]')
    if (pin && !document.querySelector('[data-testid="browser-security"]')) {
      const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
      set.call(pin, '7391'); pin.dispatchEvent(new Event('input', { bubbles: true }))
      pin.form ? pin.form.requestSubmit() : pin.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
      for (let i = 0; i < 30 && !document.querySelector('[data-testid="browser-security"]'); i++) await new Promise((r) => setTimeout(r, 100))
      await new Promise((r) => setTimeout(r, 500))
    }
    return { dialog: (document.querySelector('[role="dialog"], .modal')?.innerText ?? '').slice(0, 200), shown: !!document.querySelector('[data-testid="browser-security"]'), plainText: /plain text/i.test(document.querySelector('[data-testid="browser-security"]')?.textContent ?? '') }`)
  await shoot('browser-security-mirage', false)
} catch (e) { out.error = String(e?.stack ?? e) }
srv?.close()
await app.stop()
console.log(JSON.stringify(out, null, 1))
process.exit(0)
