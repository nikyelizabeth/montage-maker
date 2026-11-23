// check: regression owner=3D-UI retire-after=never
// 3D layer in the Layers inspector: viewport paints, keyboard orbit + wheel dolly store one undoable change each,
// Ctrl-free undo (toolbar) restores the camera; shots of the viewport + Camera/Lights sections in all 7 themes.
//   powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/3d-ui.mjs 1366x768
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { startFresh, wait, shotsDir as SHOTS } from './lib/fresh.mjs'

const size = /^\d+x\d+$/.test(process.argv[2] ?? '') ? process.argv[2] : '1366x768'
const THEMES = [
  { id: 'mirage', skin: 'mirage', theme: 'dark' },
  { id: 'studio', skin: 'studio', theme: 'dark' },
  { id: 'hardware', skin: 'hardware', theme: 'dark' },
  { id: 'light', skin: 'mirage', theme: 'light' },
  { id: 'gray', skin: 'gray', theme: 'dark' },
  { id: 'pink', skin: 'pink', theme: 'dark' },
  { id: 'hc', skin: 'mirage', theme: 'dark', contrast: 'high' }
]

const root = path.join(tmpdir(), `mm-3d-ui-${Date.now()}`)
const gen = spawnSync('npm run fixture:demo -- --kind video --out "' + root + '"', { shell: true, cwd: process.cwd(), encoding: 'utf8', maxBuffer: 1 << 24 })
if (gen.status !== 0) {
  console.log('FAIL fixture:demo', gen.stderr)
  process.exit(1)
}
const project = path.join(root, 'projects', 'Demo Video.montage.json')
if (!existsSync(project)) {
  console.log('FAIL missing project', project)
  process.exit(1)
}

// A unit cube (12 triangles) with a red metal-ish material, a sun and a point light.
const P = [-0.5, -0.5, -0.5, 0.5, -0.5, -0.5, 0.5, 0.5, -0.5, -0.5, 0.5, -0.5, -0.5, -0.5, 0.5, 0.5, -0.5, 0.5, 0.5, 0.5, 0.5, -0.5, 0.5, 0.5]
const I = [0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 3, 7, 6, 3, 6, 2, 0, 4, 7, 0, 7, 3, 1, 2, 6, 1, 6, 5]
const id = () => ({ position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] })
const scene = {
  layers: [{ id: 'cube', name: 'Cube', meshId: 'm', transform: { ...id(), rotation: [15, 25, 0] }, material: { baseColor: [0.8, 0.12, 0.1, 1], metallic: 0.2, roughness: 0.4, emissive: [0, 0, 0], occlusion: 1, alphaMode: 'opaque', alphaCutoff: 0.5, doubleSided: false } }],
  meshes: { m: { positions: P, indices: I } },
  camera: { transform: { position: [0, 0, 4], rotation: [0, 0, 0], scale: [1, 1, 1] }, fovDeg: 50, sensorHeightMm: 24, near: 0.1, far: 100 },
  lights: [
    { id: 'sun', kind: 'parallel', color: [1, 1, 1], intensity: Math.PI, transform: { ...id(), rotation: [-40, 30, 0] }, range: 0, spotAngleDeg: 45, spotBlend: 0.2, castShadow: false },
    { id: 'fill', kind: 'point', color: [0.4, 0.5, 1], intensity: 15, transform: { ...id(), position: [-2, 1, 3] }, range: 0, spotAngleDeg: 45, spotBlend: 0.2, castShadow: false }
  ]
}
const doc = JSON.parse(readFileSync(project, 'utf8'))
doc.arrangement.layers = [...(doc.arrangement.layers ?? []), { id: 'l3d', name: 'Cube model', threeD: scene, target: 'frame', start: 0, duration: 5, x: 0, y: 0, w: 1, h: 1 }]
writeFileSync(project, JSON.stringify(doc))

const app = await startFresh({ port: 9494, data: path.join(root, 'profile'), env: { MM_TEST_WINDOW_SIZE: size } })
let fails = 0
const check = (name, ok, extra) => {
  console.log(ok ? 'PASS' : 'FAIL', name, extra === undefined ? '' : JSON.stringify(extra))
  if (!ok) fails++
}
const HELPERS = `
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const clk = (e) => { for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) e?.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })); };
const q = (id) => document.querySelector('[data-testid="' + id + '"]');
const cam = () => window.__mmPreview.project.arrangement.layers.find((l) => l.id === 'l3d').threeD.camera.transform.position.map((v) => Math.round(v * 1000) / 1000);
`

