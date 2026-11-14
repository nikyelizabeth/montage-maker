// check: oneoff owner=arch-b2-slice retire-after=never
// ARCH-B2 vertical slice (ADR-001 §6, audit §6): the Music Video bar and its docking now read the framework contracts
// (studioRegistry descriptor + advanced-grid template). Checks, in the built app:
//  - bar at 1024x768 / 1366x768 / 1440x900 / 1920x1080: page pill, studio tabs, centre transport slot, estimate, one
//    "Export video", AI or More, nothing clipped, no bar overflow; data-transport/data-timecode recorded;
//  - at 1440x900: fold + show of left/right/bottom; splitter keyboard (Arrow grows/shrinks); Timeline pop-out → detached rail
//    → Dock back; Video ↔ Music Video ↔ Music ↔ Video keeps each studio's layout; preset builtin-combined-production applies.
// Run after `npm run build`:
//   powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/arch-b2-slice.mjs
import path from 'node:path'
import { readFileSync, writeFileSync } from 'node:fs'
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'

const fails = []
const results = {}
const SIZES = ['1024x768', '1366x768', '1440x900', '1920x1080']

const barProbe = `
const bar = document.querySelector('.studio-bar');
if (!bar) return { bar: false };
const vis = (el) => { if (!el) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.left >= -0.5 && r.right <= innerWidth + 0.5; };
const t = (sel) => bar.querySelector(sel);
const transport = t('[data-testid="studio-transport-slot"]');
const exportBtns = [...bar.querySelectorAll('[data-testid="export-video-btn"], [data-testid="export-mix-btn"]')];
const clipped = [...bar.querySelectorAll('button')].filter((b) => { const r = b.getBoundingClientRect(); return r.width > 0 && (r.right > innerWidth + 0.5 || r.left < -0.5); }).map((b) => b.textContent.trim() || b.getAttribute('aria-label'));
const order = [...bar.children].map((c) => c.dataset.testid || c.className.split(' ')[0] || c.tagName);
return {
  bar: true,
  pill: vis(bar.querySelector('[aria-label^="Page:"]')),
  tabs: [...bar.querySelectorAll('[data-studio]')].filter(vis).length,
  transport: !!transport, transportMode: transport?.dataset.transport ?? null, timecode: transport?.dataset.timecode ?? null,
  estimate: vis(t('[data-testid="studio-estimate"]')),
  exports: exportBtns.length, exportText: exportBtns[0]?.textContent.trim() ?? null, exportVisible: vis(exportBtns[0]),
  ai: vis(t('[data-testid="assistant-btn"]')), more: vis(t('.more-btn')),
  clipped, overflowX: bar.scrollWidth > bar.clientWidth + 1, order
};`

const start = async (size) => {
  const app = await startFresh({ port: 9493, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size } })
  await wait(1500)
  // Music Video shows its workspace only when the project has video AND music: take the default song of a new music
  // project (as arch-audit-perf-baseline.mjs does) and put it into the test project.
  await app.ev(`const until = async (f, ms) => { for (let i = 0; i < ms / 50; i++) { const v = f(); if (v) return v; await new Promise((r) => setTimeout(r, 50)) } return null };
const card = await until(() => document.querySelector('[data-hub="new-music"]'), 10000); if (!card) return false;
card.click();
const ok = await until(() => document.querySelector('[data-testid="nm-create"]'), 5000); if (!ok) return false;
ok.click();
return !!(await until(() => /Music/.test(document.querySelector('.studio-bar .studio-pill')?.textContent ?? '') || null, 10000));`, 30000)
  await wait(1000)
  await helpers(app).studio('video')
  await wait(1500)
  const music = await app.ev(`for (let i = 0; i < 100; i++) { const s = (await window.api.getSession())?.project?.music ?? window.__mmPreview?.project?.music; if (s) return JSON.parse(JSON.stringify(s)); await new Promise((r) => setTimeout(r, 50)) } return null`, 15000)
  if (!music) throw new Error('no default song')
  const file = await app.makeProject({
    name: `b2-${size}`,
    resolution: '1280x720',
    fps: 30,
    sceneLength: 2,
    panels: [
      { rect: { x: 0, y: 0, w: 0.6, h: 0.6 }, media: 'images/photo01.png' },
      { rect: { x: 0.4, y: 0.4, w: 0.6, h: 0.6 }, media: 'images/photo02.png' }
    ]
  })
  const p = JSON.parse(readFileSync(file, 'utf8'))
  p.music = music
  writeFileSync(file, JSON.stringify(p))
  await app.open(file, { music: true })
  await wait(2500)
  return app
}

