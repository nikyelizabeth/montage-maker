// check: regression owner=CE-clip-normalize retire-after=never
// Clip inspector: Normalize loudness + Noise gate controls visible for a selected video clip.
//   powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ce-clip-normalize.mjs 1366x768
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { startFresh, wait, shotsDir as SHOTS } from './lib/fresh.mjs'

const size = /^\d+x\d+$/.test(process.argv[2] ?? '') ? process.argv[2] : '1366x768'
const root = path.join(tmpdir(), `mm-ce-clip-norm-${Date.now()}`)
const gen = spawnSync('npm run fixture:demo -- --kind video --out "' + root + '"', {
  shell: true,
  cwd: process.cwd(),
  encoding: 'utf8',
  maxBuffer: 1 << 24
})
if (gen.status !== 0) {
  console.log('FAIL fixture:demo', gen.stderr)
  process.exit(1)
}
const project = path.join(root, 'projects', 'Demo Video.montage.json')
if (!existsSync(project)) {
  console.log('FAIL missing project', project)
  process.exit(1)
}

const app = await startFresh({ port: 9493, data: path.join(root, 'profile'), env: { MM_TEST_WINDOW_SIZE: size } })
let fails = 0
try {
  await wait(1200)
  await app.open(project)
  await wait(1500)

  const prep = await app.ev(`
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const clk = (e) => { for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) e?.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })); };
const adv = [...document.querySelectorAll('button')].find((b) => /^Advanced$/.test(b.textContent.trim()));
if (adv) { clk(adv); await sleep(600); }
const store = window.__mmPreview;
if (!store?.project) return { ok: false, why: 'no project' };
const scene = store.project.arrangement.scenes[0];
const panel = scene?.panels?.find((p) => p.mirrorOf === null);
const clip = panel?.clips?.find((c) => c.sourceId);
if (!clip) return { ok: false, why: 'no video clip' };
const key = scene.id + '/' + panel.id + '/' + clip.id;
if (window.__mmSel?.set) window.__mmSel.set([key]);
else if (window.__mmTrim?.select) window.__mmTrim.select([key]);
const selTab = [...document.querySelectorAll('button,[role="tab"]')].find((b) => /^Selection$/.test((b.textContent || '').trim()));
if (selTab) clk(selTab);
await sleep(800);
// Video tab holds ClipInspector (effects); Audio tab is the mixer strip only.
const videoTab = [...document.querySelectorAll('button,[role="tab"]')].find((b) => /^Video$/i.test((b.textContent || '').trim()));
if (videoTab) { clk(videoTab); await sleep(500); }
const groups = [...document.querySelectorAll('details.inspector-group')];
const sound = groups.find((d) => /Masking, sound and crop/i.test((d.querySelector('summary')?.textContent || '').trim()));
if (sound) {
  if (!sound.open) sound.open = true;
  sound.scrollIntoView({ block: 'nearest' });
}
await sleep(500);
let box = document.querySelector('[data-testid="clip-loudness-gate"]');
if (box) box.scrollIntoView({ block: 'center' });
await sleep(300);
const vol = document.querySelector('[data-testid="clip-volume"]');
const gate = document.querySelector('[data-testid="clip-gate"]');
if (gate && !gate.checked) { clk(gate); await sleep(300); }
box = document.querySelector('[data-testid="clip-loudness-gate"]');
// Show the whole gate group (Threshold / Attack / Release) in the short 768-px inspector.
document.querySelector('[data-testid="clip-gate"]')?.scrollIntoView({ block: 'start' });
await sleep(300);
const gateLabels = box ? [...box.querySelectorAll('label,span')].map((e) => (e.textContent || '').trim()).filter((t) => /^(Threshold|Attack|Release|Hold)$/.test(t)) : [];
const norm = document.querySelector('[data-testid="clip-normalize"]');
const target = document.querySelector('[data-testid="clip-normalize-target"]');
const item = store.project.media.find((m) => m.id === clip.sourceId);
return {
  ok: !!box && !!norm && !!target && !!document.querySelector('[data-testid="clip-gate"]'),
  hasBox: !!box,
  hasNorm: !!norm,
  hasTarget: !!target,
  hasVol: !!vol,
  gateChecked: !!document.querySelector('[data-testid="clip-gate"]')?.checked,
  mediaKind: item?.kind ?? null,
  gateLabels,
  groupTitles: groups.map((d) => (d.querySelector('summary')?.textContent || '').trim()).slice(0, 12)
};
`)
  console.log('prep', JSON.stringify(prep))
  if (!prep?.ok) fails++

  const themes = [
    { id: 'mirage', apply: `const r = document.documentElement; r.dataset.skin = 'mirage'; r.dataset.theme = 'dark'; delete r.dataset.contrast;` },
    { id: 'light', apply: `const r = document.documentElement; r.dataset.skin = 'light'; r.dataset.theme = 'light'; delete r.dataset.contrast;` },
    { id: 'hc', apply: `const r = document.documentElement; r.dataset.skin = 'mirage'; r.dataset.theme = 'dark'; r.dataset.contrast = 'high';` }
  ]
  for (const t of themes) {
    await app.ev(`${t.apply}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 400)); return true`)
    const file = path.join(SHOTS, `ce-clip-normalize-${t.id}-${size}.png`)
    await app.shot(file)
    console.log('shot', t.id, file, existsSync(file) ? 'ok' : 'MISSING')
    if (!existsSync(file)) fails++
  }
} finally {
  await app.stop()
}

if (fails) {
  console.log('ce-clip-normalize FAIL', fails)
  process.exit(1)
}
console.log('ce-clip-normalize ok')
