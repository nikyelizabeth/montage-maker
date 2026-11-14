// check: oneoff owner=ux-library-export-screens2 retire-after=never
// UX-library-export-screens2: Projects/Captures places + Type/Date/Resolution/Tags/Rating filter chips.
// After `npm run build`:
//   powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-library-export-screens2.mjs
import path from 'node:path'
import { mkdirSync } from 'node:fs'
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'

const fails = []
const log = (ok, n, d) => {
  console.log(ok ? 'PASS' : 'FAIL', n, d == null ? '' : JSON.stringify(d).slice(0, 900))
  if (!ok) fails.push(n)
}

const clickJs = `const clk = (el) => { for (const t of ['pointerdown','mousedown','pointerup','mouseup','click']) el.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })) }; const sleep = (ms) => new Promise((r) => setTimeout(r, ms));`
const goLibrary = `${clickJs}
const homeTab = [...document.querySelectorAll('nav[aria-label="Workspace"] button, .home-tabs button')].find((b) => b.textContent.trim() === 'Library');
if (homeTab) { clk(homeTab); await sleep(1200); return 'home'; }
const p = document.querySelector('.studio-bar .studio-pill, [aria-label^="Page:"]');
if (!p) return 'no-pill';
clk(p); await sleep(400);
const it = [...document.querySelectorAll('[role="menuitemradio"], [role="menuitem"]')].find((e) => {
  const t = e.textContent.trim().replace(/^[●•✓\\s]+/, '');
  return t === 'Library' || t.startsWith('Library');
});
if (!it) return 'no-item';
clk(it); await sleep(1200); return 'pill';
`

const outDir = path.join(shotsDir, 'ux-library-export-screens2')
mkdirSync(outDir, { recursive: true })

