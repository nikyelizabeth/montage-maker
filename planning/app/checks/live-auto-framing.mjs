// check: oneoff owner=LIVE-blur-frame-path-harness-shot retire-after=never
// Live Auto-framing with the face model installed (user-opt-in download path), synthetic face (hardware unverified).
// Real app, isolated data. Outputs: planning/app/shots/live-auto-framing-*.png, live-auto-framing-results.json.
import path from 'node:path'
import { writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'

const results = []
const info = {}
const check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '')) }

const app = await startFresh({ port: 9547, env: { MM_FLAG_LIVE_STUDIO: '1', MM_TEST_HOOKS: '1', MM_TEST_GALLERY: 'live', MM_TEST_WINDOW_SIZE: '1366x768' } })
const click = (sel) => app.ev(`const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return false; e.click(); await new Promise((x) => setTimeout(x, 200)); return true`)

// Synthetic face frame (w x h RGBA) with the face centred at fx (0..1). Defined in the page as window.__face.
const FACE_FN = `
window.__face = (w, h, fx) => {
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) { rgba[i*4] = 70; rgba[i*4+1] = 90; rgba[i*4+2] = 120; rgba[i*4+3] = 255; }
  const cx = fx * w, cy = h * 0.5, rx = h * 0.3, ry = h * 0.4;
  const put = (x, y, r, g, b) => { if (x < 0 || y < 0 || x >= w || y >= h) return; const o = (y*w + x) * 4; rgba[o]=r; rgba[o+1]=g; rgba[o+2]=b; };
  const disc = (ex, ey, erx, ery, r, g, b) => { for (let y = Math.floor(ey-ery); y <= ey+ery; y++) for (let x = Math.floor(ex-erx); x <= ex+erx; x++) { const dx=(x-ex)/erx, dy=(y-ey)/ery; if (dx*dx+dy*dy <= 1) put(x,y,r,g,b) } };
  disc(cx, h*1.0, rx*2.4, ry*0.9, 40, 60, 140);            // shoulders
  disc(cx, cy + ry*0.95, rx*0.45, ry*0.35, 205, 152, 120);  // neck
  disc(cx - rx*1.0, cy, rx*0.12, ry*0.2, 214, 160, 128);    // ears
  disc(cx + rx*1.0, cy, rx*0.12, ry*0.2, 214, 160, 128);
  // face with soft shading (lighter centre, darker rim) so it is not one flat colour
  for (let y = Math.floor(cy-ry); y <= cy+ry; y++) for (let x = Math.floor(cx-rx); x <= cx+rx; x++) { const dx=(x-cx)/rx, dy=(y-cy)/ry, d=dx*dx+dy*dy; if (d <= 1) { const k = 1.12 - 0.3*d; put(x, y, Math.min(255, 224*k), Math.min(255, 172*k), Math.min(255, 138*k)) } }
  disc(cx, cy - ry*0.85, rx*1.05, ry*0.35, 50, 35, 25);     // hair
  disc(cx - rx*0.42, cy - ry*0.12, rx*0.16, ry*0.07, 255, 255, 255);
  disc(cx + rx*0.42, cy - ry*0.12, rx*0.16, ry*0.07, 255, 255, 255);
  disc(cx - rx*0.42, cy - ry*0.12, rx*0.07, ry*0.07, 30, 20, 20);
  disc(cx + rx*0.42, cy - ry*0.12, rx*0.07, ry*0.07, 30, 20, 20);
  disc(cx - rx*0.42, cy - ry*0.3, rx*0.22, ry*0.04, 60, 40, 30);   // brows
  disc(cx + rx*0.42, cy - ry*0.3, rx*0.22, ry*0.04, 60, 40, 30);
  disc(cx, cy + ry*0.12, rx*0.08, ry*0.12, 190, 130, 105);  // nose
  disc(cx, cy + ry*0.5, rx*0.3, ry*0.07, 150, 50, 60);      // mouth
  return rgba;
};
return true`

