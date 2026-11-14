// check: oneoff owner=162-qa3-lock retire-after=1.6.2
// QA3a: locked / decoy states in the app (single instance, lock enabled). Run after npm run build: node planning/app/checks/162-qa3-lock.mjs
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const log = []
const note = (k, v) => { log.push([k, v]); console.log(k, typeof v === 'string' ? v : JSON.stringify(v).slice(0, 900)) }
const clickJs = `const clk = (el) => { for (const t of ['pointerdown','mousedown','pointerup','mouseup','click']) el.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })) };`
const out = (n) => path.join(shotsDir, `162-qa3-${n}.png`)
let app
const step = async (name, fn) => { try { await fn() } catch (e) { note('FAIL ' + name, String(e.message ?? e).slice(0, 400)) } }
const view = (v) => app.ev(`${clickJs} const b = [...document.querySelectorAll('button')].find((x) => (x.closest('.view-tabs') || x.closest('[role="tablist"]') || x.closest('nav')) && x.textContent.trim().startsWith('${v}')); if (b) clk(b); await new Promise((r) => setTimeout(r, 900)); return !!b`)
const text = () => app.ev(`return document.body.innerText.replace(/\\s+/g, ' ').slice(0, 600)`)
const SECRET_NAME = 'photo01.png'

try {
  app = await startFresh({ port: 9392, env: { MM_ENABLE_LOCK: '1' } })
  await step('seed', async () => {
    note('library', await app.makeLibrary(['images/photo01.png', 'images/photo02.png', 'videos/clip01.mp4']))
  })
  await step('views-unlocked', async () => {
    for (const v of ['Library', 'Montage']) { await view(v); note('unlocked-' + v, (await text()).slice(0, 200)) }
    note('tabs', await app.ev(`return [...document.querySelectorAll('.view-tabs button, [role="tab"]')].map((b) => b.textContent.trim())`))
    await app.shot(out('unlocked-library'))
  })
  await step('set-lock', async () => {
    note('setPrimary', await app.ev(`return await window.api.security.setPrimary('', 'pin', '7391')`))
    note('setDecoy', await app.ev(`return await window.api.security.setDecoy('7391', 'primary', '2580')`))
    note('state', await app.ev(`const s = await window.api.security.get(); return { mode: s.mode, locked: s.locked, hasDecoy: s.hasDecoy }`))
  })
  await step('lock', async () => {
    await app.ev(`await window.api.security.lock(); return 1`)
    await wait(1200)
    note('locked-text', await text())
    note('locked-leak', await app.ev(`return document.body.innerHTML.includes('${SECRET_NAME}')`))
    await app.shot(out('locked'))
  })
  await step('decoy', async () => {
    note('unlock-decoy', await app.ev(`return await window.api.security.unlock('primary', '2580')`))
    await wait(1500)
    note('decoy-state', await app.ev(`const s = await window.api.security.get(); return { locked: s.locked, decoy: s.decoy }`))
    for (const v of ['Montage', 'Library', 'Jobs', 'Browser', 'Convert', 'Split']) {
      const had = await view(v)
      const t = await text()
      note('decoy-' + v, { tab: had, leak: /photo0|clip01/.test(t), text: t.slice(150, 420) })
      await app.shot(out('decoy-' + v.toLowerCase()))
    }
    note('decoy-lib-api', await app.ev(`return await window.api.library.snapshot()`))
    note('decoy-player-take', await app.ev(`return await window.api.player.take().catch((e) => 'ERR ' + e.message)`))
  })
  await step('lock-again-real', async () => {
    await app.ev(`await window.api.security.lock(); return 1`)
    await wait(1000)
    note('unlock-real', await app.ev(`return await window.api.security.unlock('primary', '7391')`))
    await wait(1500)
    await view('Library')
    const t = await text()
    note('real-library', { hasMedia: /All media 3/.test(t), text: t.slice(150, 400) })
    await app.shot(out('real-library'))
  })
} finally {
  writeFileSync(path.join(shotsDir, '162-qa3-lock-log.json'), JSON.stringify(log, null, 1))
  if (app) await app.stop()
}
