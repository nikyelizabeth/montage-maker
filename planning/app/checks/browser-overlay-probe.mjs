// check: oneoff owner=browser-overlay-probe retire-after=never
import fs from 'node:fs'
import http from 'node:http'
import { startFresh, wait } from './lib/fresh.mjs'

const lanebRoot = process.env.MM_LANEB_ROOT || `${process.env.USERPROFILE}\\Projects\\montage-maker-laneb`
if ((process.env.MM_LANE || '').toUpperCase() === 'B' && fs.existsSync(`${lanebRoot}\\out\\main\\index.js`)) process.chdir(lanebRoot)

const app = await startFresh({
  port: 9424,
  env: { MM_TEST_WINDOW_SIZE: '1366x768', MM_TEST_DPR: '1', MM_FLAG_MUSIC_STUDIO: '1' }
})
let srv
try {
  const f = await app.makeProject({ name: 'ov3', panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }], sceneLength: 4 })
  await app.open(f)
  const html = fs.readFileSync('planning/app/checks/assets/browser-fid-page.html')
  srv = http.createServer((_q, r) => { r.setHeader('content-type', 'text/html'); r.end(html) })
  await new Promise((r) => srv.listen(0, '127.0.0.1', r))
  const url = `http://127.0.0.1:${srv.address().port}/x`
  await app.ev(`
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    document.querySelector('[aria-label^="Page:"]')?.click(); await wait(400);
    ;[...document.querySelectorAll('[role="menuitemradio"]')].find((e) => e.textContent.trim().replace(/^●/, '') === 'Browser')?.click();
    await wait(900);
    const inp = document.querySelector('.browser-address input');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(inp, ${JSON.stringify(url)});
    inp.dispatchEvent(new Event('input', { bubbles: true }));
    inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    await wait(2500);
    return true`)

  // Spy: wrap overlay IPC and click File
  const spy = await app.ev(`
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const calls = [];
    const orig = window.api.browser.overlay.bind(window.api.browser);
    window.api.browser.overlay = async (payload) => {
      const started = Date.now();
      const r = await orig(payload);
      calls.push({ action: payload?.action, kind: payload?.kind, itemCount: payload?.items?.length, ms: Date.now() - started, r });
      return r;
    };
    const b = [...document.querySelectorAll('.menubar-btn')].find((x) => x.textContent.replace(/\\s/g, '').startsWith('File'));
    b?.click();
    await wait(200);
    const mid = b?.getAttribute('aria-expanded');
    await wait(1500);
    const after = b?.getAttribute('aria-expanded');
    return { mid, after, calls, live: document.querySelector('.browser-view')?.getAttribute('data-page-live') }`, 30000)

  console.log(JSON.stringify(spy, null, 2))
} catch (e) {
  console.log(JSON.stringify({ error: String(e && e.stack ? e.stack : e) }, null, 2))
  process.exitCode = 1
} finally {
  try { srv?.close() } catch { /* ignore */ }
  await app.stop().catch(() => {})
}
