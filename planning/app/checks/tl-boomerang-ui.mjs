// check: regression owner=TL-freeze-reverse-b retire-after=never
// Boomerang toggle in the Clip Inspector: on -> clip.boomerang set + remapped (silent) -> Ctrl+Z restores plain play
// -> redo + save -> reopen keeps it -> toggle off restores. Preview/export agreement is test/boomerang.test.ts (same remapTime).
//   powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/tl-boomerang-ui.mjs 1366x768
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { startFresh, wait, shotsDir as SHOTS } from './lib/fresh.mjs'

const size = /^\d+x\d+$/.test(process.argv[2] ?? '') ? process.argv[2] : '1366x768'
const root = path.join(tmpdir(), `mm-tl-boomerang-${Date.now()}`)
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
const clipNow = () => { const sc = window.__mmPreview?.project.arrangement.scenes[0]; const p = sc.panels.find((x) => x.mirrorOf === null); return p.clips.find((c) => c.sourceId); };
const select = async () => {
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
  for (const d of document.querySelectorAll('details')) if (d.contains(q('boomerang-toggle'))) d.open = true;
  q('boomerang-toggle')?.scrollIntoView({ block: 'center' });
  await sleep(300);
};
const key = async (k, extra) => { window.dispatchEvent(new KeyboardEvent('keydown', { key: k, code: 'Key' + k.toUpperCase(), bubbles: true, ...extra })); await sleep(700); };
`

const diskClip = () => {
  const j = JSON.parse(readFileSync(project, 'utf8'))
  for (const sc of j.arrangement?.scenes ?? []) for (const p of sc.panels ?? []) for (const c of p.clips ?? []) if (c.sourceId) return c
  return null
}

try {
  await wait(1200)
  await app.open(project)
  await wait(1500)
  const prep = await app.ev(`${HELPERS} await select(); const c = clipNow(); return { has: !!q('boomerang-toggle'), checked: q('boomerang-toggle')?.checked, boom: c.boomerang ?? null }`)
  check('toggle visible, clip plain', prep?.has && !prep.checked && prep.boom === null, prep)

  const on = await app.ev(`${HELPERS} clk(q('boomerang-toggle')); await sleep(700); const c = clipNow(); return { boom: c.boomerang ?? null, checked: q('boomerang-toggle')?.checked, ramp: !!c.ramp, reverse: !!c.reverse, freeze: !!c.freeze }`)
  check('boomerang on sets clip.boomerang', typeof on?.boom === 'number' && on.boom > 0 && on.checked === true, on)
  const f1 = path.join(SHOTS, `tl-boomerang-on-${size}.png`)
  await app.shot(f1)
  check('shot on', existsSync(f1), f1)

  const undone = await app.ev(`${HELPERS} await key('z', { ctrlKey: true }); const c = clipNow(); return { boom: c.boomerang ?? null }`)
  check('one Ctrl+Z restores plain play', undone?.boom === null, undone)

  const redone = await app.ev(`${HELPERS} await key('y', { ctrlKey: true }); const c = clipNow(); return { boom: c.boomerang ?? null }`)
  check('redo brings it back', typeof redone?.boom === 'number', redone)

  await app.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 's', ctrlKey: true, bubbles: true })); await new Promise((x) => setTimeout(x, 2500)); return true`)
  const saved = diskClip()
  check('saved file carries boomerang', typeof saved?.boomerang === 'number' && saved.boomerang > 0, { boomerang: saved?.boomerang })

  await app.open(project)
  await wait(2000)
  const re = await app.ev(`${HELPERS} await select(); const c = clipNow(); return { boom: c.boomerang ?? null, checked: q('boomerang-toggle')?.checked }`)
  check('reopen keeps boomerang', typeof re?.boom === 'number' && re.checked === true, re)
  const f2 = path.join(SHOTS, `tl-boomerang-reopened-${size}.png`)
  await app.shot(f2)
  check('shot reopened', existsSync(f2), f2)

  const off = await app.ev(`${HELPERS} clk(q('boomerang-toggle')); await sleep(700); const c = clipNow(); return { boom: c.boomerang ?? null, checked: q('boomerang-toggle')?.checked }`)
  check('toggle off restores plain play', off?.boom === null && off.checked === false, off)

  // M1: Freeze for + Freeze frame at playhead sit with Reverse/Boomerang; freeze shot shows the badge on the clip
  const fr = await app.ev(`${HELPERS} await select();
    const btn = [...document.querySelectorAll('button')].find((b) => /Freeze frame at playhead/.test(b.textContent));
    const boom = q('boomerang-toggle');
    btn?.scrollIntoView({ block: 'center' });
    await sleep(300);
    const rb = btn?.getBoundingClientRect(); const bb = boom?.getBoundingClientRect();
    const together = !!rb && !!bb && rb.top >= 0 && rb.bottom <= innerHeight && bb.top >= 0 && bb.bottom <= innerHeight;
    window.__mmPlayhead?.set?.(1);
    clk(btn); await sleep(800);
    return { together, found: !!btn }`)
  check('Freeze + Boomerang controls visible together', fr?.found && fr.together, fr)
  const f3 = path.join(SHOTS, `tl-freeze-advanced-${size}.png`)
  await app.shot(f3)
  check('shot freeze', existsSync(f3), f3)
} finally {
  await app.stop()
}

if (fails) {
  console.log('tl-boomerang-ui FAIL', fails)
  process.exit(1)
}
console.log('tl-boomerang-ui ok')
process.exit(0)
