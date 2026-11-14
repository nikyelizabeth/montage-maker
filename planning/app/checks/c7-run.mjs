// check: oneoff owner=c7-run retire-after=never
// DAW-C7 in-app check: the mixer shows a folder track and an aux return (added from the mixer) at 1280x720 and 1920x1080.
// Run after `npm run build`:  node planning/app/checks/c7-run.mjs
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import path from 'node:path'

const CONFIGS = ['1280x720', '1920x1080']
const results = []
for (const size of CONFIGS) results.push(await runOne(size))
console.log(JSON.stringify(results, null, 1))

async function runOne(size) {
  const out = { size }
  const app = await startFresh({ port: 9378, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size } })
  const state = () =>
    app.ev(`return {
      inView: (() => { const m = document.querySelector('[data-testid="mixer"]'); if (!m) return false; const b = m.getBoundingClientRect(); return b.width > 0 && b.height > 0 })(),
      strips: [...document.querySelectorAll('[data-testid="mixer-strip"]')].map((s) => s.dataset.trackType || 'audio'),
      labels: [...document.querySelectorAll('.mx-type')].map((e) => e.textContent)
    }`)
  try {
    await wait(1500)
    await app.ev(`document.querySelector('[data-hub="new-music"]').click(); await new Promise((r) => setTimeout(r, 800)); return true`)
    await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); await new Promise((r) => setTimeout(r, 2500)); return true`)
    out.before = await state()
    await app.ev(`document.querySelector('[data-testid="mixer-add-folder"]').click(); await new Promise((r) => setTimeout(r, 800)); return true`)
    await app.ev(`document.querySelector('[data-testid="mixer-add-aux"]').click(); await new Promise((r) => setTimeout(r, 800)); return true`)
    out.after = await state()
    out.pass = out.after.inView && out.after.strips.includes('folder') && out.after.strips.includes('aux')
    await app.shot(path.join(shotsDir, `c7-mixer-${size}.png`))
  } catch (e) {
    out.error = String(e)
  }
  await app.stop()
  return out
}
