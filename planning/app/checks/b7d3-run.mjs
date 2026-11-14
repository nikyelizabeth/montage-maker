// check: oneoff owner=b7d3-run retire-after=never
// DAW-B7d3 in-app check: Music Studio workspace shows the transport bar; play moves the playhead (from transportState), the
// ruler locates, and the loop range can be set and toggled. Run after `npm run build`: node planning/app/checks/b7d3-run.mjs
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import path from 'node:path'

const out = {}
const app = await startFresh({ port: 9374, env: { MM_FLAG_MUSIC_STUDIO: '1' } })
const pos = `document.querySelector('[data-testid="transport"]')?.getAttribute('data-position')`
try {
  await wait(1500)
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); await new Promise((r) => setTimeout(r, 800)); return true`)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); await new Promise((r) => setTimeout(r, 2500)); return true`)
  out.bar = await app.ev(`return { bar: !!document.querySelector('[data-testid="transport"]'), status: document.querySelector('[data-testid="audio-status"]')?.getAttribute('data-state') ?? null }`)
  await app.shot(path.join(shotsDir, 'b7d3-transport.png'))

  // Play: the playhead advances only when the engine reports it (transportState). Null device or none: reported as is.
  await app.ev(`document.querySelector('[data-testid="transport-play"]')?.click(); await new Promise((r) => setTimeout(r, 1500)); return true`)
  out.play = await app.ev(`return { playing: document.querySelector('[data-testid="transport"]')?.getAttribute('data-playing') ?? null, pos1: ${pos} }`)
  await wait(1000)
  out.play.pos2 = await app.ev(`return ${pos}`)
  out.play.advanced = Number(out.play.pos2) > Number(out.play.pos1)
  await app.ev(`document.querySelector('[data-testid="transport-stop"]')?.click(); await new Promise((r) => setTimeout(r, 800)); return true`)
  out.stopped = await app.ev(`return document.querySelector('[data-testid="transport"]')?.getAttribute('data-playing') ?? null`)

  // Ruler click at the middle of the bar locates to about the middle of the 60 s window.
  await app.ev(`const r = document.querySelector('[data-testid="transport-ruler"]'); const b = r.getBoundingClientRect(); r.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, clientX: b.left + b.width / 2 })); await new Promise((x) => setTimeout(x, 500)); return true`)
  out.locate = await app.ev(`return { pos: Number(${pos}), time: document.querySelector('[data-testid="transport-time"]')?.textContent ?? null }`)

  // Loop: "Loop in" at the middle (about 30 s), ruler click at 3/4 (about 45 s), "Loop out", then toggle on.
  await app.ev(`document.querySelector('[data-testid="loop-in"]').click(); await new Promise((r) => setTimeout(r, 400)); return true`)
  await app.ev(`const r = document.querySelector('[data-testid="transport-ruler"]'); const b = r.getBoundingClientRect(); r.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, clientX: b.left + b.width * 0.75 })); await new Promise((x) => setTimeout(x, 500)); return true`)
  await app.ev(`document.querySelector('[data-testid="loop-out"]').click(); await new Promise((r) => setTimeout(r, 400)); return true`)
  out.loopSet = await app.ev(`return { pos: Number(${pos}), outErr: document.querySelector('[data-testid="transport-error"]')?.textContent ?? null }`)
  await app.ev(`document.querySelector('[data-testid="loop-toggle"]').click(); await new Promise((r) => setTimeout(r, 500)); return true`)
  out.loopOn = await app.ev(`return { toggle: document.querySelector('[data-testid="loop-toggle"]')?.textContent?.trim() ?? null, ruler: !!document.querySelector('[data-testid="transport-loop"]'), error: document.querySelector('[data-testid="transport-error"]')?.textContent ?? null }`)
  await app.shot(path.join(shotsDir, 'b7d3-loop.png'))
} catch (e) {
  out.error = String(e)
} finally {
  await app.stop()
}
console.log(JSON.stringify(out, null, 1))
