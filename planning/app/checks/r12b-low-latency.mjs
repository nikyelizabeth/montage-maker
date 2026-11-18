// check: oneoff owner=R12b-low-latency-record-mode-b retire-after=1.6.14
// R12b low-latency recording in the real app (null audio clock with 2 inputs): the recorder's "Low latency" toggle is off at
// start, turning it on reaches the service (Live readout with a figure), Ctrl K "Low-latency recording" turns it off again (one
// implementation), and the toggle is disabled during a take with the reason as tooltip.
// Shots: recorder with the toggle off (mirage) and on (mirage, light, hc) at 1366x768.
// Run via: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/r12b-low-latency.mjs   (after `npm run build`)
import path from 'node:path'
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'
const app = await startFresh({ port: 9438, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1366x768', MM_TEST_WINDOW_MODE: 'desktop' } })
const results = []
function check(name, pass, detail) { results.push({ name, pass: !!pass }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '')) }
async function poll(body, timeout = 10000) { for (const end = Date.now() + timeout; Date.now() < end;) { const r = await app.ev(body); if (r) return r; await wait(250) } return null }
const THEMES = [{ id: 'mirage', skin: 'mirage' }, { id: 'light', skin: 'light' }, { id: 'hc', skin: 'mirage', contrast: true }]
const look = (t) => `const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.skin === 'light' ? 'light' : 'dark')}; ${t.contrast ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 500)); return true`
const toggle = `document.querySelector('[data-testid="rec-low-latency"]')`
const pressed = () => app.ev(`return ${toggle}?.getAttribute('aria-pressed') ?? null`)
const live = () => app.ev(`return document.querySelector('[data-testid="rec-live-latency"]')?.textContent ?? null`)
const click = (sel, ms = 700) => app.ev(`
  const deadline = Date.now() + 8000
  while (!document.querySelector(${JSON.stringify(sel)}) && Date.now() < deadline) await new Promise((r) => setTimeout(r, 200))
  const el = document.querySelector(${JSON.stringify(sel)}); if (!el) throw new Error('missing ' + ${JSON.stringify(sel)})
  el.click(); await new Promise((r) => setTimeout(r, ${ms})); return true`)
const scroll = () => app.ev(`document.querySelector('[data-testid="rec-low-latency"]')?.scrollIntoView({ block: 'center' }); await new Promise((r) => setTimeout(r, 400)); return true`)
try {
  await wait(1500)
  await click('[data-hub="new-music"]', 800)
  await click('[data-testid="nm-create"]', 2500)
  await wait(1500)
  let nul = null
  for (let i = 0; i < 4 && nul?.ok !== true; i++) { // the session may still be opening its device: try again shortly
    await app.ev(`return await window.api.audio.close()`)
    nul = await app.ev(`return await window.api.audio.debugNull(2)`)
    if (nul?.ok !== true) await wait(1000)
  }
  check('null clock with 2 inputs', nul?.ok === true, nul)
  await wait(800)
  await app.ev(`const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Mix'); b?.click(); await new Promise((r) => setTimeout(r, 900)); return !!b`)
  check('recorder in Mixer Tools', await app.ev(`const d = document.querySelector('[data-testid="mixer-tools"]'); if (d) d.open = true; await new Promise((r) => setTimeout(r, 1200)); return !!document.querySelector('[data-testid="rec-inputs"]')`))
  await click('[data-testid="rec-setup"]', 1500)
  check('strips set up', (await app.ev(`return document.querySelectorAll('[data-testid="rec-strip"]').length`)) >= 1)
  await app.ev(`document.querySelectorAll('[data-testid="rec-arm"]')[0].click(); await new Promise((r) => setTimeout(r, 700)); return true`)
  check('toggle present, off, enabled at start (session only)', (await pressed()) === 'false' && (await app.ev(`return !${toggle}.disabled`)), { pressed: await pressed() })
  check('no Live readout while off', (await live()) === null)
  await scroll()
  await app.shot(path.join(shotsDir, 'r12b-low-latency-off-mirage-1366x768.png'))

  await click('[data-testid="rec-low-latency"]', 1000)
  check('toggle on after a click', (await pressed()) === 'true', { pressed: await pressed(), error: await app.ev(`return [...document.querySelectorAll('[data-testid="rec-inputs"] [role="alert"]')].map((e) => e.textContent)`) })
  const liveText = await poll(`const t = document.querySelector('[data-testid="rec-live-latency"]')?.textContent ?? ''; return /^Live: \\d+\\.\\d ms$/.test(t) ? t : null`)
  check('Live readout shows a figure from the service', liveText, liveText ?? await live())
  await scroll()
  for (const t of THEMES) {
    await app.ev(look(t))
    await app.shot(path.join(shotsDir, `r12b-low-latency-on-${t.id}-1366x768.png`))
  }
  await app.ev(look(THEMES[0]))

  // Ctrl K "Low-latency recording" runs the same toggle (off again).
  await app.ev(`document.activeElement?.blur(); (document.querySelector('[data-testid="studio-search"]') || document.querySelector('[data-testid="topbar-search"]')).click(); return true`)
  await wait(400)
  const search = await app.ev(`
    const i = document.querySelector('.cmd-search input')
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, 'Low-latency recording')
    i.dispatchEvent(new Event('input', { bubbles: true }))
    await new Promise((r) => setTimeout(r, 400))
    const opt = [...document.querySelectorAll('[data-testid="command-search-list"] [role="option"]')].find((o) => o.textContent.includes('Low-latency recording'))
    if (!opt) return { found: false }
    const disabled = opt.getAttribute('aria-disabled') === 'true'
    opt.click()
    await new Promise((r) => setTimeout(r, 1000))
    return { found: true, disabled }`)
  check('Ctrl K finds Low-latency recording (enabled)', search?.found && !search.disabled, search)
  check('Ctrl K turned it off (same toggle)', (await pressed()) === 'false' && (await live()) === null, { pressed: await pressed() })

  // On again, then a take: the toggle is disabled with the reason.
  await click('[data-testid="rec-low-latency"]', 1000)
  await click('[data-testid="rec-start"]', 1000)
  await app.ev(`return await window.api.audio.debugAdvance(48000)`)
  const during = await poll(`const b = ${toggle}; return b && b.disabled ? b.title : null`)
  check('disabled during a take with the reason', /during a take/.test(during ?? ''), during)
  check('still on during the take', (await pressed()) === 'true')
  await click('[data-testid="rec-stop"]', 3000)
  check('enabled again after the take', await poll(`const b = ${toggle}; return b && !b.disabled`))
} catch (error) { check('check completed', false, String(error)); await app.shot(path.join(shotsDir, 'r12b-low-latency-failure.png')).catch(() => {}) }
finally { await app.stop() }
console.log(`${results.filter((r) => r.pass).length}/${results.length} passed`)
process.exit(results.every((r) => r.pass) ? 0 : 1)
