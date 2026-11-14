// check: oneoff owner=arch-b2-song-bar retire-after=never
// FIX-ARCH-B2 (UIREVIEW-ARCH-B2 #1/#2): the Music Video studio bar with a SONG loaded (fixture:demo --kind combined has a
// tempo map, so the centre slot also shows BAR|BEAT|TICK and the « 1x » rate buttons). Asserts at 1024x768 / 1366x768 /
// 1440x900 / 1920x1080 in mirage, light and hc: one full "Export video", AI or More visible, no clipped bar item, no bar
// overflow-x; and that no preview-toolbar button label wraps. Records measured item widths (for headerLayout's table).
// Run after `npm run build`:
//   powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/arch-b2-song-bar.mjs
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { writeFileSync } from 'node:fs'
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'

const SIZES = (process.env.SIZES || '1024x768,1366x768,1440x900,1920x1080').split(',')
const THEMES = [{ id: 'mirage', skin: 'mirage', contrast: false }, { id: 'light', skin: 'light', contrast: false }, { id: 'hc', skin: 'mirage', contrast: true }]
const setTheme = (t) => `const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.skin === 'light' ? 'light' : 'dark')}; ${t.contrast ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 500)); return true`

const root = path.join(tmpdir(), `mm-b2-song-${Date.now()}`)
const gen = spawnSync('npm run fixture:demo -- --kind combined --out "' + root + '"', { shell: true, cwd: process.cwd(), encoding: 'utf8', maxBuffer: 1 << 24 })
if (gen.status !== 0) { console.log('FAIL fixture', gen.stderr); process.exit(1) }
const proj = path.join(root, 'projects', 'Demo Combined.montage.json')

const probe = `
const bar = document.querySelector('.studio-bar');
if (!bar) return { bar: false };
const vis = (el) => { if (!el) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.left >= -0.5 && r.right <= innerWidth + 0.5; };
const t = (sel) => bar.querySelector(sel);
const exportBtns = [...bar.querySelectorAll('[data-testid="export-video-btn"]')];
const ex = exportBtns[0];
const exFull = !!ex && ex.scrollWidth <= ex.clientWidth + 1;
const clipped = [...bar.querySelectorAll('button, .timecode, .studio-estimate')].filter((b) => { const r = b.getBoundingClientRect(); return r.width > 0 && (r.right > innerWidth + 0.5 || r.left < -0.5 || r.right > bar.getBoundingClientRect().right + 0.5); }).map((b) => (b.textContent.trim() || b.getAttribute('aria-label')).slice(0, 24));
const w = (el) => el ? Math.round(el.getBoundingClientRect().width) : 0;
const slot = t('[data-testid="studio-transport-slot"]');
const widths = { bar: w(bar), mark: w(t('.studio-bar-mark')), pill: w(t('[aria-label^="Page:"]')), tabs: w(t('.studio-switch')), name: w(t('.save-status')), slot: w(slot),
  transportBar: w(slot?.querySelector('.transport-bar')), timecode: w(slot?.querySelector('.timecode:not(.bar-counter)')), bbt: w(slot?.querySelector('.bar-counter')),
  estimate: w(t('[data-testid="studio-estimate"]')), export: w(ex), mode: w(t('.mode-switch')), more: w(t('.more-btn')), ai: w(t('[data-testid="assistant-btn"]')) };
const tb = [...document.querySelectorAll('.preview > .preview-tools button')];
const lh = (b) => parseFloat(getComputedStyle(b).lineHeight) || 16;
const wrapped = tb.filter((b) => b.getBoundingClientRect().width > 0 && b.textContent.trim() && b.getBoundingClientRect().height > lh(b) * 1.8 + 12).map((b) => b.textContent.trim());
const pv = document.querySelector('.region.center');
const tools = document.querySelector('.preview > .preview-tools');
const toolsBox = tools?.getBoundingClientRect();
const toolsClipped = toolsBox ? tb.filter((b) => { const r = b.getBoundingClientRect(); return r.width > 0 && (r.right > toolsBox.right + 0.5 || r.left < toolsBox.left - 0.5); }).map((b) => b.textContent.trim() || b.getAttribute('aria-label')) : [];
const toolsOneLine = tools ? new Set(tb.filter((b) => b.getBoundingClientRect().width > 0).map((b) => Math.round(b.getBoundingClientRect().top / 8))).size <= 1 : null;
const toolsH = toolsBox ? Math.round(toolsBox.height) : 0;
const toolsW = tools ? { box: Math.round(tools.clientWidth), need: tools.scrollWidth, preview: Math.round(document.querySelector('.preview')?.getBoundingClientRect().width ?? 0) } : null;
const pvScroll = [...document.querySelectorAll('.region.center, .region.center *')].filter((e) => { const cs = getComputedStyle(e); return /auto|scroll/.test(cs.overflowX) && e.scrollWidth > e.clientWidth + 1; }).map((e) => e.className.toString().slice(0, 30));
return {
  bar: true, transport: slot?.dataset.transport ?? null, timecode: slot?.dataset.timecode ?? null, bbt: !!slot?.querySelector('.bar-counter'),
  rate: !!slot?.querySelector('[aria-label="Slower"]'),
  estimate: vis(t('[data-testid="studio-estimate"]')), exports: exportBtns.length, exportText: ex?.textContent.trim() ?? null, exportVisible: vis(ex), exFull,
  ai: vis(t('[data-testid="assistant-btn"]')), more: vis(t('.more-btn')),
  clipped, overflowX: bar.scrollWidth > bar.clientWidth + 1, widths, toolbarButtons: tb.length, wrapped,
  pvOverflowX: pv ? pv.scrollWidth > pv.clientWidth + 1 : null, toolsClipped, toolsOneLine, toolsH, toolsW, pvScroll,
  dataStudio: document.querySelector('.advanced')?.dataset.studio ?? null, bars: slot?.dataset.bars ?? null
};`

