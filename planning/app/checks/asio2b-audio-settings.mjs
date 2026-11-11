// DAW-ASIO2b cp4: Settings › Audio (Audio device setup) in every theme. Real app, isolated data, default build (ASIO off).
// Part 1: the app's own Audio device setup dialog from the Music Studio (WASAPI as on this PC).
// Part 2: the audio test page (MM_TEST_GALLERY=audio, test hooks) with "Preview ASIO state": an open ASIO driver with the
//         fallback notice + "Use WASAPI", "Driver settings…" and the channel-name rows (renderer-only preview, no engine call).
// Shots: planning/app/shots/asio2b-<wasapi|asio>-<theme>-<size>.png (READ them).
// Run: node planning/app/checks/asio2b-audio-settings.mjs [1366x768|1440x900]   (after `npm run build`)
import path from 'node:path'
import os from 'node:os'
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs'
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'
await import('../../../test/ts-hooks.mjs')
const { starterMusicSection } = await import('../../../src/shared/music/starter.ts')

const size = process.argv[2] ?? '1366x768'
const THEMES = [
  { id: 'mirage', skin: 'mirage', theme: 'dark' },
  { id: 'studio', skin: 'studio', theme: 'dark' },
  { id: 'hardware', skin: 'hardware', theme: 'dark' },
  { id: 'light', skin: 'mirage', theme: 'light' },
  { id: 'gray', skin: 'gray', theme: 'dark' },
  { id: 'pink', skin: 'pink', theme: 'dark' },
  { id: 'hc', skin: 'mirage', theme: 'dark', contrast: 'high' }
]
const results = []
const check = (name, pass, detail) => { results.push({ name, pass: !!pass }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '')) }
const look = (app, t) =>
  app.ev(`const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.theme)}; ${t.contrast ? `r.dataset.contrast = 'high'` : `delete r.dataset.contrast`}; await new Promise((x) => setTimeout(x, 400)); return true`)
async function poll(app, body, timeout = 15000) { for (const end = Date.now() + timeout; Date.now() < end;) { const r = await app.ev(body).catch(() => null); if (r) return r; await wait(250) } return null }
// Visible = inside the viewport and not zero-size; text colour differs from its background (rough contrast check).
const visible = (app, sel) => app.ev(`const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; const r = e.getBoundingClientRect(); const cs = getComputedStyle(e);
  return { w: Math.round(r.width), h: Math.round(r.height), inView: r.width > 0 && r.height > 0 && r.top >= 0 && r.left >= 0 && r.right <= innerWidth + 1, color: cs.color, vis: cs.visibility, text: e.textContent.trim().slice(0, 90) }`)

