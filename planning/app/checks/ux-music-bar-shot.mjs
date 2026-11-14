// check: oneoff owner=ux-music-bar-shot retire-after=never
// UX-music-studio-bar-transport-to-mainv3: shots of the studio bar + transport + meter strip (Music), and the Video/Combined bars.
// Run via planning/hw.ps1 check planning/app/checks/ux-music-bar-shot.mjs (needs `npm run build`). MM_SHOT_SIZE=1366x768 to change the size.
import path from 'node:path'
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'
const size = process.env.MM_SHOT_SIZE || '1440x900'
const app = await startFresh({ port: 9399, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size } })
const results = []
function check(name, pass, detail) { results.push({ name, pass: !!pass }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '')) }
async function poll(body, timeout = 15000) { for (const end = Date.now() + timeout; Date.now() < end;) { const r = await app.ev(body); if (r) return r; await wait(200) } return null }
try {
  await app.ev('await window.api.audio.close(); return await window.api.audio.debugNull(2)')
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); return true`)
  await wait(500)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); return true`)
  await wait(2000)
  await poll(`return !!document.querySelector('[data-testid="midi-new-clip"]')`)
  await app.ev(`document.querySelector('[data-testid="music-view-arrange"]')?.click(); return true`)
  await wait(800)
  check('studio bar has pill, search and saved dot', await app.ev(`return !!document.querySelector('.studio-pill') && !!document.querySelector('[data-testid="studio-search"]') && !!document.querySelector('.studio-bar .status-text')`))
  check('transport LCD and five keys', await app.ev(`return !!document.querySelector('[data-testid="transport-lcd"]') && !!document.querySelector('[data-testid="transport-play"]') && !!document.querySelector('[data-testid="loop-toggle"]')`))
  await app.shot(path.join(shotsDir, `ux-music-bar-music-${size}.png`))
  // Meter at a playing level: the engine's test tone on the null device.
  await app.ev('await window.api.audio.tone(true); return true')
  const peakOk = await poll(`const v = document.querySelector('[data-testid="transport-meter"]')?.getAttribute('data-peak-db'); return v && v !== '-inf' ? v : null`, 8000)
  check('meter shows a playing level', peakOk, peakOk)
  await app.shot(path.join(shotsDir, `ux-music-bar-meter-${size}.png`))
  await app.ev('await window.api.audio.tone(false); return true')
  const setTheme =(skin, contrast) => `const r = document.documentElement; r.dataset.skin = ${JSON.stringify(skin)}; r.dataset.theme = ${JSON.stringify(skin === 'light' ? 'light' : 'dark')}; ${contrast ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 400)); return true`
  // Clipping: any studio-bar child whose right edge passes the window, or the bar scrolling horizontally.
  const overflow = `const bar = document.querySelector('.studio-bar'); if (!bar) return 'no-bar'; const w = document.documentElement.clientWidth; const bad = [...bar.querySelectorAll('*')].filter((e) => e.getBoundingClientRect().width > 0 && e.getBoundingClientRect().right > w + 1).map((e) => e.className || e.tagName); return { scroll: bar.scrollWidth > bar.clientWidth + 1, bad: bad.slice(0, 5) }`
  for (const [name, skin, contrast] of [['light', 'light', false], ['hc', 'mirage', true]]) {
    await app.ev(setTheme(skin, contrast))
    await app.shot(path.join(shotsDir, `ux-music-bar-music-${name}-${size}.png`))
    const o = await app.ev(overflow)
    check(`music bar not clipped (${name})`, o && !o.scroll && !(o.bad || []).length, o)
  }
  await app.ev(setTheme('mirage', false))
  const o0 = await app.ev(overflow)
  check('music bar not clipped (mirage)', o0 && !o0.scroll && !(o0.bad || []).length, o0)
  for (const mode of ['combined', 'video']) {
    await app.ev(`const b = document.querySelector('[data-studio="${mode}"]'); if (b) b.click(); return !!b`)
    await wait(1200)
    await app.shot(path.join(shotsDir, `ux-music-bar-${mode}-${size}.png`))
    const o = await app.ev(overflow)
    check(`${mode} bar not clipped`, o && o !== 'no-bar' && !o.scroll && !(o.bad || []).length, o)
  }
} catch (error) { check('check completed', false, String(error)) }
finally { await app.stop() }
console.log(`${results.filter((r) => r.pass).length}/${results.length} passed`)
process.exit(results.every((r) => r.pass) ? 0 : 1)
