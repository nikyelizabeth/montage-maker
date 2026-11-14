// check: oneoff owner=k1d-align retire-after=never
// K1d diagnosis: which export frame (offset in frames) best matches the Preview frame? Run: node planning/app/checks/k1d-align.mjs
import { spawnSync } from 'node:child_process'
import path from 'node:path'
import { shotsDir, startFresh } from './lib/fresh.mjs'

const ffmpeg = path.join(process.cwd(), 'node_modules', 'ffmpeg-static', 'ffmpeg.exe')
const raw = (png) => spawnSync(ffmpeg, ['-v', 'error', '-i', png, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 1 << 28 }).stdout
let app
try {
  app = await startFresh({ port: 9371 })
  const file = await app.makeProject({ name: 'k1d-al', sceneLength: 3, background: '#2a6f4f', panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  await app.open(file)
  const only = process.argv[2] ?? 'all'
  const all = [['x', 0, 0], ['x', 3, 0.15], ['y', 0, 0], ['y', 3, -0.1], ['scale', 0, 1], ['scale', 3, 0.6], ['rotation', 0, 0], ['rotation', 3, 20], ['opacity', 0, 1], ['opacity', 3, 0.7], ['cropX', 0, 0], ['cropX', 3, 0.1], ['cropW', 0, 1], ['cropW', 3, 0.8]]
  const keys = only === 'all' ? all : all.filter((k) => k[0] === only || (only === 'crop' && k[0].startsWith('crop')))
  const add = await app.ev(`
const sc = window.__mmPreview.project.arrangement.scenes[0]; const pn = sc.panels[0];
const ops = ${JSON.stringify(keys)}.map(([prop, t, value], i) => ({ id: 'k' + i, op: 'keyframe.add', args: { kind: 'clip', scene: sc.id, panel: pn.id, id: pn.clips[0].id, prop, t, value, easing: 'linear' } }));
const r = await window.__mmOps.apply({ v: 1, label: 'k', ops }, 'user'); await new Promise((r) => setTimeout(r, 800));
return { ok: r?.ok ?? r, fps: window.__mmPreview.project.render.fps };`)
  const fps = add.fps
  const k = 42
  const pp = path.join(shotsDir, 'k1d-al-preview.png')
  await app.previewFrame((k + 0.5) / fps, pp)
  const exp = await app.exportClip('k1d-al')
  const a = raw(pp)
  const out = []
  for (let d = -4; d <= 4; d++) {
    const ep = path.join(shotsDir, `k1d-al-exp${d}.png`)
    app.frameFromFile(exp, (k + d + 0.5) / fps, ep)
    const b = raw(ep)
    let s = 0
    for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i])
    out.push({ d, mean: +(s / a.length).toFixed(3) })
  }
  console.log(JSON.stringify({ fps, out }))
  const b0 = raw(path.join(shotsDir, 'k1d-al-exp0.png'))
  const W = 1280, H = a.length / 3 / W
  const grid = []
  for (let gy = 0; gy < 4; gy++) {
    const row = []
    for (let gx = 0; gx < 8; gx++) {
      let s = 0, n = 0
      for (let y = (gy * H) / 4; y < ((gy + 1) * H) / 4; y++) for (let x = gx * 160; x < (gx + 1) * 160; x++) for (let c = 0; c < 3; c++) { s += Math.abs(a[(y * W + x) * 3 + c] - b0[(y * W + x) * 3 + c]); n++ }
      row.push(+(s / n).toFixed(1))
    }
    grid.push(row.join(' '))
  }
  console.log(grid.join('\n'))
  const at = (buf, x, y) => [0, 1, 2].map((c) => buf[(y * W + x) * 3 + c])
  console.log(JSON.stringify({ barPreview: at(a, 20, 300), barExport: at(b0, 20, 300), picPreview: at(a, 640, 360), picExport: at(b0, 640, 360) }))
} catch (e) {
  console.log('ERR', String(e?.stack ?? e))
} finally {
  await app?.stop()
  process.exit(0)
}
