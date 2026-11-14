// check: oneoff owner=ui7d-detached retire-after=never
// UI-7d: the detached (pop-out) Inspector follows the selection kind. After `npm run build`:  node planning/app/checks/ui7d-detached.mjs
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const PORT = 9387
const out = []
const log = (name, pass, detail) => {
  out.push({ name, pass, detail })
  console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail))
}
async function conn(pick) {
  const targets = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()
  const t = targets.find((x) => x.type === 'page' && x.url.startsWith('file:') && pick(x))
  if (!t) return null
  const ws = new WebSocket(t.webSocketDebuggerUrl)
  await new Promise((r) => (ws.onopen = r))
  let id = 0
  const pending = new Map()
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data)
    if (m.id && pending.has(m.id)) pending.get(m.id)(m)
  }
  const send = (method, params = {}) => new Promise((resolve) => { const i = ++id; pending.set(i, resolve); ws.send(JSON.stringify({ id: i, method, params })) })
  await send('Page.enable')
  await send('Emulation.setFocusEmulationEnabled', { enabled: true })
  return {
    url: t.url,
    ev: async (body) => {
      const r = await send('Runtime.evaluate', { expression: `(async () => {\n${body}\n})()`, awaitPromise: true, returnByValue: true })
      if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description ?? r.result.exceptionDetails.text)
      return r.result?.result?.value
    },
    viewport: (w, h) => send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false }),
    shot: async (file) => {
      mkdirSync(path.dirname(file), { recursive: true })
      const s = await send('Page.captureScreenshot', { format: 'png', fromSurface: true })
      writeFileSync(file, Buffer.from(s.result.data, 'base64'))
    },
    close: () => ws.close()
  }
}
const isEditor = (x) => !/picker|#text-worker|#view|#popout|[?&]view=/i.test(x.url)
let app
let E
let D
try {
  app = await startFresh({ port: PORT })
  const file = await app.makeProject({
    name: 'ui7dd',
    resolution: '1280x720',
    fps: 30,
    sceneLength: 3,
    panels: [
      { rect: { x: 0, y: 0, w: 0.5, h: 1 }, media: 'images/photo01.png' },
      { rect: { x: 0.5, y: 0, w: 0.5, h: 1 }, media: 'images/photo02.png' }
    ]
  })
  await app.open(file)
  await wait(2500)
  await app.ev(`const b = [...document.querySelectorAll('.view-tabs button')].find((x) => x.textContent.trim().startsWith('Montage')); b?.click(); await new Promise((r) => setTimeout(r, 500)); return 1`)
  await app.ev(`const b = [...document.querySelectorAll('.mode-switch button')].find((x) => x.textContent.trim().startsWith('Advanced')); b?.click(); await new Promise((r) => setTimeout(r, 900)); return 1`)
  E = await conn(isEditor)
  await E.viewport(1920, 1080)
  await wait(800)
  // Pop the Properties region out.
  const popped = await E.ev(`const head = [...document.querySelectorAll('.region.right *')].find((e) => e.textContent.trim() === 'PROPERTIES' || e.textContent.trim() === 'Properties'); const region = document.querySelector('.region.right'); const b = [...region.querySelectorAll('button')].find((x) => /pop|detach|own window/i.test(x.title + ' ' + (x.getAttribute('aria-label') ?? ''))); if (!b) return { found: false, buttons: [...region.querySelectorAll('button')].map((x) => x.title || x.getAttribute('aria-label')).slice(0, 8) }; b.click(); await new Promise((r) => setTimeout(r, 2500)); return { found: true, title: b.title }`)
  console.log('pop out', JSON.stringify(popped))
  const targets = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()
  console.log('targets', targets.filter((t) => t.type === 'page').map((t) => t.url.slice(-70)))
  D = await conn((x) => !isEditor(x))
  log('detached Inspector window opened', !!D, popped)
  if (D) {
    await D.viewport(900, 800)
    await wait(1200)
    let st = await D.ev(`const i = document.querySelector('.inspector'); return i ? { kind: i.dataset.kind, tabs: [...i.querySelectorAll('[role=tab]')].map((t) => t.textContent.trim()) } : null`)
    log('detached Inspector shows the project kind with nothing selected', st?.kind === 'none', st)
    await D.shot(path.join(shotsDir, '162-ui7d-detached-none.png'))
    // Select a clip in the editor (click the preview panel): the detached Inspector follows.
    const r = await E.ev(`const r = document.querySelector('canvas.preview-canvas').getBoundingClientRect(); return [r.x, r.y, r.width, r.height]`)
    const cx = Math.round(r[0] + r[2] * 0.25)
    const cy = Math.round(r[1] + r[3] * 0.5)
    await E.ev(`const o = { clientX: ${cx}, clientY: ${cy}, bubbles: true, button: 0, pointerId: 1, isPrimary: true }; const el = document.elementFromPoint(${cx}, ${cy}); for (const t of ['pointerdown','mousedown','pointerup','mouseup','click']) { const C = t.startsWith('pointer') ? PointerEvent : MouseEvent; el.dispatchEvent(new C(t, o)) } await new Promise((r) => setTimeout(r, 800)); return 1`)
    st = await D.ev(`await new Promise((r) => setTimeout(r, 500)); const i = document.querySelector('.inspector'); return i ? { kind: i.dataset.kind, tabs: [...i.querySelectorAll('[role=tab]')].map((t) => t.textContent.trim()), active: i.querySelector('[role=tab][aria-selected=true]')?.textContent.trim() } : null`)
    log('detached Inspector follows a clip selection made in the editor', st?.kind === 'clip' && st.tabs[1] === 'Effects', st)
    await D.ev(`document.querySelectorAll('.inspector-tabs [role=tab]')[1].click(); await new Promise((r) => setTimeout(r, 500)); return 1`)
    const m = await D.ev(`const b = document.querySelector('.inspector-body'); const kids = [...b.children]; const top = b.getBoundingClientRect().top; return { content: Math.round(Math.max(...kids.map((c) => c.getBoundingClientRect().bottom)) - top + b.scrollTop), client: b.clientHeight }`)
    console.log('detached clip main tab', JSON.stringify(m))
    await D.shot(path.join(shotsDir, '162-ui7d-detached-clip.png'))
  }
} catch (e) {
  log('script', false, String(e))
} finally {
  E?.close()
  D?.close()
  if (app) await app.stop()
}
console.log(JSON.stringify({ failed: out.filter((o) => !o.pass).map((o) => o.name) }))
