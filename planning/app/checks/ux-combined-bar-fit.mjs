// check: oneoff owner=ux-combined-bar-fit retire-after=never
// UX-combined-bar-fit-one-export (F2+F3): at 1366x768 Music Video with a loaded project shows full
// "Export video" + AI; one primary export per studio (no Export page tab); Music "Export mix".
// Themes: mirage / light / hc. Run after `npm run build`:
//   powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-combined-bar-fit.mjs
import path from 'node:path'
import { readFileSync, writeFileSync } from 'node:fs'
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'

const fails = []
const size = '1366x768'
const THEMES = [
  { id: 'mirage', skin: 'mirage', contrast: false },
  { id: 'light', skin: 'light', contrast: false },
  { id: 'hc', skin: 'mirage', contrast: true }
]
const setTheme = (t) =>
  `const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.skin === 'light' ? 'light' : 'dark')}; ${t.contrast ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 400)); return true`

const probe = `
const bar = document.querySelector('.studio-bar');
if (!bar) return { bar: false };
const vis = (el) => {
  if (!el) return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && r.left >= -0.5 && r.right <= innerWidth + 0.5;
};
const fullText = (el) => {
  if (!el || !vis(el)) return false;
  const r = el.getBoundingClientRect();
  return el.scrollWidth <= r.width + 1;
};
const exportVideo = bar.querySelector('[data-testid="export-video-btn"]');
const exportMix = bar.querySelector('[data-testid="export-mix-btn"]');
const exportTab = bar.querySelector('[data-testid="export-tab"]');
const ai = bar.querySelector('[data-testid="assistant-btn"]');
const transport = bar.querySelector('[data-testid="studio-transport-slot"]');
const pageTabs = [...bar.querySelectorAll('.page-tabs button')].map((b) => b.textContent.trim());
const clipped = [...bar.querySelectorAll('button')].filter((b) => {
  const r = b.getBoundingClientRect();
  return r.width > 0 && (r.right > innerWidth + 0.5 || r.left < -0.5);
}).map((b) => b.textContent.trim() || b.getAttribute('aria-label'));
// U1 (3490z1): drawn left-to-right order of the action cluster (switch, estimate, Export, More, AI).
const leftOf = (el) => (vis(el) ? el.getBoundingClientRect().left : null);
const actions = [
  ['mode', bar.querySelector('.mode-switch:not(.studio-switch)')],
  ['estimate', bar.querySelector('[data-testid="studio-estimate"], .toolbar-estimate')],
  ['export', exportVideo || exportMix],
  ['more', bar.querySelector('.more-btn')],
  ['assistant', ai]
].map(([k, el]) => [k, leftOf(el)]).filter(([, x]) => x !== null).sort((a, b) => a[1] - b[1]).map(([k]) => k);
return {
  bar: true,
  actions,
  studio: bar.dataset.studio || null,
  exportVideo: vis(exportVideo),
  exportVideoFull: fullText(exportVideo),
  exportVideoText: exportVideo?.textContent.trim() ?? null,
  exportMix: vis(exportMix),
  exportMixText: exportMix?.textContent.trim() ?? null,
  exportTab: !!exportTab,
  ai: vis(ai),
  // L1 (3490z1): the transport counts only when it is drawn (non-zero rect inside the window), so the shot shows what the JSON claims.
  transport: vis(transport),
  transportMode: transport?.dataset.transport ?? null,
  timecode: transport?.dataset.timecode ?? null,
  pageTabs,
  clipped,
  overflowX: bar.scrollWidth > bar.clientWidth + 1
};`

const ORDER = ['mode', 'estimate', 'export', 'more', 'assistant']
const orderProblems = (actions) => {
  const want = ORDER.filter((k) => actions.includes(k))
  return actions.join(',') === want.join(',') ? [] : [`action order ${actions.join(',')} (want ${want.join(',')})`]
}

const app = await startFresh({ port: 9491, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size } })
const click = (sel) =>
  app.ev(`const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return false; el.click(); await new Promise((r) => setTimeout(r, 700)); return true`)
const clickText = (sel, text) =>
  app.ev(
    `const el = [...document.querySelectorAll(${JSON.stringify(sel)})].find((b) => b.textContent.trim().startsWith(${JSON.stringify(text)})); if (!el) return false; el.click(); await new Promise((r) => setTimeout(r, 700)); return true`
  )
const studio = async (id) => {
  if (await click(`[data-studio="${id}"]`)) return true
  if (!(await click('[aria-label^="Page:"]'))) return false
  const label = { video: 'Video Studio', music: 'Music Studio', combined: 'Music Video' }[id]
  return app.ev(
    `const el = [...document.querySelectorAll('[role^="menuitem"]')].find((b) => b.textContent.trim().replace(/^●\\s*/, '').startsWith(${JSON.stringify(label)})); if (!el) return false; el.click(); await new Promise((r) => setTimeout(r, 900)); return true`
  )
}

