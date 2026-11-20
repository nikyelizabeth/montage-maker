// check: regression owner=FIX-REVIEW-1.6.16-ml retire-after=never
// M7: the burn-in watermark IMAGE is chosen with the picker (Choose…, answered by MM_TEST_PICK_MEDIA), honours Position
// (top-left here) and shows in the Preview. One Mirage shot of the Review copy section and one of the Preview.
// Run after `npm run build`:
//   powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/fix1616-watermark-preview.mjs 1366x768
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import sharp from 'sharp'
import { startFresh, wait, shotsDir as SHOTS } from './lib/fresh.mjs'

const size = /^\d+x\d+$/.test(process.argv[2] ?? '') ? process.argv[2] : '1366x768'
const root = path.join(tmpdir(), `mm-fix1616-wm-${Date.now()}`)
mkdirSync(root, { recursive: true })
const gen = spawnSync('npm run fixture:demo -- --kind video --out "' + root + '"', { shell: true, cwd: process.cwd(), encoding: 'utf8', maxBuffer: 1 << 24 })
if (gen.status !== 0) {
  console.log('FAIL fixture:demo', gen.stderr)
  process.exit(1)
}
const project = path.join(root, 'projects', 'Demo Video.montage.json')
// A solid magenta square: easy to find in the shot and in the canvas pixels.
const wm = path.join(root, 'wm-magenta.png')
await sharp({ create: { width: 200, height: 200, channels: 4, background: { r: 255, g: 0, b: 255, alpha: 1 } } }).png().toFile(wm)

const results = []
const check = (name, pass, detail) => {
  results.push({ name, pass: !!pass })
  console.log(pass ? 'PASS' : 'FAIL', name, detail ? JSON.stringify(detail) : '')
}

