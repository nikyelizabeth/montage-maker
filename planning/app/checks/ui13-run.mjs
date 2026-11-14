// check: oneoff owner=ui13-run retire-after=never
// UI-13 (1.6.2): docked vs detached Properties / Timeline / Library. Run after npm run build:
//   node planning/app/checks/ui13-run.mjs [1280|1920]
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const W = Number(process.argv[2] ?? 1920)
const H = W === 1280 ? 720 : 1080
const tag = `162-UI13-detached-parity-${W}`
const out = (n) => path.join(shotsDir, `${tag}-${n}.png`)
const log = []
const note = (k, v) => { log.push([k, v]); console.log(k, typeof v === 'string' ? v : JSON.stringify(v)) }
const clickJs = `const clk = (el) => { for (const t of ['pointerdown','mousedown','pointerup','mouseup','click']) el.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })) };`
let app
const step = async (name, fn) => { try { await fn() } catch (e) { note('FAIL ' + name, String(e.message ?? e).slice(0, 200)) } }
const size = async () => { await app.ev(`if (document.body.innerText.includes('Exit fullscreen')) await window.api.window.toggleFullscreen(); return 1`).catch(() => {}); await wait(1200); await app.ev(`window.resizeTo(${W}, ${H}); return 1`); await wait(900) }
const detach = (label) => app.ev(`${clickJs} const b = [...document.querySelectorAll('button')].find((x) => (x.getAttribute('aria-label') || '').startsWith('${label}')); if (b) clk(b); await new Promise((r) => setTimeout(r, 2500)); return !!b`)

try {
  app = await startFresh({ port: W === 1280 ? 9378 : 9377 })
  const panels = []
  for (let i = 0; i < 12; i++) panels.push({ rect: { x: (i % 4) / 4, y: Math.floor(i / 4) / 3, w: 0.25, h: 1 / 3 }, media: `images/photo${String((i % 10) + 1).padStart(2, '0')}.png` })
  const file = await app.makeProject({ name: 'ui13', sceneLength: 2, panels })
  await app.open(file)
  await size()
  await wait(1500)
  await step('advanced', async () => {
    await app.ev(`${clickJs} const b = document.querySelector('[data-mode="advanced"]'); if (b) clk(b); await new Promise((r) => setTimeout(r, 1000)); return !!b`)
    await app.shot(out('docked'))
    note('docked-regions', await app.ev(`return [...document.querySelectorAll('.region')].map((r) => ({ c: r.className, w: Math.round(r.getBoundingClientRect().width), h: Math.round(r.getBoundingClientRect().height) }))`))
  })
  const pick = (x) => /popout|view=/i.test(x.url)
  for (const [name, label] of [['properties', 'Show Properties in its own window'], ['timeline', 'Show Timeline in its own window'], ['library', 'Show Media']]) {
    await step('detach-' + name, async () => {
      note('clicked ' + name, await detach(label))
      note('targets', (await app.targets()).map((x) => x.url.slice(-70)))
      await app.shot(out(`main-after-${name}`))
      const info = await app.evOn(pick, `return { title: document.title, head: document.querySelector('.view-head')?.innerText, theme: document.documentElement.dataset.theme, accent: document.documentElement.dataset.accent, bg: getComputedStyle(document.body).backgroundColor }`).catch((e) => String(e))
      note('detached-' + name, info)
      await app.shotOf(pick, out(`window-${name}`)).catch((e) => note('shot-fail', String(e)))
    })
  }
  await step('rails', async () => {
    note('rails', await app.ev(`return [...document.querySelectorAll('.detached-rail')].map((r) => ({ label: r.innerText.replace(/\\s+/g, ' '), w: Math.round(r.getBoundingClientRect().width), h: Math.round(r.getBoundingClientRect().height) }))`))
  })
} finally {
  writeFileSync(path.join(shotsDir, `${tag}-log.json`), JSON.stringify(log, null, 1))
  if (app) await app.stop()
}
