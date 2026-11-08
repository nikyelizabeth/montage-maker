// UX-browser-fidelity: Browser page at 1440x900 for the BrowserV3 side-by-side.
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-browser-fidelity-shot.mjs
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { startFresh, wait } from './lib/fresh.mjs'

const out = { shots: [] }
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
  const srv = http.createServer((_q, r) => { r.setHeader('content-type', 'text/html'); r.end(html) })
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
    await new Promise((r) => setTimeout(r, 2500))
    ;[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Save to Library')?.click()
    await new Promise((r) => setTimeout(r, 800))
    return { value: inp.value, side: !!document.querySelector('.browser-sidewrap'), more: !!document.querySelector('[aria-label="More Browser actions"]'), tabs: document.querySelectorAll('.browser-tab').length, tabH: document.querySelector('.browser-tab')?.getBoundingClientRect().height }`)
  const p = path.resolve('planning/app/shots/browser-fidelity.png')
  await app.shot(p)
  out.shots.push(p)
  srv.close()
} catch (e) { out.error = String(e?.stack ?? e) }
await app.stop()
console.log(JSON.stringify(out, null, 1))
process.exit(0)
