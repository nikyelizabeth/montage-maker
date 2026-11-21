// check: regression owner=LAY-pip retire-after=never
// Advanced › Selection › Picture-in-picture: size + Add corner + split buttons; Place select has S/M/L.
//   powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/lay-pip.mjs 1366x768
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { startFresh, wait, shotsDir as SHOTS } from './lib/fresh.mjs'

const size = /^\d+x\d+$/.test(process.argv[2] ?? '') ? process.argv[2] : '1366x768'
const checkCommand = process.argv.includes('--check-command')
const themes = ['mirage', 'studio', 'hardware', 'light', 'gray', 'pink', 'hc']
const root = path.join(tmpdir(), `mm-lay-pip-${Date.now()}`)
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

const data = path.join(root, 'profile')
const settingsFile = path.join(data, 'settings.json')
const settings = JSON.parse(readFileSync(settingsFile, 'utf8'))
// The focus outline is part of the evidence. Keep help bubbles from covering the adjacent buttons.
settings.ui = { ...settings.ui, tips: { show: false, delayMs: 500 } }
writeFileSync(settingsFile, JSON.stringify(settings))
const app = await startFresh({ port: 9514, data, env: { MM_TEST_WINDOW_SIZE: size } })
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
if (!panel) return { ok: false, why: 'no panel' };
const timelineSize = document.querySelector('[role="separator"][aria-label="Timeline size"]');
timelineSize?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true, cancelable: true }));
const key = scene.id + '/' + panel.id + '/' + (panel.clips?.[0]?.id ?? '');
if (window.__mmSel?.set && panel.clips?.[0]) window.__mmSel.set([key]);
const selTab = [...document.querySelectorAll('button,[role="tab"]')].find((b) => /^Selection$/.test((b.textContent || '').trim()));
if (selTab) clk(selTab);
await sleep(800);
window.dispatchEvent(new CustomEvent('mm:inspector-show', { detail: { id: 'layout', handled: false } }));
await sleep(450);
const section = document.querySelector('[data-section="layout"]');
if (section?.classList.contains('closed')) section.querySelector('.section-toggle')?.click();
await sleep(250);
for (const details of section?.querySelectorAll('details') ?? []) {
  if (details.querySelector('[data-testid="pip-templates"]') && !details.open) details.querySelector('summary')?.click();
}
await sleep(250);
return { ok: true, sceneId: scene.id, panelsBefore: scene.panels.length };
`)
  if (!prep?.ok) {
    console.log('FAIL prep', prep)
    fails++
  }

  const inspector = []
  for (const theme of themes) {
    const evidence = await app.ev(`
const r = document.documentElement;
r.dataset.skin = ${JSON.stringify(['light', 'hc'].includes(theme) ? 'mirage' : theme)};
r.dataset.theme = ${JSON.stringify(theme === 'light' ? 'light' : 'dark')};
if (${theme === 'hc'}) r.dataset.contrast = 'high';
else delete r.dataset.contrast;
window.dispatchEvent(new Event('mm-appearance'));
const box = document.querySelector('[data-testid="pip-templates"]');
const select = box?.querySelector('select');
if (!select) return { ok: false, why: 'PiP size select missing' };
box.scrollIntoView({ block: 'start' });
select.focus({ preventScroll: true });
await new Promise((r) => setTimeout(r, 250));
const labels = [...box.querySelectorAll('button[data-testid]')].map((b) => b.textContent.trim());
const sizes = [...select.options].map((o) => o.label);
const viewport = box.closest('.inspector-body')?.getBoundingClientRect();
const visible = !!viewport && [...box.querySelectorAll('button[data-testid], select')].every((el) => {
  const bounds = el.getBoundingClientRect();
  return bounds.height > 0 && bounds.top >= viewport.top && bounds.bottom <= viewport.bottom;
});
return { ok: sizes.join('/') === 'S/M/L' && labels.length === 6 && visible && document.activeElement === select, visible, sizes, labels };
`)
    inspector.push({ theme, ...evidence })
    if (!evidence?.ok) fails++
    await app.shot(path.join(SHOTS, `lay-pip-inspector-${theme}-${size}.png`))
    if (theme === 'mirage') await app.shot(path.join(SHOTS, `lay-pip-inspector-${size}.png`))
  }

  const ui = await app.ev(`
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const box = document.querySelector('[data-testid="pip-templates"]');
const sizeSel = document.querySelector('[data-testid="pip-size"]');
const addBr = document.querySelector('[data-testid="pip-add-br"]');
const split = document.querySelector('[data-testid="pip-split-side-by-side"]');
if (!box || !sizeSel || !addBr || !split) {
  return { ok: false, why: 'missing pip chrome', box: !!box, sizeSel: !!sizeSel, addBr: !!addBr, split: !!split };
}
Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(sizeSel, 's');
sizeSel.dispatchEvent(new Event('change', { bubbles: true }));
await sleep(200);
addBr.click();
await sleep(600);
const store = window.__mmPreview;
const scene = store.project.arrangement.scenes[0];
const last = scene.panels[scene.panels.length - 1];
return {
  ok: scene.panels.length >= 2 && !!(last?.border || last?.shadow),
  panels: scene.panels.length,
  hasBorder: !!last?.border,
  hasShadow: !!last?.shadow,
  note: document.querySelector('[data-testid="pip-templates-note"]')?.textContent ?? null
};
`)
  if (!ui?.ok) fails++

  let command = null
  if (checkCommand) {
    command = await app.ev(`
