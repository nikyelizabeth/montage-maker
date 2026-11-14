// check: oneoff owner=162-qa3d-run retire-after=1.6.2
// QA3d: decoy empty states (Library, Browser) and QF1 private-window checks. node planning/app/checks/162-qa3d-run.mjs (after npm run build)
import { createServer } from 'node:http'
import { readFileSync, existsSync, writeFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const log = []
const note = (k, v) => { log.push([k, v]); console.log(k, typeof v === 'string' ? v : JSON.stringify(v).slice(0, 700)) }
const clickJs = `const clk = (el) => { for (const t of ['pointerdown','mousedown','pointerup','mouseup','click']) el.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })) };`
const clip = path.join(process.cwd(), 'planning', 'spikes', 'tm', 'videos', 'clip01.mp4')
const srv = createServer((q, r) => {
  if (q.url === '/clip.mp4') { r.setHeader('content-type', 'video/mp4'); r.end(readFileSync(clip)); return }
  r.setHeader('content-type', 'text/html')
  r.end('<title>QA3d secret page</title><body style="height:3000px"><h1>qa3d secret-page</h1><video src="/clip.mp4" width="320" controls></video>')
})
await new Promise((r) => srv.listen(0, '127.0.0.1', r))
const url = `http://127.0.0.1:${srv.address().port}/`
let app
const step = async (n, f) => { try { await f() } catch (e) { note('FAIL ' + n, String(e.message ?? e).slice(0, 400)) } }
const view = (v) => app.ev(`${clickJs} const b = [...document.querySelectorAll('button')].find((x) => (x.closest('.view-tabs') || x.closest('[role="tablist"]') || x.closest('nav')) && x.textContent.trim().startsWith('${v}')); if (b) clk(b); await new Promise((r) => setTimeout(r, 1200)); return !!b`)
const text = () => app.ev(`return document.body.innerText.replace(/\\s+/g, ' ').slice(0, 500)`)
const out = (n) => path.join(shotsDir, `162-qa3d-${n}.png`)

try {
  app = await startFresh({ port: 9395, env: { MM_ENABLE_LOCK: '1' } })
  await app.makeLibrary(['images/photo01.png', 'videos/clip01.mp4'])
  await step('decoy', async () => {
    await app.ev(`await window.api.security.setPrimary('', 'pin', '7391'); await window.api.security.setDecoy('7391', 'primary', '2580'); await window.api.security.lock(); return 1`)
    await wait(1200)
    note('unlock-decoy', await app.ev(`return await window.api.security.unlock('primary', '2580')`))
    await wait(1500)
    for (const v of ['Library', 'Browser']) {
      await view(v)
      const t = await text()
      note('decoy-' + v, { loading: /Loading/.test(t), text: t.slice(150, 420) })
      await app.shot(out('decoy-' + v.toLowerCase()))
    }
    await app.ev(`await window.api.security.lock(); return 1`)
    await wait(1000)
    note('unlock-real', await app.ev(`return await window.api.security.unlock('primary', '7391')`))
    await wait(1500)
    await view('Library')
    note('real-library', { has: /photo01|clip01|All media/.test(await text()) })
    await app.shot(out('real-library'))
  })
  await step('private-download', async () => {
    note('prefs', await app.ev(`return await window.api.browser.do('prefs', { prefs: { extractNotice: true } })`))
    note('private', await app.ev(`return await window.api.browser.do('newPrivateWindow')`))
    await wait(2500)
    const ts = await app.targets()
    note('targets', ts.map((t) => t.url.slice(-45)))
    const raw = await (await fetch('http://127.0.0.1:9395/json')).json()
    note('raw-targets', raw.map((t) => `${t.type}|${t.title}|${t.url.slice(0, 20)}..${t.url.slice(-40)}`))
    const priv = (t) => /view=browser/.test(t.url)
    note('private-found', ts.some(priv))
    note('private-snapshot', await app.evOn(priv, `const s = await window.api.browser.get(); return { private: s.state.private, tabs: s.state.tabs.length, windowId: s.state.windowId }`))
    note('open-in-private', await app.evOn(priv, `return await window.api.browser.do('open', { text: '${url}' })`))
    await wait(3000)
    const snap = await app.evOn(priv, `const s = await window.api.browser.get(); const t = s.state.tabs.find((x) => x.id === s.state.active); return { id: t.id, url: t.url, media: t.media }`)
    note('private-tab', snap)
    await app.evOn(priv, `await window.api.browser.do('mediaOpen', { open: true }); await window.api.browser.do('mediaScan', { id: ${snap.id} }); return 1`)
    await wait(1500)
    const list = await app.evOn(priv, `return await window.api.browser.do('mediaList', { id: ${snap.id} })`)
    note('media-list', { ok: list.ok, n: list.items?.length, first: list.items?.[0] && { id: list.items[0].id, kind: list.items[0].kind } })
    const ids = (list.items ?? []).map((i) => i.id)
    const pick = await app.evOn(priv, `return await window.api.browser.do('mediaPick', { id: ${snap.id}, ids: ${JSON.stringify(ids.slice(0, 1))}, mode: 'download' })`)
    note('pick', pick)
    await wait(4000)
    const jobs = await app.ev(`return (await window.api.jobs.list()).map((j) => ({ title: j.title, status: j.status }))`)
    note('jobs-while-open', jobs)
    note('title-neutral', jobs.length > 0 && jobs.every((j) => !/127\.0\.0\.1|qa3d|secret/i.test(j.title)))
    await app.shotOf(priv, out('private-window'))
    note('private-historyClear', await app.evOn(priv, `return await window.api.browser.do('historyClear', { range: 'all' })`))
    note('private-historyDelete', await app.evOn(priv, `return await window.api.browser.do('historyDelete', { url: '${url}', at: 1 })`))
    note('main-historyClear-still-allowed', await app.ev(`return (await window.api.browser.do('historyClear', { range: 'hour' })).ok`))
    // close the private window
    await app.evOn(priv, `return await window.api.browser.do('togglePrivate')`).catch(() => null)
    await wait(2500)
    note('targets-after-close', (await app.targets()).map((t) => t.url.slice(-45)))
    const grep = []
    const scan = (dir, depth = 0) => {
      if (depth > 4 || !existsSync(dir)) return
      for (const e of readdirSync(dir, { withFileTypes: true })) {
        const f = path.join(dir, e.name)
        if (e.isDirectory()) scan(f, depth + 1)
        else if (/^jobs\.json$/.test(e.name)) { const s = readFileSync(f, 'utf8'); grep.push({ f: f.slice(app.data.length), len: s.length, leak: /127\.0\.0\.1|qa3d|secret-page/i.test(s), entries: (s.match(/"title"/g) ?? []).length }) }
      }
    }
    scan(app.data)
    note('jobs.json', grep)
  })
  await step('studio', async () => {
    note('musicStudio-flag', await app.ev(`return [...document.querySelectorAll('button')].some((b) => /^Music/.test(b.textContent.trim()))`))
  })
} catch (e) { note('FAIL', String(e.message ?? e)) } finally {
  srv.close()
  writeFileSync(path.join(shotsDir, '162-qa3d-run-log.json'), JSON.stringify(log, null, 1))
  if (app) await app.stop()
}
