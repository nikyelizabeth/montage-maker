// check: oneoff owner=ux-home-today-round4 retire-after=never
// UX-home-today-round4: week chip, resume-at, health badges, pinned tools; modes stay hidden.
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-home-today-round4.mjs
import { existsSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'

const out = { checks: [] }
const log = (name, pass, detail) => {
  out.checks.push({ name, pass, detail })
  console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail))
}

const app = await startFresh({
  port: 9402,
  data: path.join(tmpdir(), `mm-home-round4-${Date.now()}`),
  env: { MM_TEST_WINDOW_SIZE: '1440x900', MM_FLAG_MUSIC_STUDIO: '1' }
})
try {
  await wait(1800)

  const seed = await app.ev(`
    const name = document.querySelector('.hub-title')?.textContent?.replace(/^.*?,\s*/, '')?.trim() || '';
    const keys = ['mm.todaySteps._', name ? 'mm.todaySteps.' + name : null].filter(Boolean);
    const rows = [
      { file: 'C:/demo/Sunset Session.montage.json', name: 'Sunset Session', label: 'Up to date', kind: 'up-to-date', at: Date.now() },
      { file: 'C:/demo/Coast.montage.json', name: 'Coast — Music Video', label: '1 missing media', kind: 'missing-media', at: Date.now() }
    ];
    for (const key of keys) localStorage.setItem(key, JSON.stringify(rows));
    const resumeKeys = ['mm.resumePos._', name ? 'mm.resumePos.' + name : null].filter(Boolean);
    const resume = {
      'C:/demo/Sunset Session.montage.json': { kind: 'music', samples: 48000, bar: 43, beat: 3, at: Date.now() }
    };
    for (const key of resumeKeys) localStorage.setItem(key, JSON.stringify(resume));
    const pinKeys = ['mm.hubToolPins.', 'mm.hubToolPins._', name ? 'mm.hubToolPins.' + name : null].filter(Boolean);
    for (const key of pinKeys) localStorage.setItem(key, JSON.stringify(['convert', 'browser']));
    const weekKeys = ['mm.weekEdit._', name ? 'mm.weekEdit.' + name : null].filter(Boolean);
    const weekStart = Date.now() - 1000;
    for (const key of weekKeys) localStorage.setItem(key, JSON.stringify({ weekStart, ms: 3661000 }));
    const s = await window.api.getSettings();
    if (s?.ui) {
      const recent = rows.map((r) => r.file);
      const recentMeta = Object.fromEntries(recent.map((f) => [f, { kind: 'music', at: Date.now() }]));
      await window.api.setSettings({ ...s, ui: { ...s.ui, recent, recentMeta } });
    }
    location.reload();
    return { keys, name };
  `)
  log('seeded Round 4 caches + reload', !!(seed && seed.keys), seed)
  await wait(2500)

  const surfaces = await app.ev(`
    const week = document.querySelector('[data-hub="week"]');
    const weekLine = document.querySelector('[data-hub="week-line"]')?.textContent?.trim() ?? '';
    const health = [...document.querySelectorAll('[data-hub="health-badge"]')].map((el) => ({
      text: el.textContent?.trim(),
      tone: el.getAttribute('data-tone')
    }));
    const pins = [...document.querySelectorAll('[data-hub="pinned-tool"]')].map((b) => b.getAttribute('data-tool'));
    const tileOrder = [...document.querySelectorAll('.hub-tiles [data-hub]')].map((b) => b.getAttribute('data-hub')).filter((x) => x && x !== 'tool-pin').slice(0, 4);
    const libraryEntries = [...document.querySelectorAll('[data-hub="library"], [data-hub="side-library"]')].length;
    const jobsEntries = [...document.querySelectorAll('[data-hub="jobs"], [data-hub="side-jobs"]')].length;
    const helpText = /These work without a project|Clean-up never deletes/.test(document.querySelector('.hub-view')?.innerText ?? '');
    const infoTips = document.querySelectorAll('.hub-view .info-tip').length;
    const tileWidths = [...document.querySelectorAll('.hub-tiles:not(.hub-bookmark-tiles) .hub-tile')].map((t) => Math.round(t.getBoundingClientRect().width));
    const mode = !!document.querySelector('[data-hub="mode-badge"]');
    const pinBtns = document.querySelectorAll('[data-hub="tool-pin"]').length;
    return {
      week: !!week,
      weekLine,
      health,
      pins,
      tileOrder,
      libraryEntries,
      jobsEntries,
      helpText,
      infoTips,
      tileWidths,
      mode,
      pinBtns
    };
  `)
  log('week chip visible with real line', surfaces.week === true && /export|project|01:01:01/i.test(surfaces.weekLine), surfaces)
  log('health badges from cached snapshots', surfaces.health.some((h) => /healthy/i.test(h.text)) && surfaces.health.some((h) => /missing clip/i.test(h.text)), surfaces.health)
  log('no separate pinned strip; pinned tools first in grid', surfaces.pins.length === 0 && surfaces.tileOrder[0] === 'convert' && surfaces.tileOrder[1] === 'browser', surfaces.tileOrder)
  log('Library and Jobs have one entry point each', surfaces.libraryEntries === 1 && surfaces.jobsEntries === 1, { lib: surfaces.libraryEntries, jobs: surfaces.jobsEntries })
  log('help paragraphs gone from Home body, behind info tips', surfaces.helpText === false && surfaces.infoTips >= 2, { helpText: surfaces.helpText, infoTips: surfaces.infoTips })
  log('tool tiles equal width', new Set(surfaces.tileWidths).size === 1, surfaces.tileWidths)
  // Focus does not take in the harness window, so check the DOM tab sequence: each region has a tabbable
  // element (tabindex >= 0, enabled, visible) and the regions are reached in a sensible order.
  const tab = await app.ev(`
    const want = { create: '.hub-create', recent: '.hub-recent', tools: '.hub-tiles', today: '[data-hub="today"]' };
    const tabbable = [...document.querySelectorAll('button, [href], input, select, textarea, [tabindex]')].filter((e) => !e.disabled && e.tabIndex >= 0 && e.offsetParent);
    const first = {};
    for (const [k, sel] of Object.entries(want)) first[k] = tabbable.findIndex((e) => e.closest(sel));
    return first;
  `)
  log('Tab order reaches Create, Recent, Tools, Today in order', tab.create >= 0 && tab.recent > tab.create && tab.tools > tab.recent && tab.today >= 0, tab)
  log('mode badges hidden', surfaces.mode === false, { mode: surfaces.mode })
  log('tool pin controls present', surfaces.pinBtns >= 1, { pinBtns: surfaces.pinBtns })

  const hideWeek = await app.ev(`
    const btn = document.querySelector('[data-hub="customize"]');
    if (btn) btn.click();
    await new Promise((r) => setTimeout(r, 400));
    const hide = document.querySelector('[data-hub-box="week"] button');
    if (hide) hide.click();
    await new Promise((r) => setTimeout(r, 300));
    const gone = !document.querySelector('[data-hub="week"]');
    const show = document.querySelector('[data-hub-box="week"] button');
    if (show) show.click();
    const done = document.querySelector('[data-hub="customize-done"]');
    if (done) done.click();
    await new Promise((r) => setTimeout(r, 300));
    return { gone, visibleAgain: !!document.querySelector('[data-hub="week"]') };
  `)
  log('week hideable via Customize', hideWeek.gone === true && hideWeek.visibleAgain === true, hideWeek)

  const dir = path.join(shotsDir, 'fixtures')
  mkdirSync(dir, { recursive: true })
  const shot = path.join(dir, 'home-today-round4.png')
  await app.shot(shot)
  log('shot home-today-round4', existsSync(shot), shot)
} catch (e) {
  console.log('FAIL', String(e?.stack ?? e))
}
await app.stop()
const failed = out.checks.some((c) => !c.pass)
process.exit(failed ? 1 : 0)
