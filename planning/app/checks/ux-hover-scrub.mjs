// check: oneoff owner=ux-hover-scrub retire-after=never
// UX-hover-scrub-previews-c: hover-scrub on media cards + timeline clips, play-button arrow keys, audio snippet gating.
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-hover-scrub.mjs
// Requires a current `npm run build`. Isolated data under %TEMP% (startFresh).
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const results = []
const rec = (name, pass, detail) => {
  results.push({ name, pass: !!pass, detail })
  console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '').slice(0, 600))
}
const move = (sel, frac) => `
  const el = document.querySelector(${JSON.stringify(sel)});
  if (!el) return null;
  const r = el.getBoundingClientRect();
  const o = { bubbles: true, cancelable: true, pointerType: 'mouse', clientX: r.left + r.width * ${frac}, clientY: r.top + r.height / 2 };
  el.dispatchEvent(new PointerEvent('pointerover', o)); el.dispatchEvent(new PointerEvent('pointerenter', { ...o, bubbles: false }));
  el.dispatchEvent(new PointerEvent('pointermove', o));
  await new Promise((r) => setTimeout(r, 1500));
  el.dispatchEvent(new PointerEvent('pointermove', { ...o, clientX: o.clientX + 1 })); // strip now cached: re-evaluate
  await new Promise((r) => setTimeout(r, 300));
  const s = el.querySelector('.hover-scrub');
  return { bg: s ? s.style.backgroundPosition : null, bar: !!el.querySelector('.hover-scrub-bar'), barW: el.querySelector('.hover-scrub-bar span')?.style.width ?? null };`

// A 4 s mono 8 kHz WAV for the audio card.
function wav(file) {
  const n = 8000 * 4
  const b = Buffer.alloc(44 + n * 2)
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22)
  b.writeUInt32LE(8000, 24); b.writeUInt32LE(16000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40)
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.sin(i / 10) * 8000), 44 + i * 2)
  writeFileSync(file, b)
}

let app
try {
  app = await startFresh({ port: 9394, env: { MM_TEST_WINDOW_SIZE: '1366x768' } })
  const file = await app.makeProject({ name: 'hoverscrub', panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'videos/clip01.mp4', mediaInfo: { width: 640, height: 360, naturalDuration: 6 } }] })
  await app.open(file)
  await wait(3000)
  await app.ev(`document.documentElement.dataset.skin = 'mirage'; document.documentElement.dataset.theme = 'dark'; window.dispatchEvent(new Event('mm-appearance')); return true`)

  // 1. Media pool video card: background position follows the pointer, position bar shown.
  const sel = '.card .hover-thumb'
  const a = await app.ev(move(sel, 0.1))
  const b = await app.ev(move(sel, 0.9))
  rec('card: .hover-scrub background-position changes with pointer x', a?.bg && b?.bg && a.bg !== b.bg, { a, b })
  rec('card: .hover-scrub-bar shown while scrubbing', a?.bar && b?.bar, { a: a?.barW, b: b?.barW })

  // 2. ArrowRight on the play button steps one frame.
  await app.ev(`const el = document.querySelector('${sel}'); el.dispatchEvent(new PointerEvent('pointerout', { bubbles: true, relatedTarget: document.body })); await new Promise((r) => setTimeout(r, 200)); return true`)
  const k = await app.ev(`
    const btn = document.querySelector('${sel} .hover-play'); if (!btn) return null;
    btn.focus();
    const bar = () => document.querySelector('${sel} .hover-scrub-bar span')?.style.width ?? null;
    const key = async () => { btn.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true })); await new Promise((r) => setTimeout(r, 300)); return bar(); };
    const w1 = await key(); const w2 = await key();
    return { w1, w2 };`)
  rec('play button: ArrowRight steps the scrub frame', k && k.w1 && k.w2 && parseFloat(k.w2) > parseFloat(k.w1), k)
  await app.shot(path.join(shotsDir, 'ux-hover-scrub-card-mirage-1366x768.png'))

  // 3. Timeline clip hover box (if a timeline is visible).
  const tl = await app.ev(`
    const c = document.querySelector('.tl-canvas'); if (!c) return null;
    const sc = document.querySelector('.tl-scroll'); const r = sc.getBoundingClientRect();
    const box = document.querySelector('[data-testid="timeline-clip-scrub"]');
    const seen = [{ rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)], hasBox: !!box }];
    for (const dy of [40, 60, 80, 100]) for (const dx of [140, 190, 260, 340, 430, 520]) {
      const o = { bubbles: true, cancelable: true, pointerType: 'mouse', clientX: r.left + dx, clientY: r.top + dy };
      sc.dispatchEvent(new PointerEvent('pointermove', o));
      await new Promise((r) => setTimeout(r, dy === 40 ? 600 : 250));
      seen.push({ dx, dy, shown: !!box && box.style.display !== 'none', pos: box?.style.backgroundPosition ?? null });
    }
    return seen;`)
  const shown = (tl ?? []).filter((s) => s.shown)
  rec('timeline: clip hover box shows a frame and its position changes with x', shown.length >= 2 && new Set(shown.map((s) => s.pos)).size >= 2, shown.length ? shown : tl)
  const last = shown[shown.length - 1]
  if (last) {
    await app.ev(`const sc = document.querySelector('.tl-scroll'); const r = sc.getBoundingClientRect(); sc.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, cancelable: true, pointerType: 'mouse', clientX: r.left + ${last.dx}, clientY: r.top + ${last.dy} })); await new Promise((r) => setTimeout(r, 400)); return true`)
  }
  await app.shot(path.join(shotsDir, 'ux-hover-scrub-timeline-mirage-1366x768.png'))

  // 4. Audio snippet: off by default (no Audio object on hover); button click is allowed.
  const wavFile = app.path('tone.wav')
  wav(wavFile)
  await app.makeLibrary(['videos/clip01.mp4', wavFile])
  const snip = await app.ev(`
    window.__audios = 0; const A = window.Audio; window.Audio = function (...a) { window.__audios++; return new A(...a); };
    const h = [...document.querySelectorAll('.hover-thumb')].find((e) => e.querySelector('[aria-label="Play snippet"]'));
    if (!h) return { found: false };
    h.dispatchEvent(new PointerEvent('pointerenter', { bubbles: false, pointerType: 'mouse' }));
    await new Promise((r) => setTimeout(r, 1300));
    const afterHover = window.__audios;
    h.querySelector('[aria-label="Play snippet"]').click(); await new Promise((r) => setTimeout(r, 300));
    return { found: true, afterHover, afterButton: window.__audios };`)
  if (snip.found) rec('audio snippet: not on hover with the setting off, button plays', snip.afterHover === 0 && snip.afterButton === 1, snip)
  else console.log('NOT EXERCISED: no audio card on this screen; snippet gating (setting on, never while transport plays) is covered by test/hoverScrub.test.ts only')

  // Light theme shot.
  await app.ev(`document.documentElement.dataset.skin = 'light'; document.documentElement.dataset.theme = 'light'; window.dispatchEvent(new Event('mm-appearance')); return true`)
  await wait(500)
  await app.ev(move(sel, 0.5))
  await app.shot(path.join(shotsDir, 'ux-hover-scrub-card-light-1366x768.png'))
} catch (e) {
  rec('script error', false, String(e?.stack ?? e))
} finally {
  await app?.stop()
  console.log(JSON.stringify({ pass: results.every((r) => r.pass), n: results.length, failed: results.filter((r) => !r.pass).length }))
  process.exit(results.every((r) => r.pass) ? 0 : 1)
}
