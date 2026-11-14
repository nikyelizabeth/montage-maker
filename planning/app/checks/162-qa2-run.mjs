// check: oneoff owner=162-qa2-run retire-after=1.6.2
// QA2-inapp-matrix: DPI 100/150/200 sweep, export identity on an old fixture, workspace switch during export.
// Run (after npm run build): node planning/app/checks/162-qa2-run.mjs
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const log = []
const note = (k, v) => { log.push([k, v]); console.log(k, typeof v === 'string' ? v : JSON.stringify(v).slice(0, 700)) }
const clickJs = `const clk = (el) => { for (const t of ['pointerdown','mousedown','pointerup','mouseup','click']) el.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })) };`
const out = (n) => path.join(shotsDir, `162-qa2-${n}.png`)
let app
const step = async (name, fn) => { try { await fn() } catch (e) { note('FAIL ' + name, String(e.message ?? e).slice(0, 300)) } }
const view = (v) => app.ev(`${clickJs} const b = [...document.querySelectorAll('button')].find((x) => (x.closest('.view-tabs') || x.closest('[role="tablist"]') || x.closest('nav')) && x.textContent.trim().startsWith('${v}')); if (b) clk(b); await new Promise((r) => setTimeout(r, 900)); return !!b`)

// One DevTools session on the editor window with a device scale factor, a screenshot, then reset.
async function dpiShot(dpr, w, h, file) {
  const t = (await app.targets()).find((x) => !/picker|#view|#popout|view=/i.test(x.url))
  const ws = new WebSocket(t.webSocketDebuggerUrl)
  let id = 0
  const pend = new Map()
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) pend.get(m.id)(m) }
  await new Promise((r) => { ws.onopen = r })
  const send = (method, params = {}) => new Promise((res) => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params })) })
  try {
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr, mobile: false })
    await wait(1200)
    const m = await send('Runtime.evaluate', { expression: `JSON.stringify({ dpr: devicePixelRatio, iw: innerWidth, hOver: document.documentElement.scrollWidth > innerWidth + 1, toolbarH: Math.round(document.querySelector('.library-toolbar, .lib-toolbar, [data-lib-toolbar]')?.getBoundingClientRect().height ?? -1), cards: document.querySelectorAll('.lib-card, [data-asset-id], .asset-card').length })`, returnByValue: true })
    const s = await send('Page.captureScreenshot', { format: 'png', fromSurface: true })
    writeFileSync(file, Buffer.from(s.result.data, 'base64'))
    return JSON.parse(m.result.result.value)
  } finally {
    await send('Emulation.clearDeviceMetricsOverride')
    ws.close()
  }
}

try {
  app = await startFresh({ port: 9391 })
  const lib = await app.makeLibrary(['images/photo01.png', 'images/photo02.png', 'images/photo03.png', 'images/photo04.png', 'videos/clip01.mp4', 'videos/clip02.mp4', 'gif/still.gif'])
  note('library', lib)
  await step('dpi', async () => {
    for (const [dpr, tag] of [[1, '100'], [1.5, '150'], [2, '200']]) {
      for (const v of ['Library', 'Montage']) {
        await view(v)
        note(`dpi${tag}-${v}`, await dpiShot(dpr, 1280, 720, out(`dpi${tag}-${v.toLowerCase()}`)))
      }
    }
  })
  await step('profiles', async () => {
    note('profiles-api', await app.ev(`return Object.keys(window.api).filter((k) => /profile|lock|hidden|decoy|history|player/i.test(k))`))
  })
  await step('old-fixture-identity', async () => {
    const f1 = path.join(process.cwd(), 'planning', 'spikes', 'tm', 'f1.montage.json')
    await app.open(f1)
    const before = await app.ev(`return JSON.stringify(window.__mmPreview.project.render)`)
    const r = await app.compare({ t: 1, tag: 'qa2-old' })
    note('old-fixture-compare', { mean: r.meanAbsDiff, max: r.maxDiff, over8: r.pixelsOver8 })
    const after = await app.ev(`return JSON.stringify(window.__mmPreview.project.render)`)
    note('old-fixture-render-unchanged', before === after)
  })
  await step('workspace-switch-during-export', async () => {
    const before = await app.ev(`return JSON.stringify(window.__mmPreview.project)`)
    const r = await app.ev(`
${clickJs}
const s = await window.api.getSettings();
const project = JSON.parse(JSON.stringify(window.__mmPreview.project));
const id = await window.api.addRenderJob(project, [], { scope: 'all', name: 'qa2-switch', collision: 'replace' });
const seen = [];
for (const v of ['Library', 'Montage', 'Library', 'Jobs', 'Montage']) {
  const b = [...document.querySelectorAll('button')].find((x) => (x.closest('.view-tabs') || x.closest('[role="tablist"]') || x.closest('nav')) && x.textContent.trim().startsWith(v));
  if (b) clk(b);
  await new Promise((r) => setTimeout(r, 700));
  seen.push(v + ':' + !!b);
}
let job = null;
for (let i = 0; i < 360; i++) { job = (await window.api.jobs.list()).find((j) => j.id === id); if (job && ['done','failed','cancelled'].includes(job.status)) break; await new Promise((r) => setTimeout(r, 500)); }
return { seen, status: job?.status, error: job?.error ?? null };`, 200000)
    const after = await app.ev(`return JSON.stringify(window.__mmPreview.project)`)
    note('switch-export', { ...r, projectIdentical: before === after })
    await app.shot(out('after-switch-export'))
  })
} finally {
  writeFileSync(path.join(shotsDir, '162-qa2-log.json'), JSON.stringify(log, null, 1))
  if (app) await app.stop()
}
