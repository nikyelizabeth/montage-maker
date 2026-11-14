// check: oneoff owner=j2k-import retire-after=never
// FEATURE-jpeg2000-master-export (3514mb) cp4: import a .jp2 still and a JPEG 2000 MXF through Media › Import files… (the file
// dialog answered by MM_TEST_PICK_MEDIA), check both get a thumbnail in the media list, then place them side by side and check
// the Preview draws both (the preview proxies: browsers can't decode JPEG 2000). Fixtures are generated with vendor FFmpeg.
// Shots: planning/app/shots/j2k-import-media-1366x768.png, j2k-import-preview-1366x768.png (READ them).
// Run: node planning/app/checks/j2k-import.mjs   (after `npm run build`)
import path from 'node:path'
import os from 'node:os'
import { existsSync, mkdtempSync, readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'

const ff = path.join(process.cwd(), 'vendor', 'ffmpeg', 'ffmpeg.exe')
const scratch = mkdtempSync(path.join(os.tmpdir(), 'mm-j2k-import-'))
const still = path.join(scratch, 'still.jp2')
const reel = path.join(scratch, 'reel.mxf')
const results = []
const check = (name, pass, detail) => { results.push({ name, pass: !!pass }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '').slice(0, 600)) }
const gen = (args) => spawnSync(ff, ['-hide_banner', '-loglevel', 'error', '-y', ...args], { encoding: 'utf8' })
const g1 = gen(['-f', 'lavfi', '-i', 'testsrc2=size=640x480', '-frames:v', '1', '-c:v', 'jpeg2000', '-pred', 'dwt53', '-format', 'jp2', '-pix_fmt', 'gbrp12le', still])
const g2 = gen(['-f', 'lavfi', '-i', 'smptebars=size=640x360:rate=25', '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=48000', '-t', '3', '-c:v', 'jpeg2000', '-pred', 'dwt53', '-format', 'j2k', '-pix_fmt', 'gbrp10le', '-c:a', 'pcm_s24le', '-f', 'mxf', reel])
check('fixtures generated (.jp2 12-bit still, J2K 10-bit MXF with PCM)', g1.status === 0 && g2.status === 0 && existsSync(still) && existsSync(reel), (g1.stderr + g2.stderr).slice(-300))

const app = await startFresh({ port: 9495, env: { MM_TEST_WINDOW_SIZE: '1366x768', MM_TEST_PICK_MEDIA: `${still}|${reel}` } })
async function poll(body, timeout = 20000) { for (const end = Date.now() + timeout; Date.now() < end;) { const r = await app.ev(body).catch(() => null); if (r) return r; await wait(300) } return null }
const menu = async (top, item) => {
  await app.ev(`const b = [...document.querySelectorAll('button, [role="menuitem"]')].find((e) => (e.textContent || '').trim() === ${JSON.stringify(top)}); if (!b) throw new Error('no menu ${top}'); b.click(); await new Promise((r) => setTimeout(r, 400)); return true`)
  return app.ev(`const b = [...document.querySelectorAll('[role="menuitem"]')].find((e) => (e.textContent || '').trim().startsWith(${JSON.stringify(item)})); if (!b) return false; b.click(); await new Promise((r) => setTimeout(r, 800)); return true`)
}
try {
  const file = await app.makeProject({ name: 'j2k-import', resolution: '1280x720', fps: 25, sceneLength: 3, panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  await app.open(file)
  await wait(1200)
  check('Media › Import files… used', await menu('Media', 'Import files'))
  const media = await poll(`const m = window.__mmPreview.project.media; const a = m.find((x) => /still\\.jp2$/.test(x.path)), b = m.find((x) => /reel\\.mxf$/.test(x.path));
    return a && b ? [a, b].map((x) => ({ name: x.name, kind: x.kind, w: x.width, h: x.height, d: x.naturalDuration })) : null`, 30000)
  check('both imported: .jp2 as a photo 640x480, MXF as a 3 s video 640x360', media && media[0].kind === 'image' && media[0].w === 640 && media[0].h === 480 && media[1].kind === 'video' && media[1].w === 640 && media[1].h === 360 && Math.abs(media[1].d - 3) < 0.1, media)
  // Thumbnails: the media list's picture for each item has decoded (natural size > 0).
  const thumbs = await poll(`const out = {};
    for (const n of ['still.jp2', 'reel.mxf']) {
      const el = [...document.querySelectorAll('*')].filter((e) => e.children.length === 0 && (e.textContent || '').trim() === n)[0];
      let c = el; let img = null; for (let i = 0; i < 6 && c && !img; i++) { c = c.parentElement; img = c?.querySelector('img'); }
      out[n] = img ? { ok: img.complete && img.naturalWidth > 0, w: img.naturalWidth } : null;
    }
    return out['still.jp2']?.ok && out['reel.mxf']?.ok ? out : null`, 30000)
  check('media list shows a decoded thumbnail for the .jp2 and the MXF', !!thumbs, thumbs)
  await app.shot(path.join(shotsDir, 'j2k-import-media-1366x768.png'))
  // Preview: the two imported items side by side.
  const placed = await app.makeProject({ name: 'j2k-import-preview', resolution: '1280x720', fps: 25, sceneLength: 3, panels: [
    { rect: { x: 0, y: 0, w: 0.5, h: 1 }, media: still },
    { rect: { x: 0.5, y: 0, w: 0.5, h: 1 }, media: reel, mediaInfo: { kind: 'video', width: 640, height: 360, naturalDuration: 3 } }
  ] })
  await app.open(placed)
  await wait(1500)
  const frame = await app.previewFrame(1, path.join(shotsDir, 'j2k-import-preview-frame.png'))
  const px = await app.ev(`const e = window.__mmPreview; e.seek(1); await e.settled(15000); const c = e.canvas; const g = document.createElement('canvas'); g.width = c.width; g.height = c.height; const x = g.getContext('2d'); x.drawImage(c, 0, 0);
    const half = (x0) => { const d = x.getImageData(x0, 0, c.width / 2, c.height).data; let min = 255, max = 0; for (let i = 0; i < d.length; i += 4 * 97) { const v = (d[i] + d[i + 1] + d[i + 2]) / 3; if (v < min) min = v; if (v > max) max = v; } return { min: Math.round(min), max: Math.round(max) } };
    return { left: half(0), right: half(c.width / 2) }`, 30000)
  check('Preview draws the .jp2 (left) and the MXF (right): both halves have picture detail', px.left.max - px.left.min > 60 && px.right.max - px.right.min > 60, { ...px, frame })
  await app.shot(path.join(shotsDir, 'j2k-import-preview-1366x768.png'))
} catch (e) {
  check('script error', false, String(e?.stack ?? e))
} finally {
  await app.stop()
  console.log(JSON.stringify({ pass: results.every((r) => r.pass) }))
  process.exit(results.every((r) => r.pass) ? 0 : 1)
}
