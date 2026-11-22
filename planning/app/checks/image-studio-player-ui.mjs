// check: oneoff owner=IMG-core-d retire-after=never
// Image Studio entry in the Player: a picture opened in the Player shows "Edit in Image Studio" in Actions with the flag on, and not with it off.
// PNG: planning/app/shots/image-studio-player-actions-mirage-1366x768.png
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/image-studio-player-ui.mjs
import path from 'node:path'
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'
let failed = 0
const check = (ok, n, d) => { if (!ok) failed++; console.log(ok ? 'PASS' : 'FAIL', n, JSON.stringify(d ?? '').slice(0, 400)) }

async function run(flagOn, port) {
  const env = { MM_TEST_HOOKS: '1', MM_TEST_WINDOW_SIZE: '1366x768', MM_TEST_DPR: '1', ...(flagOn ? { MM_FLAG_IMAGE_STUDIO: '1' } : {}) }
  const app = await startFresh({ port, env })
  try {
    await app.makeLibrary(['images/photo01.png', 'images/photo02.png'])
    await app.restart({ graceful: true })
    await wait(2500)
    const all = await app.targets()
    const t = all.find((x) => !/picker|#view|#popout|[?&]view=/i.test(x.url)) ?? all[0]
    const ws = new WebSocket(t.webSocketDebuggerUrl)
    let id = 0
    const pending = new Map()
    ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) pending.get(m.id)(m) }
    await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error('DevTools connection failed')) })
    const send = (method, params = {}) => Promise.race([
      new Promise((resolve) => { const i = ++id; pending.set(i, resolve); ws.send(JSON.stringify({ id: i, method, params })) }),
      new Promise((resolve) => setTimeout(() => resolve({ timeout: method }), 10000))
    ])
    const click = async (pt) => {
      await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: pt.x, y: pt.y, button: 'none', buttons: 0 })
      await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: pt.x, y: pt.y, button: 'left', buttons: 1, clickCount: 1 })
      await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: pt.x, y: pt.y, button: 'left', buttons: 0, clickCount: 1 })
      await wait(900)
    }
    const centre = (sel, re) => app.ev(`const b = [...document.querySelectorAll(${JSON.stringify(sel)})].find((x) => ${re ? `/${re}/.test(x.textContent.replace('●', '').replace('▾', '').trim())` : 'true'}); if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.left + Math.min(40, r.width / 2), y: r.top + Math.min(40, r.height / 2) }`)
    try {
      // Library > pick a picture > Play (opens the Player page) > Actions.
      await click(await centre('nav.home-tabs button', '^Library$'))
      await click(await centre('.card'))
      const play = await centre('button', '^Play$')
      check(!!play, `[flag ${flagOn ? 'on' : 'off'}] Play button is there`, play)
      if (play) await click(play)
      await wait(1500)
      const act = await centre('button', 'Actions')
      check(!!act, `[flag ${flagOn ? 'on' : 'off'}] Player shows an Actions menu`, act)
      if (act) await click(act)
      const has = await app.ev(`return !!document.querySelector('[data-action="editInImageStudio"]')`)
      check(has === flagOn, `[flag ${flagOn ? 'on' : 'off'}] "Edit in Image Studio" is ${flagOn ? 'in' : 'not in'} the Actions menu`, { has })
      if (flagOn) await app.shot(path.join(shotsDir, 'image-studio-player-actions-mirage-1366x768.png'))
    } finally { ws.close() }
  } finally { await app.stop() }
}
try {
  await run(true, 9553)
  await run(false, 9554)
} catch (e) {
  failed++
  console.log('FAIL exception', String(e).slice(0, 600))
}
console.log(failed ? `FAILED ${failed}` : 'ALL PASS')
process.exit(failed ? 1 : 0)