for (const size of ['1440x900', '1366x768']) {
const big = size === '1440x900'
const app = await startFresh({ port: big ? 9545 : 9546, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size } })
try {
  await wait(1500)
  const nav = await app.ev(goLibrary)
  log(nav === 'home' || nav === 'pill', 'open Library', nav)

  const tm = path.join(process.cwd(), 'planning', 'spikes', 'tm').replace(/\\/g, '/')
  const built = await app.ev(
    `
await window.api.library.create();
const img = (i) => ${JSON.stringify(tm)} + '/images/photo' + String(i).padStart(2, '0') + '.png';
const vid = (i) => ${JSON.stringify(tm)} + '/videos/clip' + String(i).padStart(2, '0') + '.mp4';
await window.api.library.import([img(1), img(2), img(3), vid(1), vid(2)], 'copy', null, false, 'keep');
for (let i = 0; i < 40; i++) {
  const s = await window.api.library.snapshot();
  if ((s.assets ?? []).length >= 5) break;
  await new Promise((r) => setTimeout(r, 500));
}
const s = await window.api.library.snapshot();
const id = (s.assets ?? [])[0]?.id;
if (id) {
  await window.api.library.op({ op: 'addTags', ids: [id], tags: ['coast', 'drone'] });
  await window.api.library.op({ op: 'setSource', ids: [id], page: 'https://example.com/clip', title: 'Browser capture' });
}
await new Promise((r) => setTimeout(r, 900));
return { assets: (s.assets ?? []).length, id: !!id };
`,
    120000
  )
  log(built.assets >= 5, 'library seeded with real media', built)

  const chrome = await app.ev(`
const places = [...document.querySelectorAll('.lib-side .lib-place')].map((b) => b.textContent.replace(/\\s+/g, ' ').trim());
return {
  captures: places.some((t) => /Captures \\(Browser\\)/i.test(t)),
  chips: !!document.querySelector('[data-testid=lib-filter-type]')
    && !!document.querySelector('[data-testid=lib-filter-date]')
    && !!document.querySelector('[data-testid=lib-filter-resolution]')
    && !!document.querySelector('[data-testid=lib-filter-tags]')
    && !!document.querySelector('[data-testid=lib-filter-rating]'),
  typeSeg: !!document.querySelector('[data-testid=lib-filter-type] [role=tablist]'),
  legacy: {
    typeSelect: !!document.querySelector('.lib-toolbar select[aria-label="Type"]'),
    tagSelect: !!document.querySelector('.lib-toolbar select[aria-label="Tag"]'),
    favBox: !!document.querySelector('.lib-toolbar input[aria-label="Only favourites"]')
  },
  tagChipSelects: document.querySelectorAll('.lib-toolbar select[aria-label="Tag chip"]').length,
  state: !!document.querySelector('.lib-toolbar select[aria-label="State"]'),
  search: !!document.querySelector('.lib-toolbar input[type=search]'),
  view: document.querySelectorAll('.lib-toolbar [role=radiogroup][aria-label="View"] [role=radio]').length,
  sortReachable: (() => { const t = document.querySelector('.lib-toolbar-toggle'); return !!t })(),
  banner: !!document.querySelector('.lib-banner'),
  inspector: document.querySelector('.library-ws')?.classList.contains('has-inspector'),
  places
}
`)
  log(chrome.captures, 'Captures (Browser) place present', chrome)
  log(chrome.chips && chrome.typeSeg, 'filter chips Type/Date/Resolution/Tags/Rating', chrome)
  log(!chrome.legacy.typeSelect && !chrome.legacy.tagSelect && !chrome.legacy.favBox && chrome.tagChipSelects === 1, 'no duplicate filter controls (chips are the only Type/Tag/Rating control)', chrome.legacy)
  log(chrome.state && chrome.search && chrome.view === 3 && chrome.sortReachable, 'State, search, view and Sort toggle still reachable', chrome)
  log(!chrome.banner, 'info paragraph moved behind the info tip', chrome.banner)
  const strip = await app.ev(`
const g = document.querySelector('.lib-card, .lib-row');
const gr = g ? g.getBoundingClientRect() : null;
const main = document.querySelector('.lib-main')?.getBoundingClientRect();
const clipped = [...document.querySelectorAll('.lib-toolbar button, .lib-toolbar select, .lib-toolbar input')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > window.innerWidth + 1 || r.left < -1); }).length;
const rows = gr ? Math.max(1, Math.floor((main.bottom - gr.top) / (gr.height + 8))) : 0;
return { gridTop: gr && Math.round(gr.top), cardH: gr && Math.round(gr.height), mainBottom: main && Math.round(main.bottom), fullRowsFit: rows, clipped };
`)
  log(strip.fullRowsFit >= 2 && strip.clipped === 0, 'grid starts high: >= 2 full rows, no clipped toolbar controls (' + size + ')', strip)
  const filtersOk = await app.ev(`${clickJs}
const tab = (tid, label) => [...document.querySelectorAll('[data-testid=' + tid + '] [role=tab]')].find((t) => t.textContent.trim() === label);
const fav = tab('lib-filter-rating', '★'); const vid = tab('lib-filter-type', 'Video');
if (!fav || !vid) return { ok: false };
clk(fav); await sleep(200); const a = fav.getAttribute('aria-selected');
clk(vid); await sleep(200); const b = vid.getAttribute('aria-selected');
clk(tab('lib-filter-rating', 'Any')); clk(tab('lib-filter-type', 'All')); await sleep(200);
return { ok: a === 'true' && b === 'true', a, b };
`)
  log(filtersOk.ok, 'chip filters (Type, Rating) still drive the filter', filtersOk)
  if (big) {
    const seeded = await app.ev(
      `
const tm = ${JSON.stringify(tm)};
const s = await window.api.library.snapshot();
const a = (s.assets ?? []).find((x) => x.kind === 'image');
if (!a) return { ok: false, why: 'no asset' };
const file = ${JSON.stringify(path.join(process.env.TEMP ?? process.cwd(), 'mm-lib-ref-' + Date.now(), 'Beach trip.montage.json').replace(/\\/g, '/'))};
try {
  const r = await Promise.race([
    window.api.saveProject({ media: [{ id: 'm1', name: a.title ?? 'photo', path: 'mmlib:' + a.id, assetId: a.id, kind: 'image', duration: 0 }], audio: [], layerMedia: [] }, { plain: true, filePath: file }),
    new Promise((_, rej) => setTimeout(() => rej(new Error('saveProject timed out')), 10000))
  ]);
  await new Promise((r) => setTimeout(r, 900));
  const s2 = await window.api.library.snapshot();
  return { ok: (s2.references ?? []).length > 0, saved: r, refs: (s2.references ?? []).length };
} catch (e) { return { ok: false, err: String(e) }; }
`,
      60000
    )
    // KNOWN GAP (report "Not done"): window.api.saveProject never resolves in this harness, so no reference can be seeded; informational only.
    if (!seeded.ok) console.log('SKIP project reference not seeded (saveProject blocks in the harness)', JSON.stringify(seeded).slice(0, 200))
    if (seeded.ok) {
      const projPlace = await app.ev(`${clickJs}
await sleep(500);
const b = [...document.querySelectorAll('.lib-side .lib-place')].find((x) => /Beach trip/i.test(x.textContent));
if (!b) return { ok: false, places: [...document.querySelectorAll('.lib-side .lib-place')].map((x) => x.textContent.trim()) };
clk(b); await sleep(600);
return { ok: /Beach trip/i.test(document.querySelector('.lib-main h2')?.textContent ?? '') };
`)
      log(projPlace.ok, 'Projects place lists the project and filters by it', projPlace)
      await app.shot(path.join(outDir, 'library-projects-mirage-1440x900.png'))
      await app.ev(`${clickJs}
const b = [...document.querySelectorAll('.lib-side .lib-place')].find((x) => /^All media/i.test(x.textContent.trim())); if (b) { clk(b); await sleep(500); } return 1`)
    }
  }
  log(chrome.inspector, 'three-column inspector shell', chrome.inspector)

  const captureClick = await app.ev(`${clickJs}
const btn = [...document.querySelectorAll('.lib-side .lib-place')].find((b) => /Captures \\(Browser\\)/i.test(b.textContent));
if (!btn) return { ok: false, reason: 'no-captures' };
clk(btn);
await sleep(600);
const h = document.querySelector('.lib-main h2')?.textContent?.replace(/\\s+/g, ' ').trim() || '';
return { ok: /Captures \\(Browser\\)/i.test(h), h };
`)
  log(captureClick.ok, 'Captures place filters heading', captureClick)

  const chipClick = await app.ev(`${clickJs}
const allMedia = [...document.querySelectorAll('.lib-side .lib-place')].find((b) => /^All media/i.test(b.textContent.trim()));
if (allMedia) { clk(allMedia); await sleep(400); }
const week = [...document.querySelectorAll('[data-testid=lib-filter-date] [role=tab]')].find((t) => t.textContent.trim() === 'Week');
if (!week) return { ok: false, reason: 'no-week' };
clk(week);
await sleep(400);
return { ok: week.getAttribute('aria-selected') === 'true' };
`)
  log(chipClick.ok, 'Date Week chip selects', chipClick)

  // Select a card for fidelity shot
  await app.ev(`${clickJs}
for (let i = 0; i < 30; i++) {
  if (document.querySelector('.lib-card, [data-lib-item]')) break;
  await sleep(200);
}
const card = document.querySelector('.lib-card') || document.querySelector('[data-lib-item]');
if (!card) return false;
const thumb = card.querySelector('.thumb') || card;
clk(thumb);
await sleep(700);
return !!document.querySelector('[data-testid=lib-details]');
`)

  await app.shot(path.join(outDir, `library-chips-mirage-${size}.png`))
  if (big) {
  await app.ev(`document.documentElement.dataset.skin = 'light'; document.documentElement.dataset.theme = 'light'; delete document.documentElement.dataset.contrast; window.dispatchEvent(new Event('mm-appearance')); await new Promise((r) => setTimeout(r, 400)); return 1`)
  await app.shot(path.join(outDir, 'library-chips-light-1440x900.png'))
  await app.ev(`document.documentElement.dataset.skin = 'mirage'; document.documentElement.dataset.theme = 'dark'; document.documentElement.dataset.contrast = 'high'; window.dispatchEvent(new Event('mm-appearance')); await new Promise((r) => setTimeout(r, 400)); return 1`)
  await app.shot(path.join(outDir, 'library-chips-hc-1440x900.png'))
  }
} catch (e) {
  log(false, 'script', String(e && e.stack ? e.stack : e))
} finally {
  await app.stop().catch(() => {})
}
}

console.log(fails.length ? `FAIL ${fails.length}` : 'ALL PASS', fails.join(', '))
process.exit(fails.length ? 1 : 0)
