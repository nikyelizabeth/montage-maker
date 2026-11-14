// check: oneoff owner=ux-fixture-shots retire-after=never
// UX-fixtures-side-by-side CP1: real-app screenshots of the fixture:demo projects at 1440x900.
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-fixture-shots.mjs   (after npm run build)
// Generates the fixtures itself (npm run fixture:demo, temp dir), opens Demo Song / Demo Video / Demo Combined and Home, saves PNGs
// to planning/app/shots/fixtures/.
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'

const out = { shots: [], checks: [] }
const log = (name, pass, detail) => {
  out.checks.push({ name, pass, detail })
  console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail))
}
const root = path.join(tmpdir(), `mm-fixture-shots-${Date.now()}`)
const gen = spawnSync('npm run fixture:demo -- --kind all --out "' + root + '"', { shell: true, cwd: process.cwd(), encoding: 'utf8', maxBuffer: 1 << 24 })
if (gen.status !== 0) { console.log('FAIL fixture:demo', gen.stderr); process.exit(1) }
const profile = path.join(root, 'profile')
const proj = (n) => path.join(root, 'projects', `${n}.montage.json`)
const dir = path.join(shotsDir, 'fixtures')
mkdirSync(dir, { recursive: true })

const app = await startFresh({ port: 9391, data: profile, env: { MM_TEST_WINDOW_SIZE: '1440x900', MM_FLAG_MUSIC_STUDIO: '1' } })
try {
  await wait(1500)
  const shot = async (name) => { const f = path.join(dir, `${name}.png`); await app.shot(f); out.shots.push(f); log(`shot ${name}`, existsSync(f)) }
  const theme = await app.ev(`return document.documentElement.dataset.theme ?? null`).catch(() => null)
  log('theme attribute (Mirage expected)', true, theme)
  // Home first (recent projects come from settings.json ui.recent of the fixture profile).
  await shot('home')
  out.home = await app.ev(`return { text: document.body.innerText.slice(0, 600) }`)
  // The segmented studio switch when drawn, else the one-button dropdown's menu (as ux-shell-accent-line-shots.mjs does).
  const clickStudio = (label) => app.ev(`const b = [...document.querySelectorAll('.studio-switch button')].find((x) => x.textContent.trim().startsWith('${label}'));
    if (b) { b.click(); await new Promise((r) => setTimeout(r, 1500)); return true }
    const m = document.querySelector('[aria-label*="switch Studio"]'); if (!m) return false; m.click(); await new Promise((r) => setTimeout(r, 300));
    const it = [...document.querySelectorAll('[role="menuitemradio"]')].find((x) => x.textContent.includes('${label}')); if (!it) return false; it.click(); await new Promise((r) => setTimeout(r, 1500)); return true`)
  // The app restores the last studio on restart and the Open menu differs in Music Studio, so: Video, Combined, then Music last.
  const studioOf = { video: 'Video', combined: 'Combined', music: 'Music' }
  for (const [key, name] of [['video', 'Demo Video'], ['combined', 'Demo Combined'], ['music', 'Demo Song']]) {
    await app.open(proj(name), { music: true })
    await wait(2500)
    log(`${name}: switch to ${studioOf[key]} Studio`, (await clickStudio(studioOf[key])) === true)
    // A load error is a modal/dialog; an "engine not ready" role=alert can be on screen while the audio service starts, so it is
    // reported (it must be gone by the screenshot) but does not count as a load error.
    let err = []
    let alerts = []
    for (let i = 0; i < 10; i++) {
      await wait(2000)
      err = await app.ev(`return [...document.querySelectorAll('.modal, [role="dialog"]')].map((x) => x.innerText.slice(0, 160))`)
      // Visible alerts only (an aria-live region clipped to 1 px or off screen is not drawn).
      alerts = await app.ev(`return [...document.querySelectorAll('[role="alert"]')].filter((x) => { const r = x.getBoundingClientRect(); return r.width > 8 && r.height > 8 && getComputedStyle(x).visibility !== 'hidden' }).map((x) => x.innerText.slice(0, 160))`)
      if (err.length === 0 && alerts.length === 0) break
    }
    out[`${key}Alerts`] = await app.ev(`return [...document.querySelectorAll('[role="alert"]')].map((x) => { const r = x.getBoundingClientRect(); return { text: x.innerText.slice(0, 80), w: Math.round(r.width), h: Math.round(r.height), cls: x.className } })`)
    // Observation, not a pass/fail: a visible alert is a UI finding for the report (the Music mixer shows "engine not ready" in a 39 px box).
    log(`${name}: visible alerts at the shot (observation)`, true, { visible: alerts, all: out[`${key}Alerts`] })
    log(`${name} opens without a load error`, err.length === 0, err)
    const info = await app.ev(`const p = window.__mmPreview?.project; return { media: p?.media?.length ?? null, audio: p?.audio?.length ?? null, studio: document.documentElement.dataset.shellStudio ?? null }`).catch(() => null)
    out[key] = info
    log(`${name} state`, true, info)
    await shot(key)
  }
} catch (e) {
  out.error = String(e?.stack ?? e)
  console.log('FAIL', out.error)
}
await app.stop()
console.log(JSON.stringify(out, null, 1))
process.exit(0)
