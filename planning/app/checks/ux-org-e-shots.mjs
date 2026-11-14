// check: oneoff owner=ux-org-e-shots retire-after=never
// UX-studio-organization-pass-e cp2/cp4: Settings (search hit / no hit), Convert, Jobs, Player, Browser in Mirage + Light
// at 1366x768, 1920x1080, 2560x1440 (scale 1) and 1366x768 at 150%. Also measures the Jobs header overflow and Convert checkbox label heights.
// Run after `npm run build`:  powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-org-e-shots.mjs
// Env UXE_CONFIGS="1366x768@1" narrows the matrix.
import path from 'node:path'
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'

const configs = (process.env.UXE_CONFIGS ?? '1366x768@1,1920x1080@1,2560x1440@1,1366x768@1.5').split(',').map((c) => { const [size, scale] = c.split('@'); return { size, scale } })
const themes = ['mirage', 'light']
const out = { shots: [], measures: [], notes: [] }
const note = (m) => { out.notes.push(m); console.log('NOTE', m) }

for (const [i, { size, scale }] of configs.entries()) {
  const tag = `${size}-s${scale}`
  const app = await startFresh({ port: 9410 + i, env: { MM_TEST_WINDOW_SIZE: size, MM_TEST_DPR: scale } })
  const shot = async (theme, name) => {
    const f = path.join(shotsDir, `uxe-${name}-${theme}-${tag}.png`)
    await app.shot(f)
    out.shots.push(f)
  }
  const click = (sel, text) => app.ev(`
const els = [...document.querySelectorAll(${JSON.stringify(sel)})];
const el = ${text ? `els.find((b) => b.textContent.trim().startsWith(${JSON.stringify(text)}))` : 'els[0]'};
if (!el) return false; el.click(); await new Promise((r) => setTimeout(r, 700)); return true`)
  const esc = () => app.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await new Promise((r) => setTimeout(r, 400)); return true`)
  const tab = (name) => click('.view-tabs button', name)
  const search = (text) => app.ev(`
const i = document.querySelector('input[aria-label="Search settings"]'); if (!i) return false
Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, ${JSON.stringify(text)}); i.dispatchEvent(new Event('input', { bubbles: true }))
await new Promise((r) => setTimeout(r, 600)); return true`)
  try {
    await wait(2000)
    for (const theme of themes) {
      // Settings: choose the theme like a user, then search.
      if (await click('.menubar-btn', 'Edit') && await click('[role="menuitem"]', 'Preferences')) {
        if (!(await click(`[data-theme-preview="${theme}"]`))) note(`no theme card ${theme} (${tag})`)
        await wait(800)
        if (await search('theme')) await shot(theme, 'settings-hit'); else note(`no settings search (${tag})`)
        await search('zzzqqq')
        await shot(theme, 'settings-nohit')
        await search('')
        await click('.modal button, [role="dialog"] button, .modal-actions button', 'Close')
      } else note(`no Preferences (${tag}/${theme})`)
      await esc()
      const skin = await app.ev(`return document.documentElement.dataset.skin`)
      if (skin !== theme) note(`theme ${theme} requested, dataset.skin=${skin} (${tag})`)

      if (await tab('Convert')) {
        await shot(theme, 'convert')
        const m = await app.ev(`const hs = [...document.querySelectorAll('input[type="checkbox"]')].map((c) => { const l = c.closest('label'); return l ? Math.round(l.getBoundingClientRect().height * 100) / 100 : null }).filter((h) => h !== null)
return { count: hs.length, minLabelHeight: hs.length ? Math.min(...hs) : null }`)
        out.measures.push({ tag, theme, convertCheckboxLabels: m })
      } else note(`no Convert tab (${tag})`)

      if (await tab('Jobs')) {
        await shot(theme, 'jobs')
        const m = await app.ev(`const t = document.querySelector('.jobs-toolbar'); const g = [...document.querySelectorAll('.jobs-toolbar-group')]
const r = t?.getBoundingClientRect(); const over = g.filter((e) => { const b = e.getBoundingClientRect(); return b.right > r.right + 1 || b.left < r.left - 1 }).length
return t ? { toolbarScrollW: t.scrollWidth, toolbarClientW: t.clientWidth, groups: g.length, groupsOutside: over, pageScrollW: document.documentElement.scrollWidth, innerW: window.innerWidth } : null`)
        out.measures.push({ tag, theme, jobsHeader: m })
      } else note(`no Jobs tab (${tag})`)

      if (await click('.menubar-btn', 'Player')) {
        if (await click('[role="menuitem"]', 'Open Media Player')) await shot(theme, 'player'); else note(`no Open Media Player item (${tag})`)
        await esc()
      } else note(`no Player menu (${tag})`)

      if (await tab('Browser')) await shot(theme, 'browser'); else note(`no Browser tab (${tag})`)
      await tab('Home')
    }
  } catch (e) {
    out.error = `${tag}: ${String(e)}`
    console.log('ERROR', out.error)
  }
  await app.stop()
}
console.log(JSON.stringify(out, null, 1))