try {
  let ok = false
  for (const end = Date.now() + 15000; Date.now() < end && !ok;) { ok = await app.ev(`return !!document.querySelector('[data-testid="live-workspace"]')`).catch(() => false); if (!ok) await wait(300) }
  check('live workspace renders', ok)
  await app.ev(FACE_FN)
  check('add scene', await click('[data-testid="live-add-scene"]'))
  await app.ev(`window.__mmLiveAddSource('camera', 'Synthetic face'); await new Promise((x) => setTimeout(x, 200)); return true`)
  const sourceId = await app.ev(`const el = document.querySelector('[data-testid^="live-source-"]'); return el?.getAttribute('data-testid')?.replace(/^live-source-/, '') ?? null`)
  check('camera source present', typeof sourceId === 'string' && sourceId.length > 0, sourceId)
  await app.ev(`const row = document.querySelector('[data-testid^="live-source-"]'); const b = [...(row?.querySelectorAll('button') ?? [])]; b[0]?.click(); await new Promise((x) => setTimeout(x, 150)); b.find((x) => /add to scene/i.test(x.textContent || ''))?.click(); await new Promise((x) => setTimeout(x, 150)); return true`)

  // Enable Auto-framing through the real checkbox.
  const enabled = await app.ev(`
    const lab = [...document.querySelectorAll('label')].find((l) => /auto-framing/i.test(l.textContent || ''));
    const inp = lab ? document.getElementById(lab.htmlFor) : null;
    if (!inp) return false;
    if (!inp.checked) inp.click();
    await new Promise((x) => setTimeout(x, 300));
    return true`)
  check('auto-framing enabled in UI', enabled)

  // Missing-model state first: honest notice + download button.
  const missingShot = path.join(shotsDir, 'live-auto-framing-missing-model-1366x768.png')
  const needsModel = await app.ev(`return !!document.querySelector('[data-testid="live-download-face-model"]')`)
  info.modelMissingAtStart = needsModel
  if (needsModel) { await app.shot(missingShot); check('missing-model shot (download button visible)', true) }

  // User opt-in download.
  if (needsModel) {
    await click('[data-testid="live-download-face-model"]')
    let installed = false
    for (const end = Date.now() + 180000; Date.now() < end && !installed;) {
      installed = await app.ev(`return !document.querySelector('[data-testid="live-download-face-model"]')`).catch(() => false)
      if (!installed) await wait(1500)
    }
    info.downloadCompleted = installed
    if (!installed) {
      const msg = await app.ev(`return document.querySelector('[role=alert]')?.textContent ?? null`).catch(() => null)
      check('face model download (needs owner if network/pins unavailable)', false, msg)
      writeFileSync(path.join(shotsDir, 'live-auto-framing-results.json'), JSON.stringify({ results, info, note: 'needs owner: model download unavailable; hardware unverified' }, null, 2))
      throw new Error('model download did not complete')
    }
    check('face model installed via opt-in download', true)
  }

  // Follow the subject: face at left, then at right. Compare skin-pixel centroid on the preview canvas.
  const centroid = `
    const c = document.querySelector('[data-testid="live-preview-canvas"]');
    const g = c.getContext('2d'); const d = g.getImageData(0, 0, c.width, c.height).data;
    let n = 0, sx = 0;
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) { const o = (y*c.width+x)*4; if (Math.abs(d[o]-224) < 14 && Math.abs(d[o+1]-172) < 14 && Math.abs(d[o+2]-138) < 14) { n++; sx += x } }
    return { n, cx: n ? sx / n / c.width : null, w: c.width }`
  const run = async (fx, frames) => {
    await app.ev(`window.__fx = ${fx}; return true`)
    for (let i = 0; i < frames; i++) {
      await app.ev(`window.__mmLiveSetFrames([{ sourceId: ${JSON.stringify(sourceId)}, rgba: window.__face(640, 360, window.__fx), width: 640, height: 360 }]); await new Promise((x) => setTimeout(x, 220)); return true`)
    }
    return app.ev(centroid)
  }
  // Probe the worker directly: does it find the synthetic face?
  const probe = await app.ev(`
    const out = [];
    for (let i = 0; i < 6; i++) { out.push(await window.api.live.track({ rgba: window.__face(320, 180, 0.25), w: 320, h: 180 })); await new Promise((x) => setTimeout(x, 300)); }
    return out`)
  info.probe = probe
  console.log('probe', JSON.stringify(probe))
  const left = await run(0.25, 40)
  await app.shot(path.join(shotsDir, 'live-auto-framing-follow-left-1366x768.png'))
  const right = await run(0.75, 60)
  await app.shot(path.join(shotsDir, 'live-auto-framing-follow-right-1366x768.png'))
  info.followLeft = left
  info.followRight = right
  check('subject visible on canvas for both positions', left.n > 50 && right.n > 50, { left, right })
  check('window moved: face centroid is nearer centre than raw 0.25/0.75', left.cx !== null && right.cx !== null && Math.abs(left.cx - 0.5) < 0.25 - 0.02 && Math.abs(right.cx - 0.5) < 0.25 - 0.02, { left: left.cx, right: right.cx })

  // Checkpoint 2: 30 s at 5 Hz through the real worker.
  await app.ev(`window.__ms = []; window.__hits = 0; window.__t0 = performance.now(); return true`)
  for (let chunk = 0; chunk < 30; chunk++) {
    await app.ev(`
      for (let k = 0; k < 5; k++) {
        const i = ${chunk} * 5 + k;
        const w = 320, h = 180;
        const rgba = window.__face(w, h, 0.3 + 0.4 * ((i % 30) / 30));
        const s = performance.now();
        const r = await window.api.live.track({ rgba, w, h });
        window.__ms.push(performance.now() - s); if (r) window.__hits++;
        const wt = Math.max(0, (i + 1) * 200 - (performance.now() - window.__t0)); await new Promise((x) => setTimeout(x, wt));
      }
      return true`)
  }
  const tim = await app.ev(`
    const ms = [...window.__ms].sort((a, b) => a - b);
    return { n: ms.length, hits: window.__hits, p50: ms[Math.floor(ms.length*0.5)], p95: ms[Math.floor(ms.length*0.95)], max: ms[ms.length-1], mean: ms.reduce((a, b) => a + b, 0) / ms.length, elapsedS: (performance.now() - window.__t0) / 1000 }`)
  info.trackerTiming = tim
  info.callMsSeries = await app.ev(`return window.__ms.map((v) => Math.round(v))`)
  console.log('callMsSeries', JSON.stringify(info.callMsSeries))
  let rss = null
  try {
    rss = execFileSync('powershell', ['-NoProfile', '-Command', "Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -match 'utility' -and $_.CommandLine -match 'live tracking' } | ForEach-Object { [math]::Round($_.WorkingSetSize/1MB) }"], { encoding: 'utf8' }).trim()
  } catch (e) { rss = `unavailable: ${e.message}` }
  info.trackerWorkerWorkingSetMb = rss
  check('tracker timing measured (no threshold)', tim && tim.n === 150, tim)
  check('tracker worker working set recorded', rss !== null, rss)
  writeFileSync(path.join(shotsDir, 'live-auto-framing-results.json'), JSON.stringify({ results, info, note: 'synthetic face; hardware unverified' }, null, 2))
} finally {
  await app.stop()
}
process.exit(results.every((r) => r.pass) ? 0 : 1)
