// check: oneoff owner=bw2-run retire-after=never
// BW2: Browser media previews, Private Browsing, history. Run: node planning/app/checks/bw2-run.mjs (after npm run build)
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const results = []
const rec = (name, pass, detail) => { results.push({ name, pass }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${String(JSON.stringify(detail)).slice(0, 500)}`) }
const shot = (n) => path.join(shotsDir, `162-BW2-${n}.png`)
const tm = path.resolve('planning/spikes/tm')
const TYPES = { '.png': 'image/png', '.gif': 'image/gif', '.mp4': 'video/mp4' }
const files = { '/img/': path.join(tm, 'images'), '/gif/': path.join(tm, 'gif'), '/v/': path.join(tm, 'videos') }

function serve(port, page) {
  const s = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://x')
    if (u.pathname === '/') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(page()) }
    if (u.pathname === '/private-page') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end('<title>Private visit</title><p>private</p>') }
    if (u.pathname === '/normal-page') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end('<title>Normal visit</title><p>normal</p>') }
    for (const [pre, dir] of Object.entries(files)) {
      if (u.pathname.startsWith(pre)) {
        const f = path.join(dir, path.basename(u.pathname))
        if (!fs.existsSync(f)) break
        const buf = fs.readFileSync(f)
        const range = /bytes=(\d+)-(\d*)/.exec(req.headers.range ?? '')
        if (range) {
          const a = Number(range[1]); const b = range[2] ? Number(range[2]) : buf.length - 1
          res.writeHead(206, { 'content-type': TYPES[path.extname(f)], 'content-range': `bytes ${a}-${b}/${buf.length}`, 'accept-ranges': 'bytes', 'content-length': b - a + 1 })
          return res.end(buf.subarray(a, b + 1))
        }
        res.writeHead(200, { 'content-type': TYPES[path.extname(f)], 'accept-ranges': 'bytes', 'content-length': buf.length })
        return res.end(buf)
      }
    }
    res.writeHead(404); res.end()
  })
  return new Promise((r) => s.listen(port, '127.0.0.1', () => r(s)))
}

const OTHER = 18082
const MAIN = 18081
const pageHtml = () => `<!doctype html><title>Previews</title><body style="background:#fff">
<img id="same" src="/img/photo01.png" width="200">
<img id="cross" src="http://127.0.0.1:${OTHER}/img/photo02.png" width="200">
<img id="lazy" src="data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==" data-src="/img/photo03.png" width="200">
<img id="anim" src="/gif/animated.gif" width="200">
<video id="poster" src="/v/clip01.mp4" preload="none" poster="/img/photo04.png" width="200"></video>
<video id="play" src="/v/clip02.mp4" muted autoplay loop width="200"></video>
</body>`

let app
const servers = []
try {
  servers.push(await serve(MAIN, pageHtml), await serve(OTHER, pageHtml))
  app = await startFresh({ port: 9375 })
  await wait(1500)
  // Open the Browser workspace from Home, then a tab on the test page.
  const hub = await app.ev(`const b = document.querySelector('[data-hub="browser"]'); if (!b) return false; b.click(); await new Promise((r) => setTimeout(r, 1500)); return true`)
  rec('Browser workspace opens from Home', hub === true, hub)
  const q = (url) => `const s = await window.api.browser.get(); const id = s.state.active; const r = await window.api.browser.do(id ? 'go' : 'open', id ? { id, text: ${JSON.stringify(url)} } : { text: ${JSON.stringify(url)} }); await new Promise((r) => setTimeout(r, 2500)); return r`
  await app.ev(q(`http://127.0.0.1:${MAIN}/normal-page`))
  const h1 = await app.ev(`return (await window.api.browser.do('historyList', {})).entries.map((e) => e.url)`)
  rec('normal visit appears in history', h1.some((u) => u.endsWith('/normal-page')), h1)

  // --- Media previews ---
  await app.ev(q(`http://127.0.0.1:${MAIN}/`))
  await app.ev(`const b = [...document.querySelectorAll('.browser-bar button')].find((x) => /^Media/.test(x.textContent.trim())); b?.click(); await new Promise((r) => setTimeout(r, 500)); return !!b`)
  await wait(9000)
  const media = await app.ev(`return [...document.querySelectorAll('.media-item')].map((l) => ({ title: l.querySelector('strong')?.textContent, url: l.querySelector('[title^="http"]')?.getAttribute('title'), thumb: !!l.querySelector('img.media-thumb') }))`)
  console.log(JSON.stringify(media))
  const has = (frag) => media.find((m) => m.url?.includes(frag))
  rec('same-origin picture has a thumbnail', has('photo01')?.thumb === true, has('photo01'))
  rec('cross-origin picture has a thumbnail (drawn by the helper page)', has('photo02')?.thumb === true, has('photo02'))
  rec('lazy picture is listed with its real address and a thumbnail', has('photo03')?.thumb === true, has('photo03'))
  rec('animated GIF has a thumbnail', has('animated.gif')?.thumb === true, has('animated.gif'))
  rec('video with a poster and no decoded frame has a thumbnail', has('clip01')?.thumb === true, has('clip01'))
  rec('playing video has a thumbnail', has('clip02')?.thumb === true, has('clip02'))
  await app.shot(shot('media-after'))

  // --- Private Browsing ---
  await app.ev(`return await window.api.browser.do('newPrivateWindow', {})`)
  await wait(2500)
  const isBw = (t) => t.url.includes('bw=1')
  const state = await app.evOn(isBw, `return { badge: !!document.querySelector('[data-testid="browser-private-badge"]'), toggle: document.querySelector('[data-testid="browser-private-toggle"]')?.getAttribute('aria-pressed') }`)
  rec('private window shows the Private badge and the toggle is on', state.badge && state.toggle === 'true', state)
  await app.evOn(isBw, `const s = await window.api.browser.get(); const r = await window.api.browser.do('go', { id: s.state.active, text: 'http://127.0.0.1:${MAIN}/private-page' }); await new Promise((r) => setTimeout(r, 2500)); return r`)
  const h2 = await app.ev(`return (await window.api.browser.do('historyList', {})).entries.map((e) => e.url)`)
  rec('private visit does not appear in history', !h2.some((u) => u.includes('private-page')), h2)
  const hp = await app.evOn(isBw, `return await window.api.browser.do('historyList', {})`)
  rec('history is empty and neutral inside the private window', hp.entries.length === 0 && hp.private === true, hp)
  await app.shotOf(isBw, shot('private-window'))
  // (the window closes under the call, so the answer is not awaited)
  await app.evOn(isBw, `setTimeout(() => window.api.browser.do('togglePrivate', {}), 50); return 1`)
  await wait(2500)
  const left = (await app.targets()).filter(isBw).length
  rec('turning Private Browsing off closes the private window', left === 0, { left })

  // --- History view, search, delete, clear ---
  await app.ev(`const b = [...document.querySelectorAll('.browser-bar button')].find((x) => x.textContent.trim() === 'History'); b?.click(); await new Promise((r) => setTimeout(r, 700)); return !!b`)
  const view = await app.ev(`return { open: !!document.querySelector('[data-testid="browser-history"]'), days: [...document.querySelectorAll('[data-testid="browser-history"] h4')].map((h) => h.textContent), rows: document.querySelectorAll('[data-testid="browser-history"] li').length }`)
  rec('History view lists by day (Today first)', view.open && view.days[0] === 'Today' && view.rows >= 1, view)
  await app.shot(shot('history'))
  await app.ev(`await window.api.browser.do('historyClear', { range: 'all' }); return 1`)
  const h3 = await app.ev(`return (await window.api.browser.do('historyList', {})).entries.length`)
  rec('clear all empties the history', h3 === 0, h3)

  // --- Restart keeps normal history ---
  await app.ev(q(`http://127.0.0.1:${MAIN}/normal-page`))
  await wait(1200)
  await app.restart()
  await wait(2500)
  const h4 = await app.ev(`return (await window.api.browser.do('historyList', {})).entries.map((e) => e.url)`)
  rec('restart keeps the normal history', h4.some((u) => u.endsWith('/normal-page')), h4)
} catch (e) {
  rec('run', false, String(e?.stack ?? e))
} finally {
  await app?.stop()
  servers.forEach((s) => s.close())
}
console.log(results.every((r) => r.pass) ? 'ALL PASS' : 'SOME FAILED')