const helpers = (app) => {
  const click = (sel, ms = 700) => app.ev(`const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return false; el.click(); await new Promise((r) => setTimeout(r, ${ms})); return true`)
  const clickText = (sel, text) => app.ev(`const el = [...document.querySelectorAll(${JSON.stringify(sel)})].find((b) => b.textContent.trim().startsWith(${JSON.stringify(text)})); if (!el) return false; el.click(); await new Promise((r) => setTimeout(r, 700)); return true`)
  const studio = async (id) => {
    if (await click(`.studio-bar [data-studio="${id}"]`, 1200)) return true
    if (!(await click('[aria-label^="Page:"]'))) return false
    const label = { video: 'Video Studio', music: 'Music Studio', combined: 'Music Video' }[id]
    return app.ev(`const el = [...document.querySelectorAll('[role^="menuitem"]')].find((b) => b.textContent.trim().replace(/^●\\s*/, '').startsWith(${JSON.stringify(label)})); if (!el) return false; el.click(); await new Promise((r) => setTimeout(r, 1200)); return true`)
  }
  const advanced = async () => {
    if (await clickText('[role="radio"], .studio-bar button', 'Advanced')) return wait(600)
    // Below 1100 px Quick|Advanced lives in the bar's More menu.
    if (!(await click('.studio-bar .more-btn', 500))) return
    await app.ev(`const el = [...document.querySelectorAll('[role^="menuitem"]')].find((b) => b.textContent.trim().replace(/^[●•✓\\s]+/, '') === 'Advanced'); if (el) el.click(); await new Promise((r) => setTimeout(r, 800)); return !!el`)
  }
  const regions = () => app.ev(`return {
    left: document.querySelector('.region.left .region-folded') ? 'folded' : document.querySelector('.region.left .detached-rail') ? 'detached' : document.querySelector('.region.left .region-head') ? 'docked' : 'none',
    right: document.querySelector('.region.right .region-folded') ? 'folded' : document.querySelector('.region.right .detached-rail') ? 'detached' : document.querySelector('.region.right .region-head') ? 'docked' : 'none',
    bottom: document.querySelector('.region.bottom .region-folded') ? 'folded' : document.querySelector('.region.bottom .detached-rail') ? 'detached' : document.querySelector('.region.bottom .region-head') ? 'docked' : 'none',
    combinedCard: !!document.querySelector('.region.right .combined-inspector-card, [data-testid="combined-inspector-card"]')
  }`)
  return { click, clickText, studio, advanced, regions }
}