const fails = []
const results = {}
for (const size of SIZES) {
  let app = null
  try {
    app = await startFresh({ port: 9494, data: path.join(root, `profile-${size}`), env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size } })
    await wait(1500)
    await app.open(proj, { music: true })
    await wait(2500)
    await app.ev(`
      const w = (ms) => new Promise((r) => setTimeout(r, ms));
      let b = document.querySelector('.studio-bar [data-studio="combined"]');
      if (!b) { document.querySelector('[aria-label^="Page:"]')?.click(); await w(400); b = [...document.querySelectorAll('[role^="menuitem"]')].find((x) => /^●?\\s*Music Video/.test(x.textContent.trim())); }
      b?.click(); await w(1200);
      const adv = [...document.querySelectorAll('[role="radio"], .studio-bar button')].find((x) => x.textContent.trim() === 'Advanced');
      if (adv) adv.click();
      else { document.querySelector('.studio-bar .more-btn')?.click(); await w(400); [...document.querySelectorAll('[role^="menuitem"]')].find((x) => x.textContent.trim().replace(/^[●•✓\\s]+/, '') === 'Advanced')?.click(); }
      await w(2500); return true`, 20000)
    for (const th of THEMES) {
      await app.ev(setTheme(th))
      const r = await app.ev(probe)
      const problems = []
      if (!r.bar) problems.push('no studio bar')
      else {
        if (!r.bbt && size !== '1024x768') problems.push('no BAR|BEAT|TICK (song fixture not loaded?)')
        if (r.exports !== 1 || r.exportText !== 'Export video' || !r.exportVisible || !r.exFull) problems.push(`export ${r.exports}x "${r.exportText}" visible=${r.exportVisible} full=${r.exFull}`)
        if (!r.estimate) problems.push('estimate hidden')
        if (!r.ai && !r.more) problems.push('neither AI nor More visible')
        if (r.clipped.length) problems.push(`clipped: ${r.clipped.join(',')}`)
        if (r.overflowX) problems.push('bar overflow-x')
        if (r.wrapped.length) problems.push(`preview toolbar wraps: ${r.wrapped.join(',')}`)
        if (r.toolsClipped.length) problems.push(`preview toolbar clipped: ${r.toolsClipped.join(',')}`)
        if (r.toolsOneLine === false) problems.push('preview toolbar on more than one line')
        if (r.pvScroll.length) problems.push(`horizontal scroll in preview: ${r.pvScroll.join(',')}`)
      }
      const key = `${size}-${th.id}`
      results[key] = { ...r, problems }
      console.log(problems.length ? 'FAIL' : 'PASS', key, JSON.stringify(r), problems.join('; '))
      if (problems.length) fails.push(`${key}: ${problems.join('; ')}`)
      await app.shot(path.join(shotsDir, `arch-b2-song-${size}-${th.id}.png`))
    }
  } catch (e) {
    fails.push(`${size}: ${String(e)}`)
    console.log('FAIL', size, String(e?.stack ?? e))
  }
  await app?.stop()
  await wait(2000)
}
writeFileSync(path.join(shotsDir, 'arch-b2-song-bar.json'), JSON.stringify({ at: new Date().toISOString(), fails, results }, null, 2))
console.log(fails.length ? `FAILED: ${fails.join(' | ')}` : 'ALL PASS')
process.exit(fails.length ? 1 : 0)
