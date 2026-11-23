// check: regression owner=NODE-comp retire-after=never
// Node view in the Layers inspector: graph renders, a node can be selected and disabled (one undoable layer change),
// adding a loose Solid + Merge shows the node-only badge, Back to layers clears it; shots in all 7 themes.
//   powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/nodecomp-ui.mjs 1366x768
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

const root = path.join(tmpdir(), `mm-nodecomp-ui-${Date.now()}`)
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

// Two plain media overlays (frame-scoped) so the stack maps to a node graph: reuse the first library source id found in the project.
const doc = JSON.parse(readFileSync(project, 'utf8'))
const findSource = (o) => {
  if (o && typeof o === 'object') {
    if (typeof o.sourceId === 'string' && o.sourceId) return o.sourceId
    for (const v of Object.values(o)) { const r = findSource(v); if (r) return r }
  }
  return undefined
}
const srcId = findSource(doc)
if (!srcId) {
  console.log('FAIL no source id in the demo project')
  process.exit(1)
}
const ov = (id, name, x) => ({ id, name, sourceId: srcId, target: 'frame', start: 0, duration: 5, x, y: 0.1, w: 0.4, h: 0.4 })
// Optional 3rd arg: 'unmapped' (a panel-scoped overlay keeps the stack in the layer view) or 'locked' (Overlay A locked + selected).
const mode = ['unmapped', 'locked'].includes(process.argv[3]) ? process.argv[3] : ''
const layerA = mode === 'unmapped' ? { ...ov('ovA', 'Overlay A', 0.05), target: 'panel', panel: 0 } : mode === 'locked' ? { ...ov('ovA', 'Overlay A', 0.05), locked: true } : ov('ovA', 'Overlay A', 0.05)
doc.arrangement.layers = [...(doc.arrangement.layers ?? []), layerA, ov('ovB', 'Overlay B', 0.5)]
writeFileSync(project, JSON.stringify(doc))