const app = await startFresh({ port: 9587, data: path.join(root, 'profile'), env: { MM_TEST_WINDOW_SIZE: size, MM_TEST_PICK_MEDIA: wm } })
let fails = 0
try {
  await wait(1200)
  await app.open(project)
  await wait(1500)
  const picked = await app.ev(`
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const clk = (e) => { for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) e?.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })); };
const exp = [...document.querySelectorAll('button')].find((b) => /Export video/.test(b.textContent));
if (!exp) return { ok: false, why: 'no Export video' };
clk(exp); await sleep(1200);
document.querySelector('[data-testid="export-view-advanced"]')?.click(); await sleep(500);
const nav = [...document.querySelectorAll('.export-adv-nav button, .export-adv-nav [role="button"], .export-adv-nav .list-row, .export-window button')].find((b) => /Review copy/.test(b.textContent || ''));
if (nav) { clk(nav); await sleep(400); }
const enable = document.querySelector('[data-testid="export-burn-in-enable"]');
if (enable) { clk(enable); await sleep(300); }
const pos = document.querySelector('select[aria-label="Watermark position"]');
if (pos) { const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set; set.call(pos, 'top-left'); pos.dispatchEvent(new Event('change', { bubbles: true })); await sleep(200); }
const pick = document.querySelector('[data-testid="export-burn-in-wm-image-pick"]');
if (!pick) return { ok: false, why: 'no Choose… button', enable: !!enable };
pick.click(); await sleep(800);
const name = document.querySelector('[data-testid="export-burn-in-wm-image"]')?.textContent ?? '';
const typed = !!document.querySelector('input[data-testid="export-burn-in-wm-image"]');
return { ok: /wm-magenta\\.png/.test(name), name, typed, pos: pos?.value ?? null };
`)
  check('Choose… fills the watermark image (no typed path field); position top-left', picked?.ok && !picked.typed && picked.pos === 'top-left', picked)
  if (!(picked?.ok && !picked.typed && picked.pos === 'top-left')) fails++
  // FIX-UIREVIEW-FIX-REVIEW-1.6.16-ml cp1-cp4: percent sliders, checkbox gap, one-line aligned labels, Choose… accessible name.
  const lay = await app.ev(`
const sec = document.querySelector('[data-testid="export-burn-in"]');
if (!sec) return { ok: false, why: 'no section' };
sec.scrollIntoView({ block: 'start' });
const out = (t) => document.querySelector('[data-testid="' + t + '"] output')?.textContent ?? null;
const range = (t) => document.querySelector('[data-testid="' + t + '"] input[type="range"]');
const raw = sec.querySelectorAll('input[type="number"]').length;
const names = [...document.querySelectorAll('[data-testid="export-burn-in-names"] > *')].map((e) => e.getBoundingClientRect());
const gap = names.length === 2 ? Math.round(names[1].left - names[0].right) : null;
const rows = [...sec.querySelectorAll('.field, .ui-slider')];
const labelOf = (r) => r.querySelector(':scope > span, :scope > .ui-label');
const labels = rows.map((r) => { const l = labelOf(r); const lr = l.getBoundingClientRect(); const lh = parseFloat(getComputedStyle(l).lineHeight) || 16; const c = l.nextElementSibling?.getBoundingClientRect(); return { t: l.textContent.trim(), oneLine: lr.height <= lh * 1.5, x: c ? Math.round(c.left) : null }; });
const xs = [...new Set(labels.map((l) => l.x))];
const byName = [...document.querySelectorAll('button')].find((b) => b.getAttribute('aria-label') === 'Choose watermark image');
return { ok: true, raw, size: out('export-burn-in-wm-size'), opacity: out('export-burn-in-wm-opacity'), sizeRange: [range('export-burn-in-wm-size')?.min, range('export-burn-in-wm-size')?.max], opRange: [range('export-burn-in-wm-opacity')?.min, range('export-burn-in-wm-opacity')?.max, range('export-burn-in-wm-opacity')?.step], gap, labels, xs, byName: !!byName && /Choose/.test(byName.textContent) };
`)
  const layOk = lay?.ok && lay.raw === 0 && lay.size === '12 %' && lay.opacity === '35 %'
  check('cp1 Size / Opacity are shared sliders reading "12 %" / "35 %" (no raw number inputs)', layOk, lay && { raw: lay.raw, size: lay.size, opacity: lay.opacity, sizeRange: lay.sizeRange, opRange: lay.opRange })
  if (!layOk) fails++
  check('cp2 Clip / file name and Scene name have a visible gap (>= 8 px)', (lay?.gap ?? 0) >= 8, { gap: lay?.gap })
  if (!((lay?.gap ?? 0) >= 8)) fails++
  const alignOk = lay?.labels?.length > 0 && lay.labels.every((l) => l.oneLine) && lay.xs.length === 1
  check('cp3 every Review copy label is one line and every control starts at the same x', alignOk, { labels: lay?.labels, xs: lay?.xs })
  if (!alignOk) fails++
  check('cp4 Choose… is found by its accessible name "Choose watermark image" (visible text stays Choose…)', lay?.byName === true, { byName: lay?.byName })
  if (lay?.byName !== true) fails++
  const dlg = path.join(SHOTS, `fix1616-wm-picker-mirage-${size}.png`)
  await app.shot(dlg)
  if (process.argv.includes('--diag-tc')) await app.ev(`const s = document.querySelector('[data-testid="export-burn-in-timecode"]'); const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set; set.call(s, 'project'); s.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((r) => setTimeout(r, 300)); return s.value`)
  check('shot Review copy section', existsSync(dlg), dlg)

  const preview = await app.ev(`
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const clk = (e) => { for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) e?.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })); };
for (let i = 0; i < 3; i++) { document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await sleep(300); }
const close = [...document.querySelectorAll('button')].find((b) => /^(Close|Cancel)$/.test((b.textContent || '').trim()) && b.closest('[role="dialog"]'));
if (close) { close.click(); await sleep(500); }
await sleep(600);
// Quick view: the program monitor lives on step 4 (Preview).
const step = [...document.querySelectorAll('button')].find((b) => /^\\s*4\\s*Preview\\s*$/.test(b.textContent || ''));
if (step) { clk(step); await sleep(2000); }
// Diagnostic: can the renderer load the watermark picture through media:// (what the preview engine uses)?
const wmLoad = await new Promise((res) => { const i = new Image(); i.onload = () => res({ ok: true, w: i.naturalWidth }); i.onerror = () => res({ ok: false }); i.src = 'media://local/' + encodeURIComponent(${JSON.stringify(wm)}); setTimeout(() => res({ ok: null }), 4000); });
await sleep(1500);
const area = (e) => { const q = e.getBoundingClientRect(); return q.width * q.height; };
// The program monitor, not the timeline canvas: visible, inside the Preview section, above the step bar.
const tl = document.querySelector('.timeline, [data-testid="timeline"]');
const cs = [...document.querySelectorAll('canvas')].filter((e) => area(e) > 0 && !(tl && tl.contains(e)) && e.getBoundingClientRect().top < window.innerHeight * 0.6).sort((a, b) => area(b) - area(a));
const c = cs[0];
if (!c) return { ok: false, why: 'no canvas' };
const r = c.getBoundingClientRect();
let px = null;
try {
  const g = c.getContext('2d');
  const m = Math.min(c.width, c.height);
  const patch = (x, y) => { const d = g.getImageData(Math.round(x), Math.round(y), 6, 6).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += (d[i] + d[i + 2]) / 2 - d[i + 1]; return s / (d.length / 4); };
  px = { tl: patch(c.width * 0.04 + m * 0.05, c.height * 0.04 + m * 0.05), ml: patch(c.width * 0.04 + m * 0.05, c.height * 0.5), bl: patch(c.width * 0.04 + m * 0.05, c.height * 0.96 - m * 0.05), br: patch(c.width * 0.96 - m * 0.05, c.height * 0.96 - m * 0.05) };
} catch (e) { px = { error: String(e) }; }
const dialogOpen = !!document.querySelector('[data-testid="export-burn-in"]');
return { ok: true, rect: { x: r.x, y: r.y, w: r.width, h: r.height }, px, dialogOpen, wmLoad };
`)
  const shot = path.join(SHOTS, `fix1616-wm-preview-mirage-${size}.png`)
  await app.shot(shot)
  check('shot Preview', existsSync(shot), shot)
  let px = preview?.px
  if (!(px && typeof px.tl === 'number') && preview?.rect?.w > 0 && existsSync(shot)) {
    // The monitor canvas is tainted (media frames), so read the same spots from the screenshot instead.
    const img = sharp(shot)
    const meta = await img.metadata()
    const { data, info } = await img.raw().toBuffer({ resolveWithObject: true })
    const k = meta.width / Number(size.split('x')[0])
    const r = preview.rect
    const m = Math.min(r.w, r.h)
    const patch = (x, y) => {
      let s = 0, n = 0
      for (let dy = 0; dy < 6; dy++) for (let dx = 0; dx < 6; dx++) {
        const i = (Math.round((r.y + y) * k + dy) * info.width + Math.round((r.x + x) * k + dx)) * info.channels
        s += (data[i] + data[i + 2]) / 2 - data[i + 1]; n++
      }
      return s / n
    }
    px = { from: 'screenshot', tl: patch(r.w * 0.04 + m * 0.05, r.h * 0.04 + m * 0.05), ml: patch(r.w * 0.04 + m * 0.05, r.h * 0.5), bl: patch(r.w * 0.04 + m * 0.05, r.h * 0.96 - m * 0.05), br: patch(r.w * 0.96 - m * 0.05, r.h * 0.96 - m * 0.05) }
  }
  const magentaTopLeft = px && typeof px.tl === 'number' ? px.tl - Math.max(px.ml, px.bl, px.br) > 25 : null
  check('Preview shows the watermark image in the top-left corner (magenta excess vs same column mid-height and other corners)', magentaTopLeft === true, { rect: preview?.rect, px, wmLoad: preview?.wmLoad, dialogOpen: preview?.dialogOpen })
  if (magentaTopLeft !== true) fails++
} catch (e) {
  fails++
  console.log('FAIL', String(e?.stack ?? e))
} finally {
  await app.stop()
}
console.log(fails ? `FAIL ${fails}` : 'ok')
process.exit(fails ? 1 : 0)
