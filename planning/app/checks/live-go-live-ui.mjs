// check: oneoff owner=BC-stream-core retire-after=never
// Go Live panel in the real app (isolated data) against a LOCAL loopback RTMP listener only. Never contacts a real service.
// Shots: planning/app/shots/live-go-live-*-1366x768.png
import path from 'node:path'
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'

const KEY = 'harness_loopback_key_123'
const results = []
const check = (name, pass, detail) => { results.push({ name, pass: !!pass }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '')) }
const click = (app, sel) => app.ev(`const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return false; e.click(); await new Promise((x) => setTimeout(x, 200)); return true`)
const typeInto = (app, sel, v) => app.ev(`const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return false; Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(e, ${JSON.stringify(v)}); e.dispatchEvent(new Event('input', { bubbles: true })); await new Promise((x) => setTimeout(x, 150)); return true`)
const text = (app, sel) => app.ev(`return (document.querySelector(${JSON.stringify(sel)})?.textContent) ?? ''`)

const port = await new Promise((res) => { const s = createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)) }) })
const ffmpeg = path.join(process.cwd(), 'vendor', 'ffmpeg', process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg')
const server = spawn(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-rtmp_listen', '1', '-i', `rtmp://127.0.0.1:${port}/live/${KEY}`, '-f', 'null', '-progress', 'pipe:1', '-nostats', '-'], { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true })
let serverOut = ''
server.stdout.on('data', (b) => { serverOut += b.toString() })
await wait(1500)

const app = await startFresh({ port: 9546, env: { MM_FLAG_LIVE_STUDIO: '1', MM_TEST_HOOKS: '1', MM_TEST_GALLERY: 'live', MM_TEST_WINDOW_SIZE: '1366x768' } })
try {
  let ok = false
  for (const end = Date.now() + 15000; Date.now() < end && !ok;) { ok = await app.ev(`return !!document.querySelector('[data-testid="live-workspace"]')`).catch(() => false); if (!ok) await wait(300) }
  check('live workspace renders', ok)
  check('add scene', await click(app, '[data-testid="live-add-scene"]'))
  await app.ev(`
    const rgba = new Uint8ClampedArray(320 * 180 * 4);
    for (let i = 0; i < rgba.length; i += 4) { rgba[i] = 30; rgba[i+1] = 120; rgba[i+2] = 200; rgba[i+3] = 255; }
    const set = window.__mmLiveDebugSet ? window.__mmLiveDebugSet() : null;
    const sid = set?.scenes?.[0]?.sources?.[0] || set?.sources?.[0]?.id || 'cam';
    if (typeof window.__mmLiveSetFrames === 'function') window.__mmLiveSetFrames([{ sourceId: sid, rgba, width: 320, height: 180 }]);
    return sid`)
  await wait(400)
  check('Go Live panel present, off air, Go Live disabled without address+key', await app.ev(`return !!document.querySelector('[data-testid="live-broadcast-panel"]') && document.querySelector('[data-testid="live-go-live"]')?.disabled === true && /Off air/.test(document.querySelector('[data-testid="live-onair"]')?.textContent ?? '')`))
  await app.shot(path.join(shotsDir, 'live-go-live-off-mirage-1366x768.png'))
  check('type address', await typeInto(app, '[data-testid="live-broadcast-url"]', `rtmp://127.0.0.1:${port}/live`))
  check('type key', await typeInto(app, '[data-testid="live-broadcast-key"]', KEY))
  check('save key', await click(app, '[data-testid="live-broadcast-key-save"]'))
  await wait(500)
  check('key box cleared after save (key not kept in the page)', await app.ev(`return document.querySelector('[data-testid="live-broadcast-key"]')?.value === ''`), await app.ev(`return document.querySelector('[data-testid="live-broadcast-panel"]')?.innerText ?? 'no panel'`))
  check('Go Live enabled', await app.ev(`return document.querySelector('[data-testid="live-go-live"]')?.disabled === false`))
  // cp3: optional backup server box (second address field), validated like the first.
  check('backup server box present and optional (Go Live stays enabled while empty)', await app.ev(`return !!document.querySelector('[data-testid="live-broadcast-backup-url"]') && document.querySelector('[data-testid="live-go-live"]')?.disabled === false`))
  await typeInto(app, '[data-testid="live-broadcast-backup-url"]', 'ftp://bad.example/live')
  check('bad backup address disables Go Live', await app.ev(`return document.querySelector('[data-testid="live-go-live"]')?.disabled === true`))
  await typeInto(app, '[data-testid="live-broadcast-backup-url"]', 'rtmps://backup.example/live')
  await app.shot(path.join(shotsDir, 'live-go-live-backup-mirage-1366x768.png'))
  check('good backup address keeps Go Live enabled', await app.ev(`return document.querySelector('[data-testid="live-go-live"]')?.disabled === false`))
  await typeInto(app, '[data-testid="live-broadcast-backup-url"]', '')
  // cp4: the local recording runs first and must survive Go Live + Stop broadcast.
  check('press Record program', await click(app, '[data-testid="live-record"]'))
  await wait(800)
  const recBadge = () => app.ev(`return [...document.querySelectorAll('.ui-badge, [class*="badge"]')].map((b) => b.textContent).join('|')`)
  check('recording indicator on before Go Live', /Recording program/.test(await recBadge()), await recBadge())
  check('press Go Live', await click(app, '[data-testid="live-go-live"]'))
  let live = false
  for (const end = Date.now() + 20000; Date.now() < end && !live;) { live = /LIVE/.test(await text(app, '[data-testid="live-onair"]')) && !/Connecting/.test(await text(app, '[data-testid="live-onair"]')); if (!live) await wait(300) }
  check('LIVE indicator shows', live)
  check('Stop broadcast visible while live', await app.ev(`return !!document.querySelector('[data-testid="live-go-stop"]')`))
  // The listener probes the stream (~5 s by default) before it reports decoded frames.
  for (const end = Date.now() + 20000; Date.now() < end && !/frame=([1-9]\d*)/.test(serverOut);) await wait(500)
  await app.shot(path.join(shotsDir, 'live-go-live-live-mirage-1366x768.png'))
  check('loopback listener decoded frames from the app', /frame=([1-9]\d*)/.test(serverOut), { server: serverOut.slice(-120), panel: await text(app, '[data-testid="live-broadcast-panel"]') })
  check('page never shows the key', await app.ev(`return !document.body.innerText.includes(${JSON.stringify(KEY)})`))
  check('press Stop broadcast', await click(app, '[data-testid="live-go-stop"]'))
  await wait(500)
  check('off air after Stop', /Off air|Stopped/.test(await text(app, '[data-testid="live-onair"]')) || (await app.ev(`return !!document.querySelector('[data-testid="live-go-live"]')`)))
  check('recording indicator still on after Stop broadcast', /Recording program/.test(await recBadge()), await recBadge())
  check('Stop recording', await click(app, '[data-testid="live-stop"]'))
  await wait(1500)
  check('recording stopped cleanly (Not recording, no error notice)', /Not recording/.test(await recBadge()) && await app.ev(`return !document.querySelector('[role="alert"], .ui-error')`), await recBadge())
} finally {
  server.kill()
  await app.close?.()
}
const failed = results.filter((r) => !r.pass)
console.log(`${results.length - failed.length}/${results.length} passed`)
process.exit(failed.length ? 1 : 0)
