// check: oneoff owner=162-qa3e-player retire-after=1.6.2
// QA3e part 1: media player with audio-only MP3 and animated alpha WebP: play, seek, loop, detached, lock closes.
// Run (after npm run build and 162-qa3e-fixtures.mjs): node planning/app/checks/162-qa3e-player.mjs
import { existsSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const dir = path.join(tmpdir(), 'mm-f6c')
const mp3 = path.join(dir, 'sine10.mp3')
const webp = path.join(dir, 'animalpha.webp')
for (const f of [mp3, webp]) if (!existsSync(f)) throw new Error(`Fixture missing: ${f} (run 162-qa3e-fixtures.mjs, and f6c-wx.mjs for the WebP)`)
const log = []
const note = (k, v) => { log.push([k, v]); console.log(k, typeof v === 'string' ? v : JSON.stringify(v).slice(0, 900)) }
const step = async (n, f) => { try { await f() } catch (e) { note('FAIL ' + n, String(e.message ?? e).slice(0, 400)) } }
const out = (n) => path.join(shotsDir, `162-qa3e-${n}.png`)
const clickJs = `const clk = (el) => { for (const t of ['pointerdown','mousedown','pointerup','mouseup','click']) el.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })) };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));`
const P = `${clickJs}
const dbl = (el) => el.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true }));
const btn = (l) => [...document.querySelectorAll('.player button')].find((b) => b.getAttribute('aria-label') === l);
const state = () => {
  const pl = document.querySelector('.player'); if (!pl) return null;
  const v = pl.querySelector('video'), a = pl.querySelector('audio'), i = pl.querySelector('img.player-media');
  const m = v ?? a;
  return { title: pl.querySelector('.player-title')?.textContent, kind: v ? 'video' : a ? 'audio' : i ? 'img' : 'none', t: m?.currentTime ?? null, paused: m?.paused ?? null, dur: m?.duration ?? null,
    loop: m?.loop ?? null, imgOk: i ? i.naturalWidth > 0 : null, error: pl.querySelector('.player-error')?.textContent ?? null, seekDisabled: pl.querySelector('[aria-label="Seek"]')?.disabled ?? null };
};`
let app
const ev = (b, ms) => app.ev(`${P}\n${b}`, ms)
const view = (v) => app.ev(`${clickJs} const b = [...document.querySelectorAll('button')].find((x) => (x.closest('.view-tabs') || x.closest('[role="tablist"]') || x.closest('nav')) && x.textContent.trim().startsWith('${v}')); if (b) clk(b); await sleep(900); return !!b`)
const open = (nm) => app.ev(`${P} const c = [...document.querySelectorAll('.lib-card')].find((x) => (x.getAttribute('aria-label') || '').toLowerCase().includes(${JSON.stringify(nm)})); if (!c) return false; dbl(c); await sleep(1500); return true`)
async function session(t) {
  const ws = new WebSocket(t.webSocketDebuggerUrl)
  let id = 0
  const pend = new Map()
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) pend.get(m.id)(m) }
  await new Promise((r) => { ws.onopen = r })
  const send = (method, params = {}) => new Promise((res) => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params })) })
  return {
    close: () => ws.close(),
    async eval(body) { const r = await send('Runtime.evaluate', { expression: `(async () => { ${body} })()`, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 300)); return r.result?.result?.value },
    async shot(file) { const s = await send('Page.captureScreenshot', { format: 'png', fromSurface: true }); writeFileSync(file, Buffer.from(s.result.data, 'base64')) }
  }
}
const playerTarget = async () => (await app.targets()).find((x) => /player/i.test(x.url))

