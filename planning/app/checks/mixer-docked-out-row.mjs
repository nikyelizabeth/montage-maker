// check: oneoff owner=FIX-mixer-docked-output-row-and-1366-tools retire-after=none
// Music > Mix (group + 2 returns): the strip output row stays inside every strip, Tools row is reachable at 1366x768,
// the floating Tools panel shows Solo mode. Mirage/Light/HC, docked and undocked, 1920x1080 and 1366x768.
//   powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/mixer-docked-out-row.mjs
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import path from 'node:path'

const out = { sizes: {} }
const probe = `const q = (s) => document.querySelector(s); const vh = innerHeight;
  const strips = [...document.querySelectorAll('.mixer .mx-strip:not(.mx-rowlabels)')];
  const bad = strips.map((s) => { const o = s.querySelector('[data-testid="mixer-out-label"]'); if (!o) return null; const sr = s.getBoundingClientRect(); const or = o.getBoundingClientRect(); return { name: s.getAttribute('aria-label'), outBottom: Math.round(or.bottom), stripBottom: Math.round(sr.bottom), clipped: or.bottom > sr.bottom + 1 } }).filter(Boolean);
  const tools = q('.mixer .mixer-tools'); const tr = tools && tools.getBoundingClientRect();
  const solo = [...document.querySelectorAll('*')].find((e) => e.children.length === 0 && e.textContent.trim() === 'PFL'); const sor = solo && solo.getBoundingClientRect();
  const fl = q('.mixer-tools-float'); const fr = fl && fl.getBoundingClientRect();
  const meas = [...document.querySelectorAll('.mx-loud-measure')].map((e) => { const r = e.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom) } });
  return { vh, outRows: bad.length, outClipped: bad.filter((b) => b.clipped).length, sample: bad[0], toolsTop: tr && Math.round(tr.top), toolsBottom: tr && Math.round(tr.bottom), pfl: sor && { top: Math.round(sor.top), bottom: Math.round(sor.bottom) }, float: fr && { top: Math.round(fr.top), bottom: Math.round(fr.bottom) }, meas }`
for (const size of ['1920x1080', '1366x768']) {
  const app = await startFresh({ port: size === '1920x1080' ? 9391 : 9392, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size } })
  const click = (sel) => app.ev(`const e = document.querySelector('${sel}'); if (!e) return false; e.click(); await new Promise((r) => setTimeout(r, 400)); return true`)
  const o = {}
  try {
    await wait(1500)
    await click('[data-hub="new-music"]')
    await wait(500)
    await click('[data-testid="nm-create"]')
    await wait(2200)
    await app.ev(`const b = [...document.querySelectorAll('button')].filter((x) => /^Add (group|return)$/.test(x.textContent.trim())); for (const x of b) { x.click(); await new Promise((r) => setTimeout(r, 400)) } return b.length`)
    await app.ev(`const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Add return'); if (b) { b.click(); await new Promise((r) => setTimeout(r, 400)) } return true`)
    await app.ev(`const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Mix'); if (b) b.click(); await new Promise((r) => setTimeout(r, 900)); return !!b`)
    o.docked = await app.ev(probe)
    for (const t of [{ skin: 'mirage', theme: 'dark', hc: false }, { skin: 'light', theme: 'light', hc: false }, { skin: 'mirage', theme: 'dark', hc: true }]) {
      await app.ev(`const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.theme)}; ${t.hc ? "r.dataset.contrast = 'high'" : "delete r.dataset.contrast"}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 500)); return true`)
      await app.shot(path.join(shotsDir, `mixer-outrow-docked-${t.hc ? 'hc' : t.skin}-${size}.png`))
    }
    await click('[data-testid="mixer-tools-undock"]')
    await wait(500)
    o.floating = await app.ev(probe)
    for (const t of [{ skin: 'mirage', theme: 'dark', hc: false }, { skin: 'light', theme: 'light', hc: false }, { skin: 'mirage', theme: 'dark', hc: true }]) {
      await app.ev(`const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.theme)}; ${t.hc ? "r.dataset.contrast = 'high'" : "delete r.dataset.contrast"}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 500)); return true`)
      await app.shot(path.join(shotsDir, `mixer-outrow-float-${t.hc ? 'hc' : t.skin}-${size}.png`))
    }
  } catch (e) {
    o.error = String(e)
  } finally {
    out.sizes[size] = o
    await app.stop()
  }
}
console.log(JSON.stringify(out, null, 1))
