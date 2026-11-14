// check: oneoff owner=162-qa3-browser retire-after=1.6.2
// QA3a: Browser/player windows vs lock, private-window history clear (QF1). node planning/app/checks/162-qa3-browser.mjs
import { createServer } from 'node:http'
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const log = []
const note = (k, v) => { log.push([k, v]); console.log(k, JSON.stringify(v).slice(0, 500)) }
const srv = createServer((q, r) => { r.setHeader('content-type', 'text/html'); r.end('<title>QA3 page</title><h1>qa3 secret-page</h1>') })
await new Promise((r) => srv.listen(0, '127.0.0.1', r))
const url = `http://127.0.0.1:${srv.address().port}/`
let app
const step = async (n, f) => { try { await f() } catch (e) { note('FAIL ' + n, String(e.message ?? e).slice(0, 300)) } }
const urls = async () => (await app.targets()).map((t) => `${t.title}|${t.url.slice(-40)}`)
try {
  app = await startFresh({ port: 9394, env: { MM_ENABLE_LOCK: '1' } })
  await app.makeLibrary(['images/photo01.png', 'videos/clip01.mp4'])
  const tm = path.join(process.cwd(), 'planning', 'spikes', 'tm', 'videos', 'clip01.mp4')
  await step('browser', async () => {
    note('open', await app.ev(`return await window.api.browser.do('open', { text: '${url}' })`))
    await wait(2000)
    note('snapshot', await app.ev(`const s = await window.api.browser.get(); return JSON.stringify(s).slice(0, 300)`))
    note('private', await app.ev(`return await window.api.browser.do('newPrivateWindow')`))
    await wait(2500)
    note('targets-after-private', await urls())
    note('private-historyClear', await app.ev(`return await window.api.browser.do('historyClear', { range: 'all' })`))
  })
  await step('player', async () => {
    note('detach', await app.ev(`return await window.api.player.detach({ items: [{ path: ${JSON.stringify(tm)}, title: 'clip01', kind: 'video' }], index: 0 })`))
    await wait(2500)
    note('targets-with-player', await urls())
  })
  await step('lock', async () => {
    await app.ev(`await window.api.security.setPrimary('', 'pin', '7391'); await window.api.security.lock(); return 1`)
    await wait(2500)
    note('targets-after-lock', await urls())
    note('titles-leak', (await urls()).some((u) => /clip01|qa3|secret/i.test(u)))
    await app.shot(path.join(shotsDir, '162-qa3-browser-locked.png'))
    note('take-locked', await app.ev(`return await window.api.player.take().catch((e) => 'ERR ' + e.message)`))
  })
} catch (e) { note('FAIL', String(e.message ?? e)) } finally {
  srv.close()
  writeFileSync(path.join(shotsDir, '162-qa3-browser-log.json'), JSON.stringify(log, null, 1))
  if (app) await app.stop()
}
