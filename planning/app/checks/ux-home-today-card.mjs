// check: oneoff owner=ux-home-today-card retire-after=never
// UX-home-today-card CP3: Today card (empty + rows) + Storage card on Home vs HomeV3.
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-home-today-card.mjs
// (after npm run build)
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
  port: 9401,
  data: path.join(tmpdir(), `mm-home-today-${Date.now()}`),
  env: { MM_TEST_WINDOW_SIZE: '1440x900', MM_FLAG_MUSIC_STUDIO: '1' }
})
try {
  await wait(1800)
  const empty = await app.ev(`
    const today = document.querySelector('[data-hub="today"]');
    const emptyEl = document.querySelector('[data-hub="today-empty"]');
    const storage = document.querySelector('[data-hub="side-storage"]');
    return {
      today: !!today,
      empty: !!emptyEl,
      storage: !!storage,
      storageText: storage?.textContent?.slice(0, 160) ?? null
    }
  `)
  log('Today card visible with empty state', empty.today === true && empty.empty === true, empty)
  log('Storage card visible', empty.storage === true, { text: empty.storageText })

  // Seed a real derived-shape cache entry (same schema rememberTodayStep writes) for the board shot.
  const seeded = await app.ev(`
    const name = document.querySelector('.hub-title')?.textContent?.replace(/^.*?,\s*/, '')?.trim() || '';
    const keys = ['mm.todaySteps._', name ? 'mm.todaySteps.' + name : null].filter(Boolean);
    const rows = [
      { file: 'C:/demo/Sunset Session.montage.json', name: 'Sunset Session', label: 'finish Vox comp', kind: 'comp', at: Date.now() },
      { file: 'C:/demo/Coast.montage.json', name: 'Coast — Music Video', label: '1 gap in coverage', kind: 'coverage', at: Date.now() },
      { file: 'C:/demo/Album.montage.json', name: 'Album Cover Drafts', label: 'Up to date', kind: 'up-to-date', at: Date.now() }
    ];
    for (const key of keys) localStorage.setItem(key, JSON.stringify(rows));
    const s = await window.api.getSettings();
    if (s?.ui) {
      const recent = rows.map((r) => r.file);
      await window.api.setSettings({ ...s, ui: { ...s.ui, recent } });
    }
    location.reload();
    return { keys, name };
  `)
  log('seeded Today cache + reload', !!(seeded && seeded.keys), seeded)
  await wait(2500)

  const rows = await app.ev(`
    const list = [...document.querySelectorAll('[data-hub="today-row"]')].map((b) => ({
      name: b.querySelector('.hub-today-name')?.textContent ?? '',
      step: b.querySelector('.hub-today-step')?.textContent ?? '',
      kind: b.getAttribute('data-kind')
    }));
    const tabbable = [...document.querySelectorAll('[data-hub="today-row"]')].every((b) => b.tagName === 'BUTTON');
    return { list, tabbable, count: list.length };
  `)
  log('Today rows rendered from cache', rows.count >= 2 && rows.tabbable === true, rows)

  const hide = await app.ev(`
    const btn = document.querySelector('[data-hub="customize"]');
    if (btn) btn.click();
    await new Promise((r) => setTimeout(r, 400));
    const hideToday = document.querySelector('[data-hub-box="today"] button');
    if (hideToday) hideToday.click();
    await new Promise((r) => setTimeout(r, 300));
    const gone = !document.querySelector('[data-hub="today"]');
    // show again for the shot
    const showToday = document.querySelector('[data-hub-box="today"] button');
    if (showToday) showToday.click();
    const done = document.querySelector('[data-hub="customize-done"]');
    if (done) done.click();
    await new Promise((r) => setTimeout(r, 300));
    return { gone, visibleAgain: !!document.querySelector('[data-hub="today"]') };
  `)
  log('Today hideable via Customize', hide.gone === true && hide.visibleAgain === true, hide)

  const dir = path.join(shotsDir, 'fixtures')
  mkdirSync(dir, { recursive: true })
  const shot = path.join(dir, 'home-today-card.png')
  await app.shot(shot)
  log('shot home-today-card', existsSync(shot), shot)

  const storageShot = path.join(dir, 'home-storage-card.png')
  await app.ev(`document.querySelector('[data-hub="side-storage"]')?.scrollIntoView({ block: 'center' })`)
  await wait(200)
  await app.shot(storageShot)
  log('shot home-storage-card', existsSync(storageShot), storageShot)

  // Review fix: Today directly under Recent, whole card in view without scrolling; one Clean-up button.
  await app.ev(`document.querySelector('.hub-main')?.scrollTo?.(0, 0); window.scrollTo(0, 0); document.querySelector('.hub-view')?.scrollTo?.(0, 0); return true`)
  await wait(200)
  const pos = await app.ev(`
    const t = document.querySelector('[data-hub="today"]');
    const r = document.querySelector('section[aria-label="Recent projects"]');
    const tools = document.querySelector('section[aria-label="Tools"]');
    const tb = t?.getBoundingClientRect(); const rb = r?.getBoundingClientRect(); const ob = tools?.getBoundingClientRect();
    return { todayTop: tb?.top, todayBottom: tb?.bottom, recentBottom: rb?.bottom, toolsTop: ob?.top, vh: innerHeight }`)
  log('Today directly after Recent, before Tools', pos.todayTop >= pos.recentBottom - 1 && pos.todayBottom <= pos.toolsTop + 1, pos)
  log('Today card fully visible without scrolling at 1440x900', pos.todayBottom <= pos.vh, pos)
  const store = await app.ev(`
    const b = document.querySelector('[data-hub="storage-cleanup"]');
    return { one: document.querySelectorAll('[data-hub="storage-cleanup"]').length, oldClear: document.querySelectorAll('[data-hub^="storage-clear-"]').length, bar: !!document.querySelector('[data-hub="storage-bar"]'), disabled: b?.disabled, text: b?.textContent }`)
  log('Storage: single Clean-up button, bar, disabled at 0 B', store.one === 1 && store.oldClear === 0 && store.bar && store.disabled === true, store)
  const THEMES = [{ id: 'mirage', skin: 'mirage', contrast: false }, { id: 'light', skin: 'light', contrast: false }, { id: 'hc', skin: 'mirage', contrast: true }]
  for (const t of THEMES) {
    await app.ev(`const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.skin === 'light' ? 'light' : 'dark')}; ${t.contrast ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 500)); document.querySelector('[data-hub="side-storage"]')?.scrollIntoView({ block: 'center' }); return true`)
    await wait(300)
    const f = path.join(dir, `home-storage-card-${t.id}.png`)
    await app.shot(f)
    log(`shot home-storage-card-${t.id}`, existsSync(f), f)
  }
} catch (e) {
  console.log('FAIL', String(e?.stack ?? e))
}
await app.stop()
const failed = out.checks.some((c) => !c.pass)
process.exit(failed ? 1 : 0)
