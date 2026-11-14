// check: oneoff owner=ux-menu-row-everywhere retire-after=never
// FIX-menu-row-always-visible: the File/Edit/... menu row must be visible in every app state except Login and first-run Onboarding.
// Run after `npm run build`:  powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-menu-row-everywhere.mjs
// For each window size it visits Home, Video (Quick, Advanced), Music (Arrange/Mix/Edit), Music Video, page switches and F11 fullscreen, and
// asserts every .menubar-btn (or the compact Menu button) is inside the window and the element at its centre belongs to the row.
import path from 'node:path'
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'

const sizes = ['1280x800', '1024x768']
const out = { rows: [], shots: [], fails: [] }

const probe = `
const row = document.querySelector('.menubar');
const compact = document.querySelector('.header-row1 button[aria-label="Menu"]');
const btns = row ? [...row.querySelectorAll('.menubar-btn')] : compact ? [compact] : [];
const bad = [];
for (const b of btns) {
  const r = b.getBoundingClientRect();
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  const hit = document.elementFromPoint(cx, cy);
  const inside = r.width > 0 && r.height > 0 && r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight;
  const owned = !!hit && (hit === b || b.contains(hit) || hit.contains(b));
  if (!inside || !owned) bad.push({ label: b.textContent.trim(), inside, owned, rect: [r.left, r.top, r.width, r.height], hit: hit ? hit.tagName + '.' + hit.className : null });
}
return { mode: row ? 'full' : compact ? 'compact' : 'none', count: btns.length, bad, innerWidth };`

for (const [i, size] of sizes.entries()) {
  const app = await startFresh({ port: 9470 + i, env: { MM_TEST_WINDOW_SIZE: size } })
  const check = async (state) => {
    const r = await app.ev(probe)
    // Full menu bar expected from 1000 px up; the compact Menu button is allowed only below that.
    const ok = r.mode !== 'none' && r.count > 0 && r.bad.length === 0 && (r.mode === 'full' || r.innerWidth < 1000)
    out.rows.push({ size, state, ...r, ok })
    console.log(ok ? 'PASS' : 'FAIL', size, state, JSON.stringify(r))
    if (!ok) out.fails.push(`${size} ${state}`)
    return ok
  }
  const click = (sel) => app.ev(`const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return false; el.click(); await new Promise((r) => setTimeout(r, 700)); return true`)
  const clickText = (sel, text) => app.ev(`const el = [...document.querySelectorAll(${JSON.stringify(sel)})].find((b) => b.textContent.trim().startsWith(${JSON.stringify(text)})); if (!el) return false; el.click(); await new Promise((r) => setTimeout(r, 700)); return true`)
  const studio = async (id) => {
    if (await click(`[data-studio="${id}"]`)) return true
    // Below 1440 px the studio tabs give way: the page pill at the left of the studio bar lists the studios (one page selector).
    if (!(await click('[aria-label^="Page:"]'))) await click('button[aria-label="Studio"]')
    const label = { video: 'Video Studio', music: 'Music Studio', combined: 'Music Video' }[id]
    // The checked radio item starts with a "●" mark; compare without it.
    return app.ev(`const el = [...document.querySelectorAll('[role^="menuitem"]')].find((b) => b.textContent.trim().replace(/^●\\s*/, '').startsWith(${JSON.stringify(label)})); if (!el) return false; el.click(); await new Promise((r) => setTimeout(r, 700)); return true`)
  }
  try {
    await wait(2000)
    await check('home')
    // Open a new empty project so the studios exist (Home "New" button or File > New).
    await clickText('button', 'New')
    await wait(800)
    for (const id of ['video', 'music', 'combined']) {
      if (!(await studio(id))) { out.fails.push(`${size} cannot reach studio ${id}`); continue }
      await check(`studio ${id}`)
      if (id === 'music') {
        for (const tab of ['Arrange', 'Mix', 'Edit']) {
          if (await clickText('[role="tab"], button', tab)) await check(`music ${tab}`)
        }
      }
      await app.shot(path.join(shotsDir, `menu-row-${id}-${size}.png`))
    }
    await studio('video')
    for (const m of ['Quick', 'Advanced']) {
      if (await clickText('[role="radio"], button', m)) await check(`video ${m}`)
    }
    // Page switches through the page menu.
    for (const page of ['Library', 'Convert', 'Split', 'Jobs', 'Browser', 'Player']) {
      await click('.studio-bar .menu-btn, .studio-bar button[aria-haspopup="menu"]')
      if (await clickText('[role^="menuitem"]', page)) await check(`page ${page}`)
    }
    // Fullscreen (F11 path used by the app).
    await app.ev(`window.api.window.toggleFullscreen(); await new Promise((r) => setTimeout(r, 1200)); return true`)
    await check('fullscreen')
    await app.shot(path.join(shotsDir, `menu-row-fullscreen-${size}.png`))
    await app.ev(`window.api.window.toggleFullscreen(); await new Promise((r) => setTimeout(r, 1200)); return true`)
  } catch (e) {
    out.fails.push(`${size}: ${String(e)}`)
  }
  await app.stop()
}
console.log(out.fails.length ? `FAILED: ${out.fails.join('; ')}` : 'ALL PASS')
process.exit(out.fails.length ? 1 : 0)
