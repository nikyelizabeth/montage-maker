// check: regression owner=FIX-REVIEW-1.6.17-ml retire-after=never
// REVIEW-1.6.17 M1: Ctrl K "Insert colour bars" / "Insert credits roll" are enabled and place a generator clip.
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/fix-1617-m1-ctrlk-generators.mjs
import { startFresh, wait } from './lib/fresh.mjs'
let failed = 0
const check = (ok, name, detail) => {
  console.log(ok ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '').slice(0, 600))
  if (!ok) failed++
}
const gens = (app) => app.ev(`return window.__mmPreview.project.arrangement.scenes.flatMap((s) => s.panels.flatMap((p) => p.clips.filter((c) => c.generator).map((c) => c.generator.kind)))`)
const palette = (app, query) =>
  app.ev(`
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', code: 'KeyK', ctrlKey: true, bubbles: true, cancelable: true }))
    await new Promise((r) => setTimeout(r, 500))
    const i = document.querySelector('[aria-label="Search commands"]')
    if (!i) return { open: false }
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
    set.call(i, ${JSON.stringify(query)}); i.dispatchEvent(new Event('input', { bubbles: true }))
    await new Promise((r) => setTimeout(r, 400))
    const top = [...document.querySelectorAll('[data-testid="command-search-list"] [role="option"]')][0]
    const row = top ? { text: top.textContent.replace(/\\s+/g, ' ').slice(0, 80), disabled: top.getAttribute('aria-disabled') === 'true' } : null
    i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
    await new Promise((r) => setTimeout(r, 900))
    return { open: true, row }`)

const app = await startFresh({ port: 9481, env: { MM_TEST_WINDOW_SIZE: '1366x768', MM_TEST_DPR: '1' } })
try {
  const file = await app.makeProject({ name: 'm1gen', sceneLength: 6, panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'videos/clip01.mp4' }] })
  await app.open(file)
  await wait(2500)
  await app.ev(`const b = [...document.querySelectorAll('button')].find((x) => /^4\\s*Preview/.test(x.textContent.trim())); b?.click(); await new Promise((r) => setTimeout(r, 1200)); return !!b`)
  await app.ev(`const b = [...document.querySelectorAll('.mode-switch button')].find((x) => x.textContent.trim().startsWith('Advanced')); b?.click(); await new Promise((r) => setTimeout(r, 900)); return !!b`)
  const before = await gens(app)
  for (const [query, kind] of [['Insert colour bars', 'bars'], ['Insert credits roll', 'credits']]) {
    const r = await palette(app, query)
    check(r.open && r.row && /insert/i.test(r.row.text) && !r.row.disabled, `Ctrl K lists "${query}" enabled`, r)
    await wait(600)
    const after = await gens(app)
    check(after.filter((k) => k === kind).length > before.filter((k) => k === kind).length, `Ctrl K "${query}" adds a ${kind} generator`, { before, after })
  }
} catch (e) {
  check(false, 'run', String(e?.stack ?? e))
} finally {
  await app.stop()
}
console.log(failed ? `FAILED ${failed}` : 'ALL PASS')
process.exit(failed ? 1 : 0)
