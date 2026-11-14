// check: oneoff owner=162-qa3b-run retire-after=1.6.2
// QA3b-player-scale: media player MP1/MP2 matrix, DPR 2 Library card names, QF2 toolbar at 1280x720, 5,000-item numbers.
// Run (after npm run build): node planning/app/checks/162-qa3b-run.mjs
import { copyFileSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const tm = path.join(process.cwd(), 'planning', 'spikes', 'tm')
const log = []
const note = (k, v) => { log.push([k, v]); console.log(k, typeof v === 'string' ? v : JSON.stringify(v).slice(0, 900)) }
const clickJs = `const clk = (el) => { for (const t of ['pointerdown','mousedown','pointerup','mouseup','click']) el.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })) };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));`
const out = (n) => path.join(shotsDir, `162-qa3-${n}.png`)
let app
const step = async (name, fn) => { try { await fn() } catch (e) { note('FAIL ' + name, String(e.message ?? e).slice(0, 400)) } }

// Generic DevTools session on any target (used for the detached player window and for DPR emulation).
async function session(t) {
  const ws = new WebSocket(t.webSocketDebuggerUrl)
  let id = 0
  const pend = new Map()
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) pend.get(m.id)(m) }
  await new Promise((r) => { ws.onopen = r })
  const send = (method, params = {}) => new Promise((res) => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params })) })
  return {
    send,
    close: () => ws.close(),
    async eval(body) {
      const r = await send('Runtime.evaluate', { expression: `(async () => { ${body} })()`, awaitPromise: true, returnByValue: true })
      if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 300))
      return r.result?.result?.value
    },
    async shot(file) {
      const s = await send('Page.captureScreenshot', { format: 'png', fromSurface: true })
      writeFileSync(file, Buffer.from(s.result.data, 'base64'))
    }
  }
}
const editorTarget = async () => (await app.targets()).find((x) => x.type === 'page' && !/picker|#view|#popout|player|view=/i.test(x.url) && !x.url.includes('#text-worker'))
const playerTarget = async () => (await app.targets()).find((x) => x.type === 'page' && /player/i.test(x.url))
const view = (v) => app.ev(`${clickJs} const b = [...document.querySelectorAll('button')].find((x) => (x.closest('.view-tabs') || x.closest('[role="tablist"]') || x.closest('nav')) && x.textContent.trim().startsWith('${v}')); if (b) clk(b); await sleep(900); return !!b`)

// In-page helpers (as a string prefix for any eval body, docked or detached).
const P = `${clickJs}
const dbl = (el) => el.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true }));
const note = () => document.querySelector('[data-testid="player-note"]')?.textContent ?? null;
const act = async (id) => {
  const pl = document.querySelector('.player');
  if (!document.querySelector('.player-menu')) { const m = [...pl.querySelectorAll('button')].find((b) => /Actions/.test(b.textContent)); clk(m); await sleep(200) }
  const b = document.querySelector('.player-menu [data-action="' + id + '"]');
  if (!b) return { id, missing: true, have: [...document.querySelectorAll('.player-menu [data-action]')].map((x) => x.dataset.action), menu: !!document.querySelector('.player-menu'), buttons: [...pl.querySelectorAll('.player-head button')].map((x) => x.textContent.trim()) };
  if (b.disabled) return { id, disabled: true, why: b.title };
  clk(b); await sleep(900);
  return { id, note: note() };
};
const state = () => {
  const pl = document.querySelector('.player'); if (!pl) return null;
  const v = pl.querySelector('video'), a = pl.querySelector('audio'), i = pl.querySelector('img.player-media');
  return { title: pl.querySelector('.player-title')?.textContent, count: pl.querySelector('.player-count')?.textContent, kind: v ? 'video' : a ? 'audio' : i ? 'img' : 'none',
    t: (v ?? a)?.currentTime ?? null, paused: (v ?? a)?.paused ?? null, dur: (v ?? a)?.duration ?? null, ready: v ? v.readyState : null, imgOk: i ? i.naturalWidth > 0 : null,
    error: pl.querySelector('.player-error')?.textContent ?? null, range: pl.querySelector('[data-testid="player-range"]')?.textContent ?? null };
};`
const open = (name) => app.ev(`${P} const nm = ${JSON.stringify(name)}; const c = [...document.querySelectorAll('.lib-card')].find((x) => (x.getAttribute('aria-label') || '').toLowerCase().includes(nm)); if (!c) return false; dbl(c); await sleep(1500); return true`)
const ev = (body, ms) => app.ev(`${P}\n${body}`, ms)

try {
  app = await startFresh({ port: 9392 })
  const lib = await app.makeLibrary(['images/photo01.png', 'images/photo02.png', 'images/photo03.png', 'images/photo04.png', 'videos/clip01.mp4', 'videos/clip02.mp4', 'videos/clip03.mp4', 'gif/animated.gif', 'gif/still.gif'])
  note('library', lib)
  // A linked item whose file disappears afterwards (missing-file check).
  const gone = path.join(tmpdir(), 'mm-h1', `qa3b-gone-${Date.now()}.png`)
  mkdirSync(path.dirname(gone), { recursive: true })
  copyFileSync(path.join(tm, 'images', 'photo05.png'), gone)
  await app.ev(`await window.api.library.import([${JSON.stringify(gone)}], 'reference', null, false, 'keep'); await new Promise((r) => setTimeout(r, 1200)); return 1`, 30000)
  rmSync(gone, { force: true })
  await app.open(path.join(tm, 'f1-long.montage.json'))
  await view('Library')

  // ---- DPR 2 Library card names + QF2 toolbar at 1280x720 ----
  await step('dpr2-cards', async () => {
    const t = await editorTarget()
    const s = await session(t)
    try {
      for (const [dpr, tag] of [[1, '100'], [2, '200']]) {
        await s.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: dpr, mobile: false })
        await wait(1500)
        const m = await s.eval(`const cards = [...document.querySelectorAll('.lib-card')]; return cards.map((c) => { const r = c.getBoundingClientRect(); const kids = [...c.children].filter((k) => !k.classList.contains('thumb')); const last = kids[kids.length - 1]; const lr = last?.getBoundingClientRect(); return { n: c.getAttribute('aria-label'), clipped: lr ? Math.round((lr.bottom - r.bottom) * 10) / 10 : null, sh: last ? last.scrollHeight - last.clientHeight : null } })`)
        const bad = m.filter((x) => (x.clipped ?? 0) > 1)
        note(`card-names-dpr${tag}`, { cards: m.length, overflowing: bad })
        await s.shot(out(`dpr${tag}-library`))
        if (dpr === 1) {
          note('qf2-toolbar-library-1280', await s.eval(`const tb = document.querySelector('.library-toolbar, .lib-toolbar, [data-lib-toolbar]'); return { h: tb ? Math.round(tb.getBoundingClientRect().height) : null, hOverflow: document.documentElement.scrollWidth > innerWidth + 1 }`))
          await s.shot(out('qf2-1280x720'))
        }
      }
    } finally { await s.send('Emulation.clearDeviceMetricsOverride'); s.close() }
  })

  // ---- Player: docked, each kind ----
  const kinds = [['clip01', 'video'], ['animated', 'gif'], ['photo01', 'image']]
  for (const [nm, k] of kinds) {
    await step('docked-' + k, async () => {
      note(`open-${nm}`, await open(nm))
      await wait(800)
      const a = await ev(`return state()`)
      if (k === 'video') {
        await ev(`const pl = document.querySelector('.player'); const b = [...pl.querySelectorAll('button')].find((x) => x.getAttribute('aria-label') === 'Play' || x.getAttribute('aria-label') === 'Pause'); if (b?.getAttribute('aria-label') === 'Play') clk(b); await sleep(1500); return 1`)
      }
      const b = await ev(`return state()`)
      note(`docked-${k}`, { before: a, after: b })
      await app.shot(out(`player-docked-${k}`))
      await ev(`const x = document.querySelector('.player [aria-label="Close player"]'); if (x) clk(x); await sleep(300); return 1`)
    })
  }
  note('audio-and-animated-webp', 'NOT CHECKED: no audio-only file or animated alpha WebP exists in planning/spikes/tm (agents may not create media). Needs fixtures from the planner.')

  // Missing file
  await step('missing', async () => {
    note('open-missing', await open('qa3b-gone'))
    await wait(1000)
    note('missing-state', await ev(`return state()`))
    await app.shot(out('player-missing'))
    await ev(`const x = document.querySelector('.player [aria-label="Close player"]'); if (x) clk(x); await sleep(300); return 1`)
  })

  // ---- MP2 actions on a video, docked ----
  await step('actions-docked', async () => {
    await view('Library')
    await open('clip02')
    await ev(`const v = document.querySelector('.player video'); if (v) { v.pause(); v.currentTime = 1; } await sleep(500); const pl = document.querySelector('.player'); clk(pl.querySelector('[aria-label="Mark In"]')); const v2 = document.querySelector('.player video'); v2.currentTime = 2; await sleep(500); clk(pl.querySelector('[aria-label="Mark Out"]')); await sleep(300); return 1`)
    note('marks', await ev(`return state()?.range`))
    await view('Montage')
    note('player-still-open-in-montage', await ev(`return state()?.title`))
    const undoJs = `const u = [...document.querySelectorAll('button')].find((b) => /^undo/i.test(b.title || b.getAttribute('aria-label') || '')); return u ? (u.disabled ? 'disabled' : 'ok') + ':' + (u.title || u.getAttribute('aria-label')) : 'no-undo-button'`
    const proj = `const p = window.__mmPreview?.project; return p ? JSON.stringify({ media: p.media.length, ids: p.media.map((m) => m.id) }) : null`
    for (const id of ['addToProject', 'assignToPanel', 'captureFrame', 'setThumbnail', 'addToLibrary', 'showInProjectMedia', 'properties', 'openInSplit', 'showInLibrary']) {
      const before = await app.ev(proj)
      const r = await ev(`return await act(${JSON.stringify(id)})`)
      const after = await app.ev(proj)
      let undone = null
      if (before !== after) {
        await app.ev(`${clickJs} const u = [...document.querySelectorAll('button')].find((b) => /^undo/i.test(b.title || b.getAttribute('aria-label') || '')); if (u) clk(u); await sleep(700); return 1`)
        undone = (await app.ev(proj)) === before
      }
      note(`action-${id}`, { ...r, projectChanged: before !== after, undoRestores: undone, undoBtn: await app.ev(undoJs) })
      if (id === 'openInSplit' || id === 'showInLibrary' || id === 'showInProjectMedia') await app.shot(out(`action-${id}`))
      // back to Montage (where the project can be read) with the player still open for the next action
      await view('Montage')
    }
    await app.shot(out('player-docked-actions'))
  })

  // ---- Detach, then actions through the detached window ----
  await step('detached', async () => {
    await view('Montage')
    const st0 = await ev(`return state()`)
    if (!st0) { await view('Library'); await open('clip03'); await view('Montage') }
    await ev(`const b = [...document.querySelectorAll('.player-head button')].find((x) => /Detach/.test(x.textContent)); if (b) clk(b); await sleep(2500); return 1`)
    const pt = await playerTarget()
    note('detached-target', pt ? pt.url.slice(-60) : 'none')
    if (!pt) return
    const s = await session(pt)
    try {
      await wait(1200)
      const st = await s.eval(`${P} const v = document.querySelector('video'); if (v && v.paused) { const b = [...document.querySelectorAll('button')].find((x) => x.getAttribute('aria-label') === 'Play'); if (b) clk(b) } await sleep(1500); return state()`)
      note('detached-state', st)
      await s.shot(out('player-detached'))
      for (const id of ['addToProject', 'captureFrame', 'setThumbnail', 'properties', 'showInLibrary']) {
        await view('Montage')
        const before = await app.ev(`return (window.__mmPreview?.project.media.length ?? null)`)
        const r = await s.eval(`${P} return await act(${JSON.stringify(id)})`)
        const after = await app.ev(`return (window.__mmPreview?.project.media.length ?? null)`)
        let undone = null
        if (before !== after) {
          await app.ev(`${clickJs} const u = [...document.querySelectorAll('button')].find((b) => /^undo/i.test(b.title || b.getAttribute('aria-label') || '')); if (u) clk(u); await sleep(700); return 1`)
          undone = (await app.ev(`return (window.__mmPreview?.project.media.length ?? null)`)) === before
        }
        note(`detached-action-${id}`, { ...r, mediaBefore: before, mediaAfter: after, undoRestores: undone })
      }
      await app.shot(out('after-detached-actions-editor'))
      await s.eval(`${P} const b = document.querySelector('.player [aria-label="Close player"]'); if (b) clk(b); window.close?.(); return 1`)
    } finally { s.close() }
  })

  // ---- Playback during an export leaves the export unaffected ----
  await step('player-during-export', async () => {
    await app.ev(`${clickJs} const x = document.querySelector('.player [aria-label="Close player"]'); if (x) clk(x); return 1`)
    await view('Library')
    await open('clip01')
    await view('Montage')
    await ev(`const b = [...document.querySelectorAll('.player button')].find((x) => x.getAttribute('aria-label') === 'Pause'); if (b) clk(b); return 1`)
    const before = await app.ev(`return JSON.stringify(window.__mmPreview.project)`)
    const r = await app.ev(`${clickJs}
const project = JSON.parse(JSON.stringify(window.__mmPreview.project));
const id = await window.api.addRenderJob(project, [], { scope: 'all', name: 'qa3b-player', collision: 'replace' });
const c = document.querySelector('.player');
const v = document.querySelector('.player video'); let moved = null;
if (v) { v.currentTime = 0; const b = [...document.querySelectorAll('.player button')].find((x) => x.getAttribute('aria-label') === 'Play'); if (b) clk(b); await sleep(300); const t0 = v.currentTime; await sleep(1500); moved = v.currentTime - t0 }
let job = null;
for (let i = 0; i < 480; i++) { job = (await window.api.jobs.list()).find((j) => j.id === id); if (job && ['done','failed','cancelled'].includes(job.status)) break; await sleep(500); }
return { playerOpened: !!c, playbackAdvancedSec: moved, status: job?.status, error: job?.error ?? null };`, 300000)
    const after = await app.ev(`return JSON.stringify(window.__mmPreview.project)`)
    note('player-during-export', { ...r, projectIdentical: before === after })
    await app.shot(out('player-during-export'))
    await app.ev(`${clickJs} const x = document.querySelector('.player [aria-label="Close player"]'); if (x) clk(x); return 1`)
  })

  // ---- 5,000 items ----
  await step('scale5000', async () => {
    const base = await app.makeProject({ name: 'qa3b-big', sceneLength: 2, panels: [{ rect: { x: 0, y: 0, w: 0.5, h: 1 }, media: 'images/photo01.png' }, { rect: { x: 0.5, y: 0, w: 0.5, h: 1 }, media: 'images/photo02.png' }] })
    const pj = JSON.parse(readFileSync(base, 'utf8'))
    const manyDir = path.join(tm, 'many')
    const files = readdirSync(manyDir).filter((f) => /\.png$/i.test(f)).map((f) => path.join(manyDir, f))
    const proto = pj.media[0]
    const extra = []
    for (let i = 0; i < 5000; i++) extra.push({ ...proto, id: 'big' + i, path: files[i % files.length], name: path.basename(files[i % files.length]), panels: [] })
    pj.media = [...pj.media, ...extra]
    const big = app.path('qa3b-big5000.montage.json')
    writeFileSync(big, JSON.stringify(pj))
    note('big-project', { items: pj.media.length, distinctFiles: files.length })
    const t0 = Date.now()
    await app.open(big)
    note('open-to-loaded-ms', Date.now() - t0)
    await view('Montage')
    const m = await app.ev(`${clickJs}
const t0 = performance.now(); let n = 0; for (let i = 0; i < 100; i++) { n = document.querySelectorAll('.vgrid .vcell').length; if (n) break; await new Promise((r) => requestAnimationFrame(r)) }
const firstPaintMs = Math.round(performance.now() - t0);
const grid = document.querySelector('.vgrid'); const mem0 = performance.memory?.usedJSHeapSize ?? null;
const frames = []; let last = performance.now();
for (let i = 0; i < 120; i++) { grid.scrollTop += 400; await new Promise((r) => requestAnimationFrame(r)); const now = performance.now(); frames.push(now - last); last = now }
frames.sort((a, b) => a - b);
const mounted = document.querySelectorAll('.vgrid .vcell').length;
const sa = [...document.querySelectorAll('button')].find((b) => /select all/i.test(b.textContent));
let selectMs = null, selectedText = null;
if (sa) { const s0 = performance.now(); clk(sa); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); selectMs = Math.round(performance.now() - s0); selectedText = document.body.innerText.match(/[\\d,]+ selected/)?.[0] ?? null }
return { firstPaintMs, mountedAtStart: n, mountedAfterScroll: mounted, frameMedianMs: Math.round(frames[60]), frameP95Ms: Math.round(frames[114]), frameMaxMs: Math.round(frames[119]), selectAllMs: selectMs, selectedText, heapMB: mem0 && Math.round(mem0 / 1048576), heapAfterMB: performance.memory && Math.round(performance.memory.usedJSHeapSize / 1048576), total: grid.scrollHeight };`, 120000)
    note('scale5000', m)
    await app.shot(out('scale5000-montage'))
    await view('Library')
    await app.shot(out('scale5000-library'))
  })
} finally {
  writeFileSync(path.join(shotsDir, '162-qa3b-log.json'), JSON.stringify(log, null, 1))
  if (app) await app.stop()
}