try {
  await wait(1200)
  await app.open(project)
  await wait(1500)
  const prep = await app.ev(`${HELPERS}
const adv = [...document.querySelectorAll('button')].find((b) => /^Advanced$/.test(b.textContent.trim()));
if (adv) { clk(adv); await sleep(700); }
window.dispatchEvent(new CustomEvent('mm:inspector-show', { detail: { id: 'layers', handled: false } }));
await sleep(800);
for (const s of document.querySelectorAll('.section.closed .section-toggle')) s.click();
await sleep(400);
const name = [...document.querySelectorAll('.layer-name')].find((n) => /Cube model/.test(n.textContent));
clk(name?.closest('li'));
await sleep(900);
const stage = document.querySelector('.scene3d-stage');
stage?.scrollIntoView({ block: 'center' });
await sleep(500);
const c = document.querySelector('.scene3d-canvas');
let painted = 0;
if (c) { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; const bg = [d[0], d[1], d[2]]; for (let i = 0; i < d.length; i += 4) if (d[i] !== bg[0] || d[i + 1] !== bg[1] || d[i + 2] !== bg[2]) painted++; }
return { hasPanel: !!q('scene3d-panel'), hasStage: !!stage, painted, cam: cam(), label: stage?.getAttribute('aria-label'), names: [...document.querySelectorAll('.layer-name')].map((n) => n.textContent), hasLayersSec: !!document.querySelector('[data-section="layers"]'), insp: !!document.querySelector('.layer-inspector'), empty: !!q('scene3d-empty'), err: document.querySelector('.ui-notice')?.textContent?.slice(0, 120) };
`)
  check('3D layer shows the viewport and the cube is drawn', prep?.hasPanel && prep?.hasStage && prep?.painted > 200, prep)

  const orbit = await app.ev(`${HELPERS}
const before = cam();
const stage = document.querySelector('.scene3d-stage');
stage.focus();
stage.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
await sleep(500);
const after = cam();
const dist = (p) => Math.hypot(...p);
return { before, after, d0: dist(before), d1: dist(after) };
`)
  check('arrow key orbits: position changes, distance kept', JSON.stringify(orbit?.before) !== JSON.stringify(orbit?.after) && Math.abs(orbit?.d0 - orbit?.d1) < 0.01, orbit)

  const dolly = await app.ev(`${HELPERS}
const before = Math.hypot(...cam());
document.querySelector('.scene3d-stage').dispatchEvent(new WheelEvent('wheel', { deltaY: -100, bubbles: true, cancelable: true }));
await sleep(500);
return { before, after: Math.hypot(...cam()) };
`)
  check('wheel dolly moves the camera closer', dolly?.after < dolly?.before, dolly)

  const undo = await app.ev(`${HELPERS}
const u = document.querySelector('button[title^="Undo"]');
for (let i = 0; i < 4 && u && !u.disabled; i++) { u.click(); await sleep(350); }
return { cam: cam() };
`)
  check('undo restores the starting camera', JSON.stringify(undo?.cam) === JSON.stringify([0, 0, 4]), undo)

  for (const t of THEMES) {
    await app.ev(`
const r = document.documentElement;
r.dataset.skin = ${JSON.stringify(t.skin)};
r.dataset.theme = ${JSON.stringify(t.theme)};
${t.contrast ? `r.dataset.contrast = 'high'` : 'delete r.dataset.contrast'};
window.dispatchEvent(new Event('mm-appearance'));
await new Promise((x) => setTimeout(x, 600));
// Evidence framing only (the Properties pane is ~290px tall at 1366x768): grow it, shrink the timeline, scroll to the viewport.
const body = document.querySelector('.inspector-body');
const right = body?.closest('.region.right');
const bottom = document.querySelector('.region.bottom');
const grow = (el, p) => { if (el) for (const [k, v] of Object.entries(p)) el.style[k] = v; };
grow(bottom, { flex: '0 0 90px', minHeight: '80px', maxHeight: '100px', height: '90px' });
grow(right, { flex: '1 1 auto', minHeight: '560px', maxHeight: 'none', height: '600px', zIndex: '5' });
grow(right?.querySelector('.region-body'), { flex: '1 1 auto', minHeight: '520px', maxHeight: 'none', height: '540px', overflow: 'auto' });
grow(body?.closest('.inspector'), { flex: '1 1 auto', minHeight: '500px', maxHeight: 'none', height: '520px' });
grow(body, { flex: '1 1 auto', minHeight: '460px', maxHeight: 'none', height: '480px' });
await new Promise((x) => setTimeout(x, 400));
const st = document.querySelector('.scene3d-stage');
if (st && body) { body.scrollTop += st.getBoundingClientRect().top - body.getBoundingClientRect().top - 6; }
await new Promise((x) => setTimeout(x, 300));
return true;
`)
    const file = path.join(SHOTS, `3d-ui-${t.id}-${size}.png`)
    await app.shot(file)
    console.log('SHOT', file)
  }
} catch (e) {
  console.log('FAIL exception', e?.message ?? e)
  fails++
} finally {
  await app.close?.()
}
console.log(fails ? `FAILED ${fails}` : 'ALL PASS')
process.exit(fails ? 1 : 0)
