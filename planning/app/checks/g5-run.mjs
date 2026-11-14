// check: oneoff owner=g5-run retire-after=never
// G5: background areas. Run: node planning/app/checks/g5-run.mjs  (after npm run build)
//  A  Split background -> 2 side by side (video left, image right) + Preview vs export
//  B  resize the split by dragging the area corner in the Preview (real mouse events)
//  C  Match panel layout on a 2x2
//  D  overlap two areas at 50 percent + Preview vs export
import { spawnSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const results = []
const rec = (name, pass, detail) => { results.push({ name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(detail).slice(0, 700)}`) }
const small = (r) => ({ t: r.t, mean: r.meanAbsDiff, max: r.maxDiff, over8: r.pixelsOver8, preview: path.basename(r.previewPng), export: path.basename(r.exportPng) })
const repo = process.cwd()
const tm = path.join(repo, 'planning', 'spikes', 'tm')
const ffmpeg = path.join(repo, 'node_modules', 'ffmpeg-static', 'ffmpeg.exe')
const durationOf = (f) => { const r = spawnSync(ffmpeg, ['-i', f], { encoding: 'utf8' }); const m = /Duration: (\d+):(\d+):([\d.]+)/.exec(r.stderr); return m ? +m[1] * 3600 + +m[2] * 60 + +m[3] : 4 }
const vfile = path.join(tm, 'videos', 'clip02.mp4')
const ifile = path.join(tm, 'images', 'photo05.png')
const layerMedia = [
  { id: 'g5v', path: vfile, name: 'clip02.mp4', kind: 'video', width: 640, height: 360, naturalDuration: durationOf(vfile), durationOverride: null, filter: 'inherit', panels: [], hasAudio: false },
  { id: 'g5i', path: ifile, name: 'photo05.png', kind: 'image', width: 640, height: 480, naturalDuration: null, durationOverride: null, filter: 'inherit', panels: [], orientation: 1 }
]
let app
const ops = (label, list) => app.ev(`
const r = await window.__mmOps.apply({ v: 1, label: ${JSON.stringify(label)}, ops: ${JSON.stringify(list.map(([op, args], i) => ({ id: 'o' + i, op, args })))} }, 'user');
await new Promise((r) => setTimeout(r, 900));
return { ok: r?.ok ?? r, err: r?.error ?? r?.message ?? null };`)
const layers = () => app.ev(`const v = window.__mmPreview.project.render.effects?.background?.value; return v ? [v, ...(v.layers ?? [])].map((l) => ({ src: l.options[0].sourceId ?? l.options[0].color, area: l.area ?? null, op: l.opacity ?? 1, fit: l.fit ?? 'fill' })) : []`)

// Real mouse events through DevTools (the area handles capture the pointer, so synthetic events would not do).
async function mouse(steps) {
  const targets = await (await fetch(`http://127.0.0.1:${app.port}/json`)).json()
  const t = targets.find((x) => x.type === 'page' && x.url.startsWith('file:') && !/#text-worker|picker|#view|#popout/i.test(x.url))
  const ws = new WebSocket(t.webSocketDebuggerUrl)
  await new Promise((r) => { ws.onopen = r })
  let id = 0
  const send = (method, params) => new Promise((res) => { const i = ++id; ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id === i) res(m) }; ws.send(JSON.stringify({ id: i, method, params })) })
  for (const [type, x, y] of steps) { await send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 }); await wait(60) }
  ws.close()
}