const app = await startFresh({ port: 9495, data: path.join(root, 'profile'), env: { MM_TEST_WINDOW_SIZE: size } })
let fails = 0
const check = (name, ok, extra) => {
  console.log(ok ? 'PASS' : 'FAIL', name, extra === undefined ? '' : JSON.stringify(extra))
  if (!ok) fails++
}
const HELPERS = `
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const clk = (e) => { for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) e?.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })); };
const q = (id) => document.querySelector('[data-testid="' + id + '"]');
const nodes = () => [...document.querySelectorAll('[data-testid^="nodecomp-node-"]')];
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
await sleep(500);
const hdr = [...document.querySelectorAll('button, summary, [role="button"]')].find((b) => /Node view$/.test(b.textContent.trim()) && b.getAttribute('aria-expanded') !== null);
if (hdr && !q('nodecomp-panel')) { clk(hdr); hdr.click(); await sleep(500); }
q('nodecomp-panel')?.scrollIntoView({ block: 'center' });
await sleep(400);
return { panel: !!q('nodecomp-panel'), unmapped: q('nodecomp-unmapped')?.textContent?.slice(0, 160), nodes: nodes().map((n) => n.getAttribute('aria-label')) };
`)
  check('node view lists the graph (or states why the stack stays in layers)', prep?.panel && (prep.nodes.length >= 2 || !!prep.unmapped), prep)

  if (mode === 'unmapped') {
    check('unmapped stack shows the layer-view Notice and no graph', !!prep?.unmapped && prep.nodes.length === 0, prep)
  } else if (mode === 'locked') {
    const lk = await app.ev(`${HELPERS}
const li = [...document.querySelectorAll('.layer-list li')].find((x) => /Overlay A/.test(x.textContent));
clk(li);
await sleep(600);
const n = nodes().find((x) => !/Output node/.test(x.getAttribute('aria-label')));
clk(n);
await sleep(500);
const btn = (re) => [...document.querySelectorAll('button')].find((x) => re.test(x.textContent.trim()));
return { lis: [...document.querySelectorAll('.layer-list li')].map((x) => x.textContent + '|' + x.getAttribute('aria-selected')), notice: !!q('nodecomp-locked'), addSolid: btn(/^Add solid$/)?.disabled, addMerge: btn(/^Add merge$/)?.disabled, remove: btn(/^Remove node$/)?.disabled };
`)
    check('locked layer: notice shown and edit controls disabled', lk?.notice === true && lk.addSolid === true && lk.addMerge === true && lk.remove === true, lk)
  } else if (prep?.nodes?.length >= 2) {
    const sel = await app.ev(`${HELPERS}
const n = nodes().find((x) => !/Output node/.test(x.getAttribute('aria-label')));
clk(n);
await sleep(500);
return { inspector: !!q('nodecomp-inspector'), pressed: n?.getAttribute('aria-pressed'), label: n?.getAttribute('aria-label') };
`)
    check('selecting a node opens its inspector', sel?.inspector && sel?.pressed === 'true', sel)

    const dis = await app.ev(`${HELPERS}
const sw = q('nodecomp-inspector')?.querySelector('input[type="checkbox"], [role="switch"]');
clk(sw); sw?.click?.();
await sleep(700);
return { disabledLabels: nodes().filter((x) => /disabled/.test(x.getAttribute('aria-label'))).length };
`)
    check('disabling the node marks it disabled', dis?.disabledLabels >= 1, dis)

    // Disabling the transparent base is not a layer-chain graph: it becomes a node-only draft (badge), never written to the project.
    const draft = await app.ev(`${HELPERS}
return { badge: !!q('nodecomp-node-only'), text: q('nodecomp-node-only')?.textContent?.slice(0, 120) };
`)
    check('disabling the base shows the node-only badge', draft?.badge === true, draft)

    const back = await app.ev(`${HELPERS}
const b = [...document.querySelectorAll('button')].find((x) => /^Back to layers$/.test(x.textContent.trim()));
clk(b); b?.click();
await sleep(700);
return { badge: !!q('nodecomp-node-only'), disabledLabels: nodes().filter((x) => /disabled/.test(x.getAttribute('aria-label'))).length, count: nodes().length };
`)
    check('Back to layers drops the draft (no badge, nothing disabled)', back?.badge === false && back?.disabledLabels === 0 && back?.count === prep.nodes.length, back)

    const orphan = await app.ev(`${HELPERS}
const b = [...document.querySelectorAll('button')].find((x) => /^Add solid$/.test(x.textContent.trim()));
clk(b); b?.click();
await sleep(700);
return { badge: !!q('nodecomp-node-only'), count: nodes().length };
`)
    check('a loose Solid node stays mappable or shows the node-only badge', orphan?.count >= prep.nodes.length + 1, orphan)

    const merge = await app.ev(`${HELPERS}
const b = [...document.querySelectorAll('button')].find((x) => /^Add merge$/.test(x.textContent.trim()));
clk(b); b?.click();
await sleep(700);
return { badge: !!q('nodecomp-node-only'), text: q('nodecomp-node-only')?.textContent?.slice(0, 140) };
`)
    check('graph that cannot be layers shows the node-only badge', merge?.badge === true, merge)
  }

  for (const t of THEMES) {
    await app.ev(`
const r = document.documentElement;
r.dataset.skin = ${JSON.stringify(t.skin)};
r.dataset.theme = ${JSON.stringify(t.theme)};
${t.contrast ? `r.dataset.contrast = 'high'` : 'delete r.dataset.contrast'};
window.dispatchEvent(new Event('mm-appearance'));
await new Promise((x) => setTimeout(x, 600));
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
const p = document.querySelector('[data-testid="nodecomp-panel"]');
if (p && body) { body.scrollTop += p.getBoundingClientRect().top - body.getBoundingClientRect().top - 40; }
await new Promise((x) => setTimeout(x, 300));
return true;
`)
    const file = path.join(SHOTS, `nodecomp-${mode ? mode + '-' : ''}${t.id}-${size}.png`)
    await app.shot(file)
    console.log('SHOT', file)
    // Node-only state: also shoot with the actions (Add solid / Back to layers) and node inspector in view.
    if (!mode && ['mirage', 'light', 'hc'].includes(t.id)) {
      await app.ev(`
const a = document.querySelector('.nodecomp-actions');
a?.scrollIntoView({ block: 'center' });
await new Promise((x) => setTimeout(x, 400));
return true;
`)
      const f2 = path.join(SHOTS, `nodecomp-actions-${t.id}-${size}.png`)
      await app.shot(f2)
      console.log('SHOT', f2)
    }
  }
} catch (e) {
  console.log('FAIL exception', e?.message ?? e)
  fails++
} finally {
  await app.close?.()
}
console.log(fails ? `FAILED ${fails}` : 'ALL PASS')
process.exit(fails ? 1 : 0)
