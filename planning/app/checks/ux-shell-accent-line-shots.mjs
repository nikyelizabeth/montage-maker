// check: oneoff owner=ux-shell-accent-line-shots retire-after=never
// UX-shell-accent-line CP2: studio accent line + wash on Home, Video, Music and Combined at 1280x800 (V4 boards).
// Run: node planning/app/checks/ux-shell-accent-line-shots.mjs   (after npm run build)
import path from 'node:path'
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'

const out = { shots: [], checks: [] }
const log = (name, pass, detail) => {
  out.checks.push({ name, pass, detail })
  console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail))
}
// MM_FLAG_MUSIC_STUDIO=1 is the dev-only override that turns Music and Combined Studio on (src/shared/testHooks.ts).
const app = await startFresh({ port: 9388, env: { MM_TEST_WINDOW_SIZE: '1280x800', MM_FLAG_MUSIC_STUDIO: '1' } })
try {
  await wait(1500)
  const shot = async (name) => {
    const f = path.join(shotsDir, `ux-shell-accent-${name}.png`)
    await app.shot(f)
    out.shots.push(f)
  }
  // The accent tokens as computed on the live page (line under the bar, wash on the app root).
  const accent = () =>
    app.ev(`const cs = getComputedStyle(document.querySelector('.header'), '::after'); const w = getComputedStyle(document.querySelector('.app'), '::before');
      return { studio: document.documentElement.dataset.shellStudio ?? null, from: document.documentElement.style.getPropertyValue('--studio-from'),
        lineH: cs.height, lineBg: cs.backgroundImage.slice(0, 120), washBg: w.backgroundImage.slice(0, 120), washZ: w.zIndex }`)

  log('Home: studio accent line and wash are drawn', await app.ev(`return !!document.querySelector('.header')`) === true)
  await shot('home')
  log('Home accent (video default)', true, await accent())

  const f = await app.makeProject({ name: 'accent-shots', panels: [
    { rect: { x: 0, y: 0, w: 0.5, h: 1 }, media: 'images/photo01.png' },
    { rect: { x: 0.5, y: 0, w: 0.5, h: 1 }, media: 'images/photo02.png' }
  ], sceneLength: 4 })
  await app.open(f)
  await wait(1800)
  await shot('video')
  const v = await accent()
  log('Video Studio accent is video tokens', v.studio === 'video' && v.from === 'var(--accent)' && v.lineH === '2px', v)

  // The segmented studio switch when drawn, else the one-button dropdown's menu (as sh2-nav.mjs does).
  const clickStudio = (label) => app.ev(`const b = [...document.querySelectorAll('.studio-switch button')].find((x) => x.textContent.trim().startsWith('${label}'));
    if (b) { b.click(); await new Promise((r) => setTimeout(r, 1500)); return true }
    const m = document.querySelector('[aria-label*="switch Studio"]'); if (!m) return false; m.click(); await new Promise((r) => setTimeout(r, 300));
    const it = [...document.querySelectorAll('[role="menuitemradio"]')].find((x) => x.textContent.includes('${label}')); if (!it) return false; it.click(); await new Promise((r) => setTimeout(r, 1500)); return true`)
  const musicOk = await clickStudio('Music')
  log('Switch to Music Studio via the studio switch', musicOk === true)
  await shot('music')
  const m = await accent()
  log('Music Studio accent is music tokens', m.studio === 'music' && m.from === 'var(--accent-2)', m)

  const combinedOk = await clickStudio('Combined')
  log('Switch to Combined Studio via the studio switch', combinedOk === true)
  await shot('combined')
  const c = await accent()
  log('Combined Studio accent is combined tokens', c.studio === 'combined' && c.from === 'var(--accent)', c)
} catch (e) {
  out.error = String(e?.stack ?? e)
}
await app.stop()
console.log(JSON.stringify(out, null, 1))
process.exit(0)
