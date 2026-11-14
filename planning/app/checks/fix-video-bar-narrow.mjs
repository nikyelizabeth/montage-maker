// check: oneoff owner=fix-video-bar-narrow retire-after=never
// FIX-video-bar-narrow-estimate-and-overflow: the export-estimate chip is visible at every width >= 1024 in the Video and Music Video
// studio bars, the overflow is labelled "More ▾" and sits BEFORE the AI button, no "···" button, nothing clipped.
// Run after `npm run build`:  powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/fix-video-bar-narrow.mjs
import path from 'node:path'
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'

const sizes = ['1024x768', '1280x800', '1366x768']
const fails = []

const probe = `
const bar = document.querySelector('.studio-bar');
if (!bar) return { bar: false };
const vis = (el) => { if (!el) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.left >= 0 && r.right <= innerWidth; };
const est = bar.querySelector('.studio-estimate, .estimate-btn, [data-testid="toolbar-estimate"]');
const kids = [...bar.children];
const more = kids.findIndex((k) => k.matches('.more-btn') || k.querySelector('.more-btn'));
const ai = kids.findIndex((k) => k.matches('.ai-btn') || k.querySelector('.ai-btn'));
const dots = [...bar.querySelectorAll('button')].filter((b) => /^[·.…]+$/.test(b.textContent.trim()) ).length;
const moreText = more >= 0 ? kids[more].textContent.trim() : null;
const clipped = [...bar.querySelectorAll('button')].filter((b) => { const r = b.getBoundingClientRect(); return r.width > 0 && (r.right > innerWidth + 0.5 || r.left < -0.5); }).map((b) => b.textContent.trim() || b.getAttribute('aria-label'));
return { bar: true, estimate: vis(est), estimateText: est ? est.textContent.trim() : null, more, ai, moreText, dots, clipped, overflowX: bar.scrollWidth > bar.clientWidth + 1 };`

for (const [i, size] of sizes.entries()) {
  const app = await startFresh({ port: 9480 + i, env: { MM_TEST_WINDOW_SIZE: size } })
  const click = (sel) => app.ev(`const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return false; el.click(); await new Promise((r) => setTimeout(r, 700)); return true`)
  const clickText = (sel, text) => app.ev(`const el = [...document.querySelectorAll(${JSON.stringify(sel)})].find((b) => b.textContent.trim().startsWith(${JSON.stringify(text)})); if (!el) return false; el.click(); await new Promise((r) => setTimeout(r, 700)); return true`)
  const studio = async (id) => {
    if (await click(`[data-studio="${id}"]`)) return true
    if (!(await click('[aria-label^="Page:"]'))) return false
    const label = { video: 'Video Studio', combined: 'Music Video' }[id]
    return app.ev(`const el = [...document.querySelectorAll('[role^="menuitem"]')].find((b) => b.textContent.trim().replace(/^●\\s*/, '').startsWith(${JSON.stringify(label)})); if (!el) return false; el.click(); await new Promise((r) => setTimeout(r, 700)); return true`)
  }
  try {
    await wait(2000)
    await clickText('button', 'New')
    await wait(800)
    for (const id of ['video', 'combined']) {
      if (!(await studio(id))) { fails.push(`${size} cannot reach ${id}`); continue }
      for (const m of id === 'video' ? ['Quick', 'Advanced'] : ['Advanced']) {
        if (id === 'video') await clickText('[role="radio"], button', m)
        await wait(400)
        const r = await app.ev(probe)
        const problems = []
        if (!r.bar) problems.push('no studio bar')
        else {
          if (!r.estimate) problems.push('estimate chip missing/clipped')
          if (r.dots) problems.push('"···" button present')
          if (r.more >= 0 && r.moreText !== 'More ▾') problems.push(`More label "${r.moreText}"`)
          if (r.more >= 0 && r.ai >= 0 && r.more > r.ai) problems.push('More is after AI')
          if (r.clipped.length) problems.push(`clipped: ${r.clipped.join(',')}`)
        }
        console.log(problems.length ? 'FAIL' : 'PASS', size, id, m, JSON.stringify(r), problems.join('; '))
        if (problems.length) fails.push(`${size} ${id} ${m}: ${problems.join('; ')}`)
        await app.shot(path.join(shotsDir, `fix-video-bar-${id}-${m.toLowerCase()}-${size}.png`))
      }
    }
  } catch (e) {
    fails.push(`${size}: ${String(e)}`)
  }
  await app.stop()
}
console.log(fails.length ? `FAILED: ${fails.join(' | ')}` : 'ALL PASS')
process.exit(fails.length ? 1 : 0)
