// check: oneoff owner=arch-audit-perf-baseline retire-after=never
// ARCH-AUDIT-studio-infrastructure: perf baseline for the studio framework vertical slice (B2 must re-run this and compare).
// Measures, on the built app with isolated data under %TEMP%: renderer start-up (navigation timing / FCP), studio switch time
// (pill click -> bar shows the studio + 2 frames), timeline scroll smoothness per studio (programmatic scrollLeft per frame,
// frame gaps over 3 s) and JS heap per studio. Heavy video project: lib/heavy.mjs (100 scenes x 12 panels).
// Run (after npm run build): node planning/app/checks/arch-audit-perf-baseline.mjs [label]
// Writes planning/app/shots/arch-perf-<label>.json and prints it. Numbers are machine-specific: compare runs on one machine only.
import { readFileSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'
import { buildHeavy } from './lib/heavy.mjs'

const label = process.argv[2] ?? 'baseline'
const out = { label, measuredAt: new Date().toISOString(), machine: `${os.cpus()[0].model.trim()} x${os.cpus().length}, ${Math.round(os.totalmem() / 2 ** 30)} GB`, window: '1440x900', results: {}, notes: [] }
const STUDIO = { video: 'Video Studio', music: 'Music Studio', combined: 'Music Video Studio' }
const pct = (a, q) => { const s = [...a].sort((x, y) => x - y); return s.length ? +s[Math.min(s.length - 1, Math.floor(q * s.length))].toFixed(1) : null }

// Pill menu -> studio; resolves when the pill names the studio (or its tab is checked) and two frames were drawn.
const switchTo = (name) => `
const t0 = performance.now();
const p = document.querySelector('.studio-bar .studio-pill'); if (!p) return { err: 'no-pill' };
p.click(); await new Promise((r) => setTimeout(r, 300));
const it = [...document.querySelectorAll('[role="menuitemradio"]')].find((e) => e.textContent.trim().replace(/^[●•✓\\s]+/, '') === ${JSON.stringify(name)});
if (!it) return { err: 'no-item' };
const t1 = performance.now(); it.click();
const want = ${JSON.stringify(name)};
const done = () => { const q = document.querySelector('.studio-bar .studio-pill'); return !!q && (q.textContent.includes(want.replace(' Studio', '')) || (q.getAttribute('aria-label') ?? '').includes(want)) };
for (let i = 0; i < 400 && !done(); i++) await new Promise((r) => setTimeout(r, 5));
await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
return { ms: +(performance.now() - t1).toFixed(1), menuOpenMs: +(t1 - t0).toFixed(1), ok: done() }`

// Scrolls the studio's timeline scroller by `step` px per frame for 3 s; frame gaps > 20 ms count as long frames.
const scroll = (sel) => `
const el = document.querySelector(${JSON.stringify(sel)});
if (!el) return { err: 'no-scroller' };
// Zoom in (Ctrl+wheel, both timelines handle it) until the content is several windows wide.
for (let i = 0; i < 25 && el.scrollWidth < el.clientWidth * 6; i++) { el.dispatchEvent(new WheelEvent('wheel', { deltaY: -120, ctrlKey: true, bubbles: true, cancelable: true, clientX: el.getBoundingClientRect().left + 200, clientY: el.getBoundingClientRect().top + 40 })); await new Promise((r) => setTimeout(r, 60)); }
await new Promise((r) => setTimeout(r, 500));
const max = el.scrollWidth - el.clientWidth; if (max < 50) return { err: 'not-scrollable', scrollWidth: el.scrollWidth, clientWidth: el.clientWidth };
el.scrollLeft = 0; await new Promise((r) => setTimeout(r, 300));
const gaps = []; let last = performance.now(); const end = last + 3000; let dir = 1;
await new Promise((res) => { const tick = () => { const n = performance.now(); gaps.push(n - last); last = n;
  let x = el.scrollLeft + dir * 40; if (x >= max || x <= 0) dir = -dir; el.scrollLeft = Math.max(0, Math.min(max, x));
  if (n < end) requestAnimationFrame(tick); else res(); }; requestAnimationFrame(tick); });
gaps.shift();
const total = gaps.reduce((a, b) => a + b, 0);
return { frames: gaps.length, fps: +(gaps.length / (total / 1000)).toFixed(1), gaps, longFrames: gaps.filter((g) => g > 20).length, scrollWidth: el.scrollWidth, clientWidth: el.clientWidth }`

// ARCH-B1: a full GC before the sample when available (--js-flags=--expose-gc); used heap without it varied 24-36 MB on one build.
const heap = `await new Promise((r) => setTimeout(r, 1500)); if (typeof gc === 'function') { gc(); await new Promise((r) => setTimeout(r, 200)) } const m = performance.memory; return m ? { usedMB: +(m.usedJSHeapSize / 2 ** 20).toFixed(1), totalMB: +(m.totalJSHeapSize / 2 ** 20).toFixed(1), domNodes: document.getElementsByTagName('*').length } : null`

const SCROLLERS = { video: '.tl-scroll', music: '[data-testid="music-lanes"]', combined: '[data-testid="music-lanes"], .tl-scroll' }

let app
try {
  app = await startFresh({ port: 9481, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1440x900' }, args: ['--enable-precise-memory-info', '--js-flags=--expose-gc'] })
  out.gcBeforeHeap = true
  // A new music project gives a default song (tracks); it is merged into the heavy video project so all three studios have content.
  // ARCH-B1: wait for each step instead of fixed sleeps (the first B1 run measured empty Music studios: no song was made).
  const made = await app.ev(`const until = async (f, ms) => { for (let i = 0; i < ms / 50; i++) { const v = f(); if (v) return v; await new Promise((r) => setTimeout(r, 50)) } return null };
const card = await until(() => document.querySelector('[data-hub="new-music"]'), 10000); if (!card) return { err: 'no-new-music-card', hubs: [...document.querySelectorAll('[data-hub]')].map((e) => e.dataset.hub) };
card.click();
const ok = await until(() => document.querySelector('[data-testid="nm-create"]'), 5000); if (!ok) return { err: 'no-nm-create' };
ok.click();
const pill = await until(() => /Music/.test(document.querySelector('.studio-bar .studio-pill')?.textContent ?? '') || null, 10000);
return pill ? { ok: true } : { err: 'not-in-music-studio', dialog: document.querySelector('[role="dialog"], [role="alertdialog"]')?.textContent?.slice(0, 160) ?? null }`, 30000)
  if (made?.err) out.notes.push(`new music: ${JSON.stringify(made)}`)
  await wait(1000)
  // Back to Video (persisted), so the restarts in buildHeavy/open come up in the Video studio.
  await app.ev(switchTo(STUDIO.video), 20000)
  await wait(1500)
  // getSession() is null for a new unsaved project in current builds; the Video editor's live project (test hook
  // window.__mmPreview, mounted in the Video studio only) has the song.
  const music = await app.ev(`for (let i = 0; i < 100; i++) { const s = (await window.api.getSession())?.project?.music ?? window.__mmPreview?.project?.music; if (s) return JSON.parse(JSON.stringify(s)); await new Promise((r) => setTimeout(r, 50)) } return null`, 15000)
  if (!music) out.notes.push('no default song: music/combined scroll has no song content')
  const h = await buildHeavy(app)
  if (music) { const p = JSON.parse(readFileSync(h.file, 'utf8')); p.music = music; writeFileSync(h.file, JSON.stringify(p)) }
  // The heavy project carries the song: open() with `music` waits on the recent list + live music project (fresh.mjs, cp3 of
  // INVESTIGATE-session-null-for-new-music-project), not on the recovery session, which is written up to 60 s later.
  await app.open(h.file, { music: !!music })
  await wait(4000)
  out.results.startup = await app.ev(`const n = performance.getEntriesByType('navigation')[0]; const fcp = performance.getEntriesByName('first-contentful-paint')[0];
return { domContentLoadedMs: n ? +n.domContentLoadedEventEnd.toFixed(1) : null, loadMs: n ? +n.loadEventEnd.toFixed(1) : null, firstContentfulPaintMs: fcp ? +fcp.startTime.toFixed(1) : null }`)
  // Advanced mode: the editable timeline (Quick mode's is read-only and smaller).
  await app.ev(`document.querySelector('[data-mode="advanced"]')?.click(); await new Promise((r) => setTimeout(r, 2500)); return true`)
  out.results.heap = {}
  out.results.scroll = {}
  out.results.heap.video = await app.ev(heap)
  out.results.scroll.video = await app.ev(scroll(SCROLLERS.video), 30000)
  // Studio switch cycle: 5 rounds of Video -> Music -> Music Video -> Video.
  const sw = { music: [], combined: [], video: [] }
  for (let round = 0; round < 5; round++) {
    for (const k of ['music', 'combined', 'video']) {
      const r = await app.ev(switchTo(STUDIO[k]), 20000)
      if (r?.err || !r?.ok) out.notes.push(`switch ${k} round ${round}: ${JSON.stringify(r)}`)
      else sw[k].push(r.ms)
      await wait(800)
      if (round === 0 && k !== 'video') {
        out.results.heap[k] = await app.ev(heap)
        out.results.scroll[k] = await app.ev(scroll(SCROLLERS[k]), 30000)
      }
    }
  }
  out.results.studioSwitch = Object.fromEntries(Object.entries(sw).map(([k, a]) => [k, { n: a.length, p50: pct(a, 0.5), max: pct(a, 1), all: a }]))
  for (const [k, v] of Object.entries(out.results.scroll)) if (v?.gaps) { v.p95GapMs = pct(v.gaps, 0.95); v.maxGapMs = pct(v.gaps, 1); delete v.gaps }
  out.results.heapAfterCycle = await app.ev(heap)
} catch (e) {
  out.error = String(e?.stack ?? e)
} finally {
  await app?.stop()
}
const file = path.join(shotsDir, `arch-perf-${label}.json`)
writeFileSync(file, JSON.stringify(out, null, 2) + '\n')
console.log(JSON.stringify(out, null, 2))
console.log('wrote', file)
process.exitCode = out.error ? 1 : 0