delete document.documentElement.dataset.contrast;
window.dispatchEvent(new Event('mm-appearance'));
document.querySelector('[data-testid="pip-size"]')?.blur();
document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', code: 'KeyK', ctrlKey: true, bubbles: true }));
await new Promise((r) => setTimeout(r, 400));
const input = document.querySelector('.cmd-search input');
if (!input) return { ok: false, why: 'Command Search did not open' };
Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, 'Picture-in-picture');
input.dispatchEvent(new Event('input', { bubbles: true }));
await new Promise((r) => setTimeout(r, 250));
const row = [...document.querySelectorAll('.cmd-search [role="option"]')]
  .find((el) => el.textContent.includes('Picture-in-picture: add corner panel'));
return { ok: !!row && row.getAttribute('aria-disabled') !== 'true', label: row?.textContent ?? null };
`)
    await app.shot(path.join(SHOTS, `lay-pip-ctrlk-${size}.png`))
    const applied = await app.ev(`
const row = [...document.querySelectorAll('.cmd-search [role="option"]')]
  .find((el) => el.textContent.includes('Picture-in-picture: add corner panel'));
const panels = () => window.__mmPreview.project.arrangement.scenes[0].panels.length;
const before = panels();
row?.click();
await new Promise((r) => setTimeout(r, 350));
const after = panels();
const undo = document.querySelector('button[title^="Undo"]')?.title ?? null;
document.querySelector('.cmd-search input')?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
return { before, after, undo, ok: after === before + 1 && undo?.startsWith('Undo Add PiP panel (BR M)') };
`)
    command = { ...command, ...applied, ok: command?.ok && applied?.ok }
    if (!command?.ok) fails++
  }
  const layers = await app.ev(`
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
delete document.documentElement.dataset.contrast;
window.dispatchEvent(new Event('mm-appearance'));
window.dispatchEvent(new CustomEvent('mm:inspector-show', { detail: { id: 'layers', handled: false } }));
await sleep(450);
const overlays = [...document.querySelectorAll('[data-section="layers"]')].find((el) => el.getClientRects().length);
if (overlays?.classList.contains('closed')) overlays.querySelector('.section-toggle')?.click();
await sleep(250);
const shape = overlays?.querySelector('select[aria-label="Add a shape"]');
if (shape) {
  Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(shape, 'rect');
  shape.dispatchEvent(new Event('change', { bubbles: true }));
}
await sleep(300);
window.dispatchEvent(new CustomEvent('mm:inspector-show', { detail: { id: 'layers', handled: false } }));
await sleep(450);
const select = [...document.querySelectorAll('[data-testid="layer-placement"]')].find((el) => el.getClientRects().length);
if (!select) return { ok: false, why: 'Place select missing', overlays: !!overlays, shape: !!shape, section: overlays?.className };
select.scrollIntoView({ block: 'center' });
select.focus({ preventScroll: true });
const groups = [...select.querySelectorAll('optgroup')].map((g) => ({ label: g.label, options: [...g.children].map((o) => o.label) }));
const topLeftSmall = [...select.options].find((option) => option.label === 'Top left (S)');
Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(select, topLeftSmall?.value ?? '');
select.dispatchEvent(new Event('change', { bubbles: true }));
await sleep(250);
const placeUndo = document.querySelector('button[title^="Undo"]')?.title ?? null;
select.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
return { ok: document.activeElement === select && groups[0]?.label === 'Basic' && groups[1]?.label === 'Picture-in-picture (S/M/L)' && groups[1].options.length === 12 && placeUndo?.startsWith('Undo Layer:'), placeUndo, groups };
`)
  await app.shot(path.join(SHOTS, `lay-pip-place-${size}.png`))
  if (!layers?.ok) fails++
  const evidence = JSON.stringify({ size, inspector, ui, command, layers }, null, 2)
  writeFileSync(path.join(SHOTS, `lay-pip-results-${size}.json`), evidence + '\n')
  console.log(evidence)
} finally {
  await app.stop()
}
if (fails) process.exit(1)
console.log('PASS lay-pip')