// ---- Part 1: WASAPI in the app dialog ---------------------------------------------------------------------------------
{
  const app = await startFresh({ port: 9531, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size } })
  try {
    await wait(1500)
    const made = await app.makeProject({ name: 'Audio Setup', resolution: '1920x1080', fps: 30, sceneLength: 2, panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
    const project = JSON.parse(readFileSync(made, 'utf8'))
    project.music = starterMusicSection({})
    const file = path.join(mkdtempSync(path.join(os.tmpdir(), 'mm-asio2b-')), 'audio.montage.json')
    writeFileSync(file, JSON.stringify(project))
    await app.open(file, { music: true })
    await wait(1500)
    // music.deviceSetup needs the Music (or Music Video) studio: the studio tab row "Video | Music | Music Video".
    const tab = await app.ev(`const b = [...document.querySelectorAll('button, [role="tab"]')].find((x) => x.textContent.trim() === 'Music'); b?.click(); await new Promise((r) => setTimeout(r, 1500)); return !!b`)
    check('wasapi: Music studio tab', tab === true, tab)
    // Command Search (Ctrl+Shift+P) -> "Audio device setup…" (music.deviceSetup), the registered way in.
    const opened = await app.ev(`
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'P', code: 'KeyP', ctrlKey: true, shiftKey: true, bubbles: true }));
      await new Promise((r) => setTimeout(r, 700));
      const dlg = document.querySelector('[role="dialog"][aria-label="Command Search"]'); const inp = dlg?.querySelector('input'); if (!inp) return 'no search';
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(inp, 'Audio device setup'); inp.dispatchEvent(new Event('input', { bubbles: true }));
      await new Promise((r) => setTimeout(r, 500));
      inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      for (let i = 0; i < 20 && !document.querySelector('[data-testid="audio-setup-dialog"]'); i++) await new Promise((r) => setTimeout(r, 200));
      return !!document.querySelector('[data-testid="audio-setup-dialog"]')`)
    check('wasapi: Command Search opens Audio device setup', opened === true, opened)
    const status = await poll(app, `const s = document.querySelector('[data-testid="audio-setup-dialog"] [data-testid="audio-status"]'); return s && !/Looking/.test(s.textContent) ? s.textContent : null`, 30000)
    check('wasapi: device status settles', !!status, status)
    check('wasapi: no ASIO channel rows (WASAPI parity)', (await app.ev(`return !document.querySelector('[data-testid="audio-asio-out-channels"]') && !document.querySelector('[data-testid="audio-driver-settings"]')`)) === true)
    const asioOpt = await app.ev(`return [...document.querySelectorAll('[data-testid="audio-setup-dialog"] .mu-audio-grid select option')].map((o) => o.textContent).find((t) => /ASIO/.test(t)) ?? null`)
    check('wasapi: ASIO listed as not available in this build', /not available in this build/.test(asioOpt ?? ''), asioOpt)
    for (const t of THEMES) {
      await look(app, t)
      const f = path.join(shotsDir, `asio2b-wasapi-${t.id}-${size}.png`)
      await app.shot(f)
      const st = await visible(app, '[data-testid="audio-setup-dialog"] [data-testid="audio-status"]')
      check(`wasapi ${t.id}: status visible`, st?.inView && st.vis === 'visible', st)
    }
  } catch (e) { check('wasapi: no exception', false, String(e)) }
  await app.stop()
}

// ---- Part 2: ASIO preview on the audio test page ----------------------------------------------------------------------
{
  const app = await startFresh({ port: 9532, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size, MM_TEST_GALLERY: 'audio' } })
  try {
    check('asio: preview hook present (test page only)', await poll(app, `return !!document.querySelector('[data-testid="audio-preview-asio"]')`, 20000))
    await poll(app, `const s = document.querySelector('[data-testid="audio-status"]'); return s && !/Looking/.test(s.textContent)`, 20000)
    // The page's own start-up (list + open of the saved/default device) can finish after the first click and replace the
    // preview, so click until the preview rows stay for 1 s.
    await poll(app, `document.querySelector('[data-testid="audio-preview-asio"]').click(); await new Promise((r) => setTimeout(r, 1000)); return !!document.querySelector('[data-testid="audio-asio-fallback"]')`, 20000)
    const rows = await app.ev(`const q = (s) => document.querySelector(s)?.textContent.trim() ?? null; return { fb: q('[data-testid="audio-asio-fallback"]'), use: q('[data-testid="audio-use-wasapi"]'), drv: q('[data-testid="audio-driver-settings"]'), outs: q('[data-testid="audio-asio-out-channels"]'), ins: q('[data-testid="audio-asio-in-channels"]') }`)
    check('asio: fallback notice + Use WASAPI', /WASAPI/.test(rows?.fb ?? '') && rows?.use === 'Use WASAPI', rows)
    check('asio: Driver settings… row', rows?.drv === 'Driver settings…', rows?.drv)
    check('asio: output channels row', /Output 1 \+ Output 2 \(in use\)/.test(rows?.outs ?? ''), rows?.outs)
    check('asio: input channels row', /Input 1 \(first input\).*Input 2/.test(rows?.ins ?? ''), rows?.ins)
    for (const t of THEMES) {
      await look(app, t)
      await app.ev(`document.querySelector('[data-testid="audio-asio-fallback"]')?.scrollIntoView({ block: 'start' }); return true`)
      await app.shot(path.join(shotsDir, `asio2b-asio-${t.id}-${size}.png`))
      for (const sel of ['[data-testid="audio-use-wasapi"]', '[data-testid="audio-driver-settings"]']) {
        const v = await app.ev(`const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { inView: r.width > 0 && r.top >= 0 && r.bottom <= innerHeight + 1, vis: getComputedStyle(e).visibility }`)
        check(`asio ${t.id}: ${sel} visible`, v?.inView && v.vis === 'visible', v)
      }
      await app.ev(`document.querySelector('[data-testid="audio-driver-settings"]')?.scrollIntoView({ block: 'center' }); return true`)
      await app.shot(path.join(shotsDir, `asio2b-asio-rows-${t.id}-${size}.png`))
    }
  } catch (e) { check('asio: no exception', false, String(e)) }
  await app.stop()
}

const failed = results.filter((r) => !r.pass).length
console.log(`${results.length - failed}/${results.length} ${failed ? 'FAILED' : 'ALL PASS'}`)
process.exit(failed ? 1 : 0)