for (const size of SIZES) {
  let app = null
  try {
    app = await start(size)
    const h = helpers(app)
    if (!(await h.studio('combined'))) throw new Error('cannot reach Music Video')
    await h.advanced()
    const r = await app.ev(barProbe)
    const problems = []
    if (!r.bar) problems.push('no studio bar')
    else {
      if (!r.pill) problems.push('page pill hidden')
      if (!r.transport) problems.push('centre transport slot missing')
      if (r.exports !== 1 || r.exportText !== 'Export video' || !r.exportVisible) problems.push(`export ${r.exports}× "${r.exportText}" visible=${r.exportVisible}`)
      if (!r.estimate) problems.push('estimate hidden (must stay >= 1024)')
      if (!r.ai && !r.more) problems.push('AI neither on the bar nor in More')
      if (r.clipped.length) problems.push(`clipped: ${r.clipped.join(',')}`)
      if (r.overflowX) problems.push('bar overflow-x')
    }
    results[`bar-${size}`] = { ...r, problems }
    console.log(problems.length ? 'FAIL' : 'PASS', `bar ${size}`, JSON.stringify(r), problems.join('; '))
    if (problems.length) fails.push(`bar ${size}: ${problems.join('; ')}`)
    await app.shot(path.join(shotsDir, `arch-b2-musicvideo-${size}.png`))

    if (size === '1440x900') {
      // Fold and show each side region.
      for (const [side, title] of [['left', 'Library'], ['right', 'Properties'], ['bottom', 'Timeline']]) {
        const hid = await h.click(`.region.${side} [aria-label="Hide ${title}"]`)
        const folded = (await h.regions())[side]
        const shown = await h.click(`.region.${side} [aria-label="Show ${title}"]`)
        const back = (await h.regions())[side]
        const ok = hid && folded === 'folded' && shown && back === 'docked'
        results[`fold-${side}`] = { hid, folded, shown, back }
        console.log(ok ? 'PASS' : 'FAIL', `fold ${side}`, JSON.stringify(results[`fold-${side}`]))
        if (!ok) fails.push(`fold ${side}: ${JSON.stringify(results[`fold-${side}`])}`)
      }
      // Splitter keyboard: Library size separator grows with ArrowRight, shrinks with ArrowLeft.
      const sp = await app.ev(`
const s = document.querySelector('[role="separator"][aria-label="Library size"]');
if (!s) return null;
const v0 = Number(s.getAttribute('aria-valuenow'));
s.focus();
s.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
await new Promise((r) => setTimeout(r, 400));
const v1 = Number(document.querySelector('[role="separator"][aria-label="Library size"]').getAttribute('aria-valuenow'));
document.querySelector('[role="separator"][aria-label="Library size"]').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
await new Promise((r) => setTimeout(r, 400));
const v2 = Number(document.querySelector('[role="separator"][aria-label="Library size"]').getAttribute('aria-valuenow'));
const min = Number(s.getAttribute('aria-valuemin')), max = Number(s.getAttribute('aria-valuemax'));
return { v0, v1, v2, min, max };`)
      const spOk = sp && sp.v1 > sp.v0 && sp.v2 === sp.v0 && sp.min === 240 && sp.max === 900
      results.splitter = sp
      console.log(spOk ? 'PASS' : 'FAIL', 'splitter keyboard', JSON.stringify(sp))
      if (!spOk) fails.push(`splitter: ${JSON.stringify(sp)}`)
      // Timeline region pop-out, then dock back from the rail.
      const popped = await h.click('.region.bottom [aria-label="Show Timeline in its own window"]', 2500)
      const views = (await app.targets()).map((t) => t.url).filter((u) => /view=/.test(u))
      const afterPop = (await h.regions()).bottom
      await app.shot(path.join(shotsDir, 'arch-b2-musicvideo-timeline-detached-1440.png'))
      const docked = await h.click('.region.bottom [aria-label="Dock Timeline back"]', 2500)
      const afterDock = (await h.regions()).bottom
      const viewsAfter = (await app.targets()).map((t) => t.url).filter((u) => /view=/.test(u))
      const popOk = popped && views.some((u) => /view=timeline/.test(u)) && afterPop === 'detached' && docked && afterDock === 'docked' && !viewsAfter.some((u) => /view=timeline/.test(u))
      results.popOut = { popped, views, afterPop, docked, afterDock, viewsAfter }
      console.log(popOk ? 'PASS' : 'FAIL', 'timeline pop-out/dock', JSON.stringify(results.popOut))
      if (!popOk) fails.push(`pop-out: ${JSON.stringify(results.popOut)}`)
      // Each studio keeps its own layout: fold Properties in Music Video only.
      await h.click('.region.right [aria-label="Hide Properties"]')
      const mvFolded = (await h.regions()).right
      await h.studio('video')
      await h.advanced()
      const videoRight = (await h.regions()).right
      await h.studio('music')
      const musicBar = await app.ev(`return document.querySelector('.studio-bar')?.dataset.studio ?? null`)
      await h.studio('combined')
      await h.advanced()
      const mvBack = (await h.regions()).right
      await h.click('.region.right [aria-label="Show Properties"]')
      await h.studio('video')
      await h.advanced()
      const videoFinal = await h.regions()
      const swOk = mvFolded === 'folded' && videoRight === 'docked' && musicBar === 'music' && mvBack === 'folded'
      results.switch = { mvFolded, videoRight, musicBar, mvBack, videoFinal }
      console.log(swOk ? 'PASS' : 'FAIL', 'switch keeps layouts', JSON.stringify(results.switch))
      if (!swOk) fails.push(`switch: ${JSON.stringify(results.switch)}`)
      // Preset builtin-combined-production (sizes 380/340/280) applies to Music Video.
      await h.studio('combined')
      await h.advanced()
      // As the user does it: menu row → Window → (layouts submenu) → Music Video Production (App.applyPresetById).
      const preset = await app.ev(`
const w = (ms) => new Promise((r) => setTimeout(r, ms));
const press = (el) => { for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) el?.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })); };
const find = (re) => [...document.querySelectorAll('[role^="menuitem"], button')].find((b) => re.test(b.textContent.trim()));
const top = [...document.querySelectorAll('.header-row1 button')].find((b) => b.textContent.trim() === 'View');
if (!top) return { err: 'no View menu' };
press(top); await w(500);
const path = ['View'];
const sub = [...document.querySelectorAll('[role^="menuitem"]')].find((b) => b.textContent.trim().startsWith('Workspace presets'));
if (sub) {
  path.push('Workspace presets');
  sub.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })); sub.dispatchEvent(new PointerEvent('pointerenter', { bubbles: true })); press(sub); await w(600);
}
const item = find(/^Music Video Production/);
if (!item) return { err: 'no preset item', path, items: [...document.querySelectorAll('[role^="menuitem"]')].map((b) => b.textContent.trim().slice(0, 30)).slice(0, 40) };
press(item);
const res = { ok: true, path };
await w(1500);
const s = await window.api.getSettings();
const lib = document.querySelector('[role="separator"][aria-label="Library size"]');
return { ok: res.ok, path: res.path, advanced: { left: s.ui.advanced.left, right: s.ui.advanced.right, bottom: s.ui.advanced.bottom }, workspaceMode: s.ui.workspaceMode, libNow: lib ? Number(lib.getAttribute('aria-valuenow')) : null };`)
      const prOk = preset && !preset.err && preset.advanced.left === 380 && preset.advanced.right === 340 && preset.advanced.bottom === 280
      results.preset = preset
      console.log(prOk ? 'PASS' : 'FAIL', 'preset builtin-combined-production', JSON.stringify(preset))
      if (!prOk) fails.push(`preset: ${JSON.stringify(preset)}`)
      await app.shot(path.join(shotsDir, 'arch-b2-musicvideo-preset-1440.png'))
    }
  } catch (e) {
    fails.push(`${size}: ${String(e)}`)
    console.log('FAIL', size, String(e))
  }
  await app?.stop()
  await wait(2000)
}

writeFileSync(path.join(shotsDir, 'arch-b2-slice.json'), JSON.stringify({ at: new Date().toISOString(), fails, results }, null, 2))
console.log(fails.length ? `FAILED: ${fails.join(' | ')}` : 'ALL PASS')
process.exit(fails.length ? 1 : 0)
