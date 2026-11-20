// check: regression owner=FIX-REVIEW-1.6.17-ml-c retire-after=1.6.18
// Library > Generators toolbar (shared Button + InfoTip, -ml-b cp4): buttons readable, same row
// height as the Import group, InfoTip "?" visible; one shot per theme (Mirage/Light/HC).
//   powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/fix-1617-generators-toolbar.mjs 1366x768
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { startFresh, wait, shotsDir as SHOTS } from './lib/fresh.mjs'

const size = /^\d+x\d+$/.test(process.argv[2] ?? '') ? process.argv[2] : '1366x768'
const root = path.join(tmpdir(), `mm-gen-toolbar-${Date.now()}`)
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

  const measure = `
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const clk = (e) => { for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) e?.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })); };
if (!document.querySelector('[role="group"][aria-label="Generators"]')) {
  const adv = [...document.querySelectorAll('button')].find((b) => /^Advanced$/.test(b.textContent.trim()));
  if (adv) { clk(adv); await sleep(800); }
}
const g = document.querySelector('[role="group"][aria-label="Generators"]');
const imp = document.querySelector('[role="group"][aria-label="Import"]');
if (!g) return { ok: false, why: 'no Generators group' };
g.scrollIntoView({ block: 'nearest', inline: 'nearest' });
await sleep(300);
const gr = g.getBoundingClientRect();
const ir = imp?.getBoundingClientRect();
const tip = g.querySelector('.info-tip');
const tipR = tip?.getBoundingClientRect();
const btns = [...g.querySelectorAll('button:not(.info-tip)')].map((b) => {
  const r = b.getBoundingClientRect();
  const cs = getComputedStyle(b);
  return { t: (b.textContent || '').trim(), h: Math.round(r.height), w: Math.round(r.width), vis: r.width > 0 && r.height > 0 && cs.visibility !== 'hidden', color: cs.color, bg: cs.backgroundColor, disabled: b.disabled };
});
const sameRow = !!ir && Math.abs(gr.height - ir.height) <= 2;
const tipVisible = !!tipR && tipR.width > 0 && tipR.height > 0;
const readable = btns.length > 0 && btns.every((b) => b.vis && b.t.length > 0 && !b.disabled);
return { ok: sameRow && tipVisible && readable, genH: Math.round(gr.height), importH: ir ? Math.round(ir.height) : null, sameRow, tipVisible, tipLabel: tip?.getAttribute('aria-label') ?? null, readable, btns };
`

  const themes = [
    { id: 'mirage', apply: `const r = document.documentElement; r.dataset.skin = 'mirage'; r.dataset.theme = 'dark'; delete r.dataset.contrast;` },
    { id: 'light', apply: `const r = document.documentElement; r.dataset.skin = 'light'; r.dataset.theme = 'light'; delete r.dataset.contrast;` },
    { id: 'hc', apply: `const r = document.documentElement; r.dataset.skin = 'mirage'; r.dataset.theme = 'dark'; r.dataset.contrast = 'high';` }
  ]
  for (const t of themes) {
    await app.ev(`${t.apply}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 400)); return true`)
    const m = await app.ev(measure)
    console.log('measure', t.id, JSON.stringify(m))
    if (!m?.ok) fails++
    const file = path.join(SHOTS, `fix-1617-generators-toolbar-${t.id}-${size}.png`)
    await app.shot(file)
    console.log('shot', t.id, file, existsSync(file) ? 'ok' : 'MISSING')
    if (!existsSync(file)) fails++
  }
} catch (e) {
  fails++
  console.log('FAIL', String(e?.stack ?? e))
} finally {
  await app.stop()
}
console.log(fails ? `fix-1617-generators-toolbar FAIL (${fails})` : 'fix-1617-generators-toolbar ALL PASS')
process.exit(fails ? 1 : 0)
