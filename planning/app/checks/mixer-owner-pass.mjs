// check: oneoff owner=FIX-mixer-layout-owner-pass retire-after=none
// Music > Mix with group + 2 returns: tools docked and undocked, Mirage/Light/High contrast, 1920x1080 and 1366x768.
// Run after `npm run build`:  powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/mixer-owner-pass.mjs
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import path from 'node:path'

const out = { sizes: {} }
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
    o.metrics =await app.ev(`const q = (s) => document.querySelector(s); const strips = q('[data-testid="mixer-strips"]'); const m = q('.mx-master'); const sr = strips?.getBoundingClientRect(); const mr = m?.getBoundingClientRect();
      const lab = [...document.querySelectorAll('.mx-xmeter-lab')].map((e) => ({ t: e.textContent, clipped: e.scrollWidth > e.clientWidth })).slice(0, 3);
      const tabs = q('[data-testid="mixer-filter"]'); const tabsH = tabs ? Math.round(tabs.getBoundingClientRect().height) : null;
      return { stripsRight: sr && Math.round(sr.right), masterLeft: mr && Math.round(mr.left), labels: lab, tabsH, assistant: !!q('[data-testid="mastering-assistant-dark"]'), vw: innerWidth }`)
    for (const t of [{ skin: 'mirage', theme: 'dark', hc: false }, { skin: 'light', theme: 'light', hc: false }, { skin: 'mirage', theme: 'dark', hc: true }]) {
      await app.ev(`const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.theme)}; ${t.hc ? "r.dataset.contrast = 'high'" : "delete r.dataset.contrast"}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 500)); return true`)
      const tag = `${t.hc ? 'hc' : t.skin}-${size}`
      await app.shot(path.join(shotsDir, `mixer-owner-docked-${tag}.png`))
    }
    await click('[data-testid="mixer-tools-undock"]')
    await wait(500)
    await app.shot(path.join(shotsDir, `mixer-owner-undocked-mirage-${size}.png`))
  } catch (e) {
    o.error = String(e)
  } finally {
    out.sizes[size] = o
    await app.stop()
  }
}
console.log(JSON.stringify(out, null, 1))