try {
  app = await startFresh({ port: 9393, env: { MM_ENABLE_LOCK: '1' } })
  note('library', await app.makeLibrary([mp3, webp]))
  await app.open(path.join(process.cwd(), 'planning', 'spikes', 'tm', 'f1-long.montage.json'))
  await view('Library')
  note('cards', await app.ev(`return [...document.querySelectorAll('.lib-card')].map((c) => c.getAttribute('aria-label'))`))

  for (const [nm, kind] of [['sine10', 'audio'], ['animalpha', 'webp']]) {
    await step('docked-' + kind, async () => {
      note(`open-${kind}`, await open(nm))
      await wait(800)
      const s0 = await ev(`return state()`)
      note(`${kind}-opened`, s0)
      if (kind === 'audio') {
        await ev(`const b = btn('Play'); if (b) clk(b); await sleep(1500); return 1`)
        const s1 = await ev(`return state()`)
        // seek with the Seek slider (React-controlled range)
        await ev(`const r = document.querySelector('.player [aria-label="Seek"]'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(r, '8'); r.dispatchEvent(new Event('input', { bubbles: true })); r.dispatchEvent(new Event('change', { bubbles: true })); await sleep(600); return 1`)
        const s2a = await ev(`return state()`)
        // keyboard: Left/Right jump 5 s
        await ev(`document.querySelector('.player').focus?.(); window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); await sleep(500); return 1`)
        const s2b = await ev(`return state()`)
        note('seek-slider-vs-key', { before: s1.t, slider: s2a.t, afterKeyRight: s2b.t })
        const s2 = { ...s2a, t: Math.max(s2a.t, s2b.t) }
        await ev(`clk(btn('Loop')); await sleep(300); return 1`)
        const s3 = await ev(`return state()`)
        // run to the end: with Loop on it must keep playing from the start
        await ev(`const a = document.querySelector('.player audio'); a.currentTime = 9.5; await sleep(2500); return 1`)
        const s4 = await ev(`return state()`)
        note('audio-play-seek-loop', { playing: s1, afterSeek8: s2, loopOn: s3.loop, afterEnd: s4, playedPast: s1.t > 0.5 && !s1.paused, seekWorked: s2.t >= 7.5, loopWrapped: s4.loop === true && !s4.paused && s4.t < 9 })
        await ev(`clk(btn('Loop')); await sleep(200); return 1`)
      } else {
        await wait(1200)
        note('webp-state', await ev(`const i = document.querySelector('.player img.player-media'); const pl = document.querySelector('.player'); return { ...state(), src: (i?.src ?? '').slice(0, 40), w: i?.naturalWidth, h: i?.naturalHeight, seek: !!pl.querySelector('[aria-label="Seek"]'), playBtn: !!btn('Play') || !!btn('Pause') }`))
      }
      await app.shot(out(`docked-${kind}`))
      await ev(`const x = document.querySelector('.player [aria-label="Close player"]'); if (x) clk(x); await sleep(300); return 1`)
    })
  }

  await step('detached', async () => {
    for (const [nm, kind] of [['sine10', 'audio'], ['animalpha', 'webp']]) {
      await view('Library')
      await open(nm)
      await view('Montage')
      await ev(`const b = [...document.querySelectorAll('.player-head button')].find((x) => /Detach/.test(x.textContent)); if (b) clk(b); await sleep(2500); return 1`)
      const pt = await playerTarget()
      note(`detached-${kind}-target`, pt ? pt.url.slice(-50) : 'none')
      if (!pt) continue
      const s = await session(pt)
      try {
        await wait(1200)
        const st = await s.eval(`${P} if (document.querySelector('audio') ) { const b = btn('Play') ?? [...document.querySelectorAll('button')].find((x) => x.getAttribute('aria-label') === 'Play'); if (b) clk(b); await sleep(1500); const a = document.querySelector('audio'); a.currentTime = 6; await sleep(700); } return state()`)
        note(`detached-${kind}-state`, st)
        await s.shot(out(`detached-${kind}`))
        if (kind === 'audio') {
          // lock: the detached window must be destroyed
          note('setPrimary', await app.ev(`return await window.api.security.setPrimary('', 'pin', '7391')`))
          const r = await app.ev(`try { await window.api.security.lock(); return 'called' } catch (e) { return String(e).slice(0, 200) }`)
          await wait(2500)
          note('lock-call', r)
          note('detached-gone-after-lock', !(await playerTarget()))
          await app.shot(out('after-lock'))
          note('unlock', await app.ev(`return await window.api.security.unlock('primary', '7391')`))
          await wait(1500)
          // docked: open audio, play, lock; no player or audio element may remain
          await view('Library')
          await open('sine10')
          await ev(`const b = btn('Play'); if (b) clk(b); await sleep(800); return 1`)
          note('docked-before-lock', await ev(`return state()`))
          await app.ev(`await window.api.security.lock(); return 1`)
          await wait(1500)
          note('docked-after-lock', await app.ev(`return { player: !!document.querySelector('.player'), audio: [...document.querySelectorAll('audio,video')].length, text: document.body.innerText.replace(/\\s+/g, ' ').slice(0, 120) }`))
          await app.shot(out('docked-after-lock'))
          note('unlock2', await app.ev(`return await window.api.security.unlock('primary', '7391')`))
          await wait(1200)
        } else {
          await s.eval(`${P} const b = document.querySelector('.player [aria-label="Close player"]'); if (b) clk(b); window.close?.(); return 1`)
        }
      } finally { s.close() }
    }
  })
} catch (e) { note('FAIL', String(e.stack ?? e).slice(0, 600)) } finally {
  writeFileSync(path.join(shotsDir, '162-qa3e-player-log.json'), JSON.stringify(log, null, 1))
  if (app) await app.stop()
}