try {
  await wait(1500)
  // L1 (3490z1): Music Video draws its bar transport only for a project with video AND music. Take the default song of a
  // new music project (as arch-b2-slice.mjs does) and put it into the test project.
  await app.ev(`const until = async (f, ms) => { for (let i = 0; i < ms / 50; i++) { const v = f(); if (v) return v; await new Promise((r) => setTimeout(r, 50)) } return null };
const card = await until(() => document.querySelector('[data-hub="new-music"]'), 10000); if (!card) return false;
card.click();
const ok = await until(() => document.querySelector('[data-testid="nm-create"]'), 5000); if (!ok) return false;
ok.click();
return !!(await until(() => /Music/.test(document.querySelector('.studio-bar .studio-pill')?.textContent ?? '') || null, 10000));`, 30000)
  await wait(1000)
  await studio('video')
  await wait(1500)
  const music = await app.ev(`for (let i = 0; i < 100; i++) { const s = (await window.api.getSession())?.project?.music ?? window.__mmPreview?.project?.music; if (s) return JSON.parse(JSON.stringify(s)); await new Promise((r) => setTimeout(r, 50)) } return null`, 15000)
  if (!music) throw new Error('no default song')
  const file = await app.makeProject({
    name: 'bar-fit',
    resolution: '1280x720',
    fps: 30,
    sceneLength: 2,
    panels: [
      { rect: { x: 0, y: 0, w: 0.6, h: 0.6 }, media: 'images/photo01.png' },
      { rect: { x: 0.4, y: 0.4, w: 0.6, h: 0.6 }, media: 'images/photo02.png' }
    ]
  })
  const proj = JSON.parse(readFileSync(file, 'utf8'))
  proj.music = music
  writeFileSync(file, JSON.stringify(proj))
  await app.open(file, { music: true })
  await wait(2500)

  if (!(await studio('combined'))) fails.push('cannot reach Music Video')
  else {
    await clickText('[role="radio"], button', 'Advanced')
    await wait(600)
    const r = await app.ev(probe)
    const problems = []
    if (!r.bar) problems.push('no studio bar')
    else {
      if (r.exportTab) problems.push('Export page tab still present')
      if (r.pageTabs.includes('Export')) problems.push('Export still in page tabs')
      if (!r.exportVideo) problems.push('Export video missing/clipped')
      if (!r.exportVideoFull) problems.push(`Export video truncated (${r.exportVideoText})`)
      if (r.exportVideoText !== 'Export video') problems.push(`Export label "${r.exportVideoText}"`)
      if (!r.ai) problems.push('AI missing/clipped')
      if (!r.transport) problems.push('combined transport slot missing')
      problems.push(...orderProblems(r.actions))
      if (r.clipped.length) problems.push(`clipped: ${r.clipped.join(',')}`)
      if (r.overflowX) problems.push('studio bar overflow-x')
    }
    console.log(problems.length ? 'FAIL' : 'PASS', 'combined', JSON.stringify(r), problems.join('; '))
    if (problems.length) fails.push(`combined: ${problems.join('; ')}`)
    for (const t of THEMES) {
      await app.ev(setTheme(t))
      await app.shot(path.join(shotsDir, `ux-combined-bar-fit-musicvideo-${t.id}-1366.png`))
    }
  }

  if (!(await studio('video'))) fails.push('cannot reach Video')
  else {
    await clickText('[role="radio"], button', 'Advanced')
    await wait(400)
    const r = await app.ev(probe)
    const problems = []
    if (!r.exportVideo || r.exportVideoText !== 'Export video') problems.push(`Video export "${r.exportVideoText}"`)
    if (r.exportTab || r.pageTabs.includes('Export')) problems.push('Video still has Export tab')
    if (!r.ai) problems.push('Video AI missing')
    problems.push(...orderProblems(r.actions))
    if (!r.actions.includes('mode')) problems.push('Video Advanced: Quick|Advanced not on the bar at 1366')
    console.log(problems.length ? 'FAIL' : 'PASS', 'video', JSON.stringify(r), problems.join('; '))
    if (problems.length) fails.push(`video: ${problems.join('; ')}`)
    for (const t of THEMES) {
      await app.ev(setTheme(t))
      await app.shot(path.join(shotsDir, `ux-combined-bar-fit-video-${t.id}-1366.png`))
    }
  }

  if (!(await studio('music'))) fails.push('cannot reach Music')
  else {
    await wait(500)
    const r = await app.ev(probe)
    const problems = []
    if (!r.exportMix || r.exportMixText !== 'Export mix') problems.push(`Music export "${r.exportMixText}"`)
    if (r.exportVideo) problems.push('Music has Export video')
    console.log(problems.length ? 'FAIL' : 'PASS', 'music', JSON.stringify(r), problems.join('; '))
    if (problems.length) fails.push(`music: ${problems.join('; ')}`)
    for (const t of THEMES) {
      await app.ev(setTheme(t))
      await app.shot(path.join(shotsDir, `ux-combined-bar-fit-music-${t.id}-1366.png`))
    }
  }
} catch (e) {
  fails.push(String(e))
}
await app.stop()
console.log(fails.length ? `FAILED: ${fails.join(' | ')}` : 'ALL PASS')
process.exit(fails.length ? 1 : 0)
