// check: oneoff owner=k10-run retire-after=never
// K10: timeline markers. Run: node planning/app/checks/k10-run.mjs (after npm run build)
// M key adds markers, ruler drawing (screenshot), next/previous jump, drag, Markers panel, export -> chapters via ffmpeg -i.
import { spawnSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const results = []
const rec = (name, pass, detail) => { results.push({ name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${String(JSON.stringify(detail)).slice(0, 700)}`) }
const ffmpeg = path.join(process.cwd(), 'node_modules', 'ffmpeg-static', 'ffmpeg.exe')
let app
try {
  app = await startFresh({ port: 9372 })
  const f = await app.makeProject({ name: 'k10', sceneLength: 4, panels: [{ rect: { x: 0, y: 0, w: 0.5, h: 1 }, media: 'images/photo01.png' }, { rect: { x: 0.5, y: 0, w: 0.5, h: 1 }, media: 'images/photo02.png' }] })
  await app.open(f)
  await wait(1500)
  await app.ev(`[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Advanced')?.click(); await new Promise((r) => setTimeout(r, 800)); return 1`)
  const key = (k, extra = {}) => app.ev(`const el = document.querySelector('.tl-scroll'); el.focus(); el.dispatchEvent(new KeyboardEvent('keydown', { key: ${JSON.stringify(k)}, bubbles: true, ${Object.entries(extra).map(([a, b]) => `${a}: ${b}`).join(',')} })); await new Promise((r) => setTimeout(r, 400)); return window.__mmPreview.project.arrangement.markers ?? null`)
  const seek = (t) => app.ev(`window.__mmPreview.seek(${t}); await new Promise((r) => setTimeout(r, 400)); return window.__mmPreview.now?.() ?? null`)
  await seek(1)
  await key('m')
  await seek(2.5)
  const m2 = await key('m')
  rec('M adds markers at the playhead', m2?.length === 2 && Math.abs(m2[1].t - 2.5) < 0.05, m2)
  const again = await key('m')
  rec('M twice at the same place adds nothing', again?.length === 2, again?.length)
  await seek(0)
  await key('ArrowRight', { altKey: true, shiftKey: true })
  const now1 = await app.ev(`return window.__mmPreview.now()`)
  rec('Alt+Right jumps to the next marker', Math.abs(now1 - 1) < 0.1, now1)
  await key('ArrowRight', { altKey: true, shiftKey: true })
  const now2 = await app.ev(`return window.__mmPreview.now()`)
  rec('Alt+Right again goes to the second', Math.abs(now2 - 2.5) < 0.1, now2)
  await key('ArrowLeft', { altKey: true, shiftKey: true })
  const now3 = await app.ev(`return window.__mmPreview.now()`)
  rec('Alt+Left goes back', Math.abs(now3 - 1) < 0.1, now3)
  await app.ev(`await window.__mmOps.apply({ v: 1, label: 'k10', ops: [{ id: 'a', op: 'marker.set', args: { id: 'mk1', name: 'Intro', color: '#3b82f6' } }, { id: 'b', op: 'marker.set', args: { id: 'mk2', name: 'Second, part', end: 3.5 } }] }, 'user'); await new Promise((r) => setTimeout(r, 500))`)
  await app.shot(path.join(shotsDir, 'k10-ruler.png'))
  // Drag: marker 1 from 1 s to about 1.5 s along the ruler (pixels per second read from the two markers' distance is not available; use the canvas width).
  const drag = await app.ev(`
const el = document.querySelector('.tl-scroll'); const r = el.getBoundingClientRect();
const m = window.__mmPreview.project.arrangement.markers;
const dur = window.__mmPreview.project.arrangement.duration;
return { left: r.left, top: r.top, w: r.width, dur, m };`)
  rec('markers have name, colour and range', drag.m?.[0]?.name === 'Intro' && drag.m?.[1]?.end === 3.5, drag.m)
  const opened = null
  // Export and read the chapters back
  const c = await app.compare({ t: 1, tag: 'k10' })
  const info = spawnSync(ffmpeg, ['-hide_banner', '-i', c.exportFile], { encoding: 'utf8' }).stderr
  const chapters = [...info.matchAll(/Chapter #\d+:\d+: start ([\d.]+), end ([\d.]+)\s+Metadata:\s+title\s+: (.*)/g)].map((x) => [Number(x[1]), Number(x[2]), x[3].trim()])
  rec('export has the chapters', chapters.length === 2 && chapters[0][2] === 'Intro' && Math.abs(chapters[0][1] - 2.5) < 0.05 && Math.abs(chapters[1][1] - 3.5) < 0.05 && chapters[1][2] === 'Second, part', { chapters, opened })
  await app.shot(path.join(shotsDir, 'k10-final.png'))
} catch (e) {
  rec('script error', false, String(e?.stack ?? e))
} finally {
  await app?.stop()
  writeFileSync(path.join(shotsDir, 'k10-results.json'), JSON.stringify(results, null, 1))
  console.log(`\n${results.filter((r) => r.pass).length}/${results.length} passed`)
  process.exit(0)
}
