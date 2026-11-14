// check: oneoff owner=sec-import-remove-original-ui retire-after=never
// Library > Import dialog "Originals" box in every theme (Mirage, Studio, Hardware, Light, Gray, Pink, High contrast).
// One fresh isolated app per theme (settings seeded in the temp data folder). The dialog is opened by dropping a synthetic
// file on the Library (dialog only; nothing is imported, no real file is touched).
//   npm run build ; node planning/app/checks/sec-import-remove-original-ui.mjs
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const out = []
const log = (name, pass, detail) => {
  out.push({ name, pass, detail })
  console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail))
}
const clickJs = `const clk = (el) => { for (const t of ['pointerdown','mousedown','pointerup','mouseup','click']) el.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })) };`
const themes = [
  ['mirage', false],
  ['studio', false],
  ['hardware', false],
  ['light', false],
  ['gray', false],
  ['pink', false],
  ['mirage', true]
]

const measure = `
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const box = [...document.querySelectorAll('fieldset.lib-dupes')].find((f) => f.querySelector('legend')?.textContent.startsWith('Originals'));
if (!box) return { error: 'no Originals box' };
const cb = box.querySelector('input[type=checkbox]');
if (!cb.checked) cb.click();
await wait(400);
const warn = box.querySelector('p.warn');
const dlg = box.closest('[role=dialog], .modal, .dialog') ?? box.parentElement;
const dr = dlg.getBoundingClientRect();
const clipped = [...box.querySelectorAll('input,label,p')].filter((n) => { const r = n.getBoundingClientRect(); return r.width === 0 || r.right > dr.right + 1 || r.left < dr.left - 1 || r.bottom > innerHeight; }).length;
const parse = (c) => c.match(/[\\d.]+/g).slice(0, 3).map(Number);
const bgOf = (n) => { while (n) { const c = getComputedStyle(n).backgroundColor; const m = c.match(/[\\d.]+/g); if (m && (m.length < 4 || Number(m[3]) > 0.9)) return parse(c); n = n.parentElement } return [0, 0, 0] };
const lum = (rgb) => { const f = rgb.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }); return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2] };
const fg = warn ? parse(getComputedStyle(warn).color) : [0, 0, 0], bg = bgOf(warn ?? box);
const ratio = (Math.max(lum(fg), lum(bg)) + 0.05) / (Math.min(lum(fg), lum(bg)) + 0.05);
const d = document.documentElement.dataset;
return { theme: d.theme, skin: d.skin ?? null, contrastAttr: d.contrast ?? null, warnShown: !!warn && warn.getBoundingClientRect().height > 0, clipped, contrast: Math.round(ratio * 100) / 100, radios: box.querySelectorAll('input[type=radio]').length }`

let idx = 0
for (const [theme, hc] of themes) {
  const label = hc ? 'high-contrast' : theme
  let app
  try {
    app = await startFresh({
      port: 9392 + idx++,
      initialSettings: { ui: { appearance: hc ? { theme, accent: 'mirage', highContrast: true } : { theme, accent: 'mirage' } } }
    })
    await wait(1500)
    await app.ev(`${clickJs} const b = [...document.querySelectorAll('button,[role=tab]')].find((x) => x.textContent.trim() === 'Library'); if (b) clk(b); await new Promise((r) => setTimeout(r, 1000)); return !!b`)
    await app.ev(`await window.api.library.create(); await new Promise((r) => setTimeout(r, 1500)); return 1`, 60000)
    await app.ev(`window.resizeTo(1280, 900); return 1`)
    await wait(800)
    const opened = await app.ev(`
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const dt = new DataTransfer(); dt.items.add(new File(['x'], 'sample.png', { type: 'image/png' }));
const el = document.querySelector('.library-ws');
if (!el) return false;
for (const t of ['dragenter', 'dragover', 'drop']) el.dispatchEvent(new DragEvent(t, { bubbles: true, cancelable: true, dataTransfer: dt }));
await wait(700);
return !!document.querySelector('.lib-dupes')`)
    if (!opened) {
      log(`${label}: dialog opens`, false)
      continue
    }
    const res = await app.ev(measure)
    const themeApplied = hc ? res.contrastAttr != null : res.skin === theme
    log(`${label}: theme applied, readable warning, no clipped controls`, !res.error && themeApplied && res.warnShown && res.clipped === 0 && res.contrast >= 4.5 && res.radios === 2, res)
    await app.shot(path.join(shotsDir, `sec-import-remove-original-${label}.png`))
  } catch (e) {
    log(`${label}: script`, false, String(e))
  } finally {
    if (app) await app.stop()
  }
}
console.log(JSON.stringify({ failed: out.filter((o) => !o.pass).map((o) => o.name) }))