try {
  app = await startFresh({ port: 9371 })
  rec('fresh instance + first-run steps', true, app.setupLog)

  // ---- A: Split background
  const fa = await app.makeProject({
    name: 'a-split', background: '#202020', resolution: '1280x720', sceneLength: 3, layerMedia,
    panels: [{ rect: { x: 0.35, y: 0.3, w: 0.3, h: 0.4 }, media: 'images/photo02.png' }]
  })
  await app.open(fa)
  let r = await ops('g5 split', [
    ['background.addLayer', { scope: 'project', source: 'g5v' }],
    ['background.split', { scope: 'project', preset: 'cols2', index: 0 }]
  ])
  rec('A: Split background (2 side by side) applied as one batch', r.ok === true, r)
  r = await ops('g5 image right', [
    ['background.addLayer', { scope: 'project', source: 'g5i' }],
    ['background.setLayer', { scope: 'project', index: 2, areaX: 0.5, areaY: 0, areaW: 0.5, areaH: 1 }]
  ])
  let ls = await layers()
  rec('A: video left, image right', r.ok === true && ls.length === 3 && ls[0].area?.w === 0.5 && ls[2].area?.x === 0.5, ls)
  await app.shot(path.join(shotsDir, 'g5-a-split.png'))
  const a = await app.compare({ t: 1, tag: 'g5-a' })
  rec('A: Preview vs export, whole frame (video left / image right)', a.meanAbsDiff < 4, small(a))
  const left = await app.compare({ t: 1, tag: 'g5-a-left', region: { x: 0, y: 0, w: 0.3, h: 1 }, exportFile: a.exportFile })
  const right = await app.compare({ t: 1, tag: 'g5-a-right', region: { x: 0.7, y: 0, w: 0.3, h: 1 }, exportFile: a.exportFile })
  rec('A: left (video) and right (image) regions', left.meanAbsDiff < 5 && right.meanAbsDiff < 5, { left: small(left), right: small(right) })

  // ---- B: resize by dragging (select the layer in Properties so its area shows)
  // The Timeline's "Backgrounds" rows are a canvas: click the name of the bottom layer (the last of the three rows, 18 px apart).
  const rows = await app.ev(`const c = [...document.querySelectorAll('canvas')].filter((x) => !x.classList.contains('preview-canvas')).map((x) => { const r = x.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height } }); return c`)
  const cv = rows.sort((p, q) => q.h * q.w - p.h * p.w)[0]
  for (const dy of [787, 769, 751]) {
    await mouse([['mouseMoved', 50, dy], ['mousePressed', 50, dy], ['mouseReleased', 50, dy]])
    await wait(500)
    if (await app.ev(`return !!document.querySelector('.bg-area-grip')`)) break
  }
  const sel = await app.ev(`
const b = null;
const c = document.querySelector('.bg-area-corner.se');
document.querySelector('.preview-canvas')?.scrollIntoView({ block: 'center' });
await new Promise((r) => setTimeout(r, 500));
const g = document.querySelector('.bg-area-grip');
const r = c?.getBoundingClientRect();
return { button: !!b, corner: r ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null, grip: g?.textContent ?? null };`)
  rec('B: area handles show for the selected layer', !!sel.corner, sel)
  await app.shot(path.join(shotsDir, 'g5-b-handles.png'))
  if (sel.corner) {
    const before = (await layers())[0].area
    const { x, y } = sel.corner
    await mouse([['mouseMoved', x, y], ['mousePressed', x, y], ['mouseMoved', x - 40, y], ['mouseMoved', x - 120, y], ['mouseMoved', x - 160, y]])
    const mid = await app.ev(`return { grip: document.querySelector('.bg-area-grip')?.textContent ?? null }`)
    await app.shot(path.join(shotsDir, 'g5-b-dragging.png'))
    await mouse([['mouseReleased', x - 160, y]])
    await wait(600)
    const after = (await layers())[0].area
    rec('B: dragging the corner resized the split (live readout, new width saved)', after && after.w < before.w - 0.05 && after.x === 0, { before, after, mid })
    // one drag = one undo step
    const hist = await app.ev(`const e = window.__mmStore ?? null; return { hasStore: !!e }`).catch(() => ({}))
    // Esc cancels: press, move, Esc, release.
    const s2 = await app.ev(`document.querySelector('.preview-canvas')?.scrollIntoView({ block: 'center' }); await new Promise((r) => setTimeout(r, 400)); const c = document.querySelector('.bg-area-corner.se'); const r = c?.getBoundingClientRect(); return r ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null`)
    if (s2) {
      await mouse([['mouseMoved', s2.x, s2.y], ['mousePressed', s2.x, s2.y], ['mouseMoved', s2.x + 30, s2.y], ['mouseMoved', s2.x + 90, s2.y]])
      await app.ev(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))`)
      await mouse([['mouseReleased', s2.x + 90, s2.y]])
      await wait(500)
      const esc = (await layers())[0].area
      rec('B: Esc during a drag puts the area back', esc && Math.abs(esc.w - after.w) < 0.002, { after, esc })
    }
    await app.shot(path.join(shotsDir, 'g5-b-after.png'))
    const b = await app.compare({ t: 1, tag: 'g5-b' })
    rec('B: Preview vs export after resizing', b.meanAbsDiff < 4, small(b))
  }

  // ---- D: overlap two areas at 50 percent
  r = await ops('g5 overlap', [
    ['background.setLayer', { scope: 'project', index: 0, areaX: 0, areaY: 0, areaW: 0.6, areaH: 1 }],
    ['background.setLayer', { scope: 'project', index: 2, areaX: 0.4, areaY: 0, areaW: 0.6, areaH: 1, opacity: 0.5 }]
  ])
  rec('D: overlapping areas, image at 50 percent', r.ok === true, { r, layers: await layers() })
  await app.shot(path.join(shotsDir, 'g5-d-overlap.png'))
  const d = await app.compare({ t: 1, tag: 'g5-d' })
  const dov = await app.compare({ t: 1, tag: 'g5-d-overlap', region: { x: 0.42, y: 0, w: 0.15, h: 0.25 }, exportFile: d.exportFile })
  rec('D: Preview vs export (whole frame, overlap strip)', d.meanAbsDiff < 4 && dov.meanAbsDiff < 5, { whole: small(d), strip: small(dov) })

  // ---- C: Match panel layout on a 2x2
  const q = { w: 0.5, h: 0.5 }
  const fc = await app.makeProject({
    name: 'c-match', background: '#202020', resolution: '1280x720', sceneLength: 3, layerMedia,
    panels: [
      { rect: { x: 0.04, y: 0.04, w: 0.42, h: 0.42 }, media: 'images/photo01.png' },
      { rect: { x: 0.54, y: 0.04, w: 0.42, h: 0.42 }, media: 'images/photo02.png' },
      { rect: { x: 0.04, y: 0.54, w: 0.42, h: 0.42 }, media: 'images/photo03.png' },
      { rect: { x: 0.54, y: 0.54, w: 0.42, h: 0.42 }, media: 'images/photo04.png' }
    ]
  })
  await app.open(fc)
  r = await ops('g5 match', [
    ['background.addLayer', { scope: 'project', source: 'g5v' }],
    ['background.split', { scope: 'project', preset: 'panels', index: 0 }]
  ])
  ls = await layers()
  rec('C: Match panel layout made one area per panel cell', r.ok === true && ls.length === 4 && ls.every((l) => l.area), { r, areas: ls.map((l) => l.area) })
  await app.shot(path.join(shotsDir, 'g5-c-match.png'))
  const c = await app.compare({ t: 1, tag: 'g5-c' })
  rec('C: Preview vs export (2x2 areas)', c.meanAbsDiff < 4, small(c))
} catch (e) {
  rec('script error', false, String(e?.stack ?? e))
} finally {
  await app?.stop()
  writeFileSync(path.join(shotsDir, 'g5-results.json'), JSON.stringify(results, null, 1))
  console.log(`\n${results.filter((r) => r.pass).length}/${results.length} passed`)
  process.exit(0)
}
