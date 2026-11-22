// check: regression owner=TL-retime-ui retire-after=never
// Speed curve editor in the Clip Inspector: preset -> draft shown with consequence line -> Apply (one undo step) -> clip.ramp set
// -> Ctrl+Z restores no ramp -> Remove ramp / Reset are safe. Shots at 100% in Mirage + Light.
//   powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/tl-retime-ui.mjs 1366x768
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { startFresh, wait, shotsDir as SHOTS } from './lib/fresh.mjs'

const size = /^\d+x\d+$/.test(process.argv[2] ?? '') ? process.argv[2] : '1366x768'
const root = path.join(tmpdir(), `mm-tl-retime-${Date.now()}`)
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

const app = await startFresh({ port: 9493, data: path.join(root, 'profile'), env: { MM_TEST_WINDOW_SIZE: size } })
let fails = 0
const check = (name, ok, extra) => {
  console.log(ok ? 'PASS' : 'FAIL', name, extra === undefined ? '' : JSON.stringify(extra))
  if (!ok) fails++
}

const HELPERS = `
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const clk = (e) => { for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) e?.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })); };
const q = (id) => document.querySelector('[data-testid="' + id + '"]');
const clipNow = () => { const s = window.__mmPreview?.project; const sc = s.arrangement.scenes[0]; const p = sc.panels.find((x) => x.mirrorOf === null); return p.clips.find((c) => c.sourceId); };
`

try {
  await wait(1200)
  await app.open(project)
  await wait(1500)
  const prep = await app.ev(`${HELPERS}
const adv = [...document.querySelectorAll('button')].find((b) => /^Advanced$/.test(b.textContent.trim()));
if (adv) { clk(adv); await sleep(600); }
const sc = window.__mmPreview.project.arrangement.scenes[0];
const p = sc.panels.find((x) => x.mirrorOf === null);
const c = p.clips.find((x) => x.sourceId);
window.__mmSel.set([sc.id + '/' + p.id + '/' + c.id]);
await sleep(400);
const selTab = [...document.querySelectorAll('button,[role="tab"]')].find((b) => /^Selection$/.test((b.textContent || '').trim()));
if (selTab) clk(selTab);
await sleep(300);
const g = [...document.querySelectorAll('details')].find((d) => /^Speed$/i.test((d.querySelector('summary')?.textContent || '').trim()));
if (g) g.open = true;
await sleep(200);
const det = q('speed-ramp-editor')?.closest('details');
if (det) { det.open = true; det.scrollIntoView({ block: 'center' }); }
await sleep(300);
return { duration: c.duration, hasEditor: !!q('speed-ramp-editor'), hasRamp: !!c.ramp, groups: [...document.querySelectorAll('details')].map((d) => (d.querySelector('summary')?.textContent || '').trim().slice(0, 20) + (d.open ? '+' : '')), presets: !!document.querySelector('[aria-label="Speed presets"]') };
`)
  check('editor visible, clip has no ramp', prep?.hasEditor && !prep?.hasRamp, prep)

  const draft = await app.ev(`${HELPERS}
clk(q('ramp-preset-dip')); await sleep(300);
return { outcome: q('ramp-outcome')?.textContent, keys: document.querySelectorAll('[data-testid^="ramp-key-"][role="slider"]').length, applyDisabled: q('ramp-apply')?.disabled, ramp: !!clipNow().ramp };
`)
  check('preset draws 5 keys, says what happens, changes nothing yet', draft?.keys === 5 && /long/.test(draft?.outcome ?? '') && /Sound is off/.test(draft?.outcome ?? '') && !draft?.ramp && draft?.applyDisabled === false, draft)

  const file1 = path.join(SHOTS, `tl-retime-draft-mirage-${size}.png`)
  await app.shot(file1)
  check('shot draft', existsSync(file1), file1)

  const before = await app.ev(`${HELPERS} return { duration: clipNow().duration }`)
  const applied = await app.ev(`${HELPERS}
clk(q('ramp-apply')); await sleep(700);
const c = clipNow();
return { ramp: c.ramp?.length ?? 0, duration: c.duration, badge: q('speed-ramp-badge')?.textContent, requires: window.__mmPreview.project.requires ?? null };
`)
  // `requires: speed-ramp` is stamped on save (covered by test/speedRamp.test.ts), not on the live project object.
  check('Apply sets ramp + badge, clip length refits', applied?.ramp === 5 && /speed curve/.test(applied?.badge ?? '') && applied.duration > before.duration, applied)
  const file2 = path.join(SHOTS, `tl-retime-applied-mirage-${size}.png`)
  await app.shot(file2)
  check('shot applied', existsSync(file2), file2)

  const undone = await app.ev(`${HELPERS}
window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', code: 'KeyZ', ctrlKey: true, bubbles: true })); await sleep(700);
const c = clipNow();
return { ramp: c.ramp?.length ?? 0, duration: c.duration };
`)
  check('one Ctrl+Z removes the ramp and restores the length', undone?.ramp === 0 && Math.abs(undone.duration - before.duration) < 1e-6, { before, undone })

  const lightFile = path.join(SHOTS, `tl-retime-draft-light-${size}.png`)
  await app.ev(`${HELPERS}
const r = document.documentElement; r.dataset.skin = 'light'; r.dataset.theme = 'light'; delete r.dataset.contrast;
window.dispatchEvent(new Event('mm-appearance')); await sleep(400);
clk(q('ramp-preset-pulse')); await sleep(300); return true`)
  await app.shot(lightFile)
  check('shot light', existsSync(lightFile), lightFile)

  const reset = await app.ev(`${HELPERS}
clk(q('ramp-reset')); await sleep(300);
return { applyDisabled: q('ramp-apply')?.disabled, ramp: !!clipNow().ramp };
`)
  check('Reset drops the draft, project untouched', reset?.applyDisabled === true && !reset?.ramp, reset)
} finally {
  await app.stop()
}

if (fails) {
  console.log('tl-retime-ui FAIL', fails)
  process.exit(1)
}
console.log('tl-retime-ui ok')
process.exit(0)
