// check: oneoff owner=R12b-track-presets-b retire-after=1.6.14
// Track / strip presets in the real app: strip ⋯ menu shows Save as preset… / Apply preset…; the save dialog names and
// stores a strip preset; + Add track › From preset… opens the apply dialog with the saved row; New track from preset
// adds a track. Shots of the strip menu, the Add track menu, the save dialog and the apply dialog (mirage/light/hc) at
// 1366x768; help image copied from the apply dialog.
// Run via: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/r12b-track-presets.mjs   (after `npm run build`)
import { spawnSync } from 'node:child_process'
import path from 'node:path'
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'

const SIZE = '1366x768'
const app = await startFresh({
  port: 9441,
  env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: SIZE, MM_TEST_WINDOW_MODE: 'desktop' }
})
const results = []
const shots = []
function check(name, pass, detail) {
  results.push({ name, pass: !!pass })
  console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '').slice(0, 600))
}
async function poll(body, timeout = 12000) {
  for (const end = Date.now() + timeout; Date.now() < end;) {
    const r = await app.ev(body).catch(() => null)
    if (r) return r
    await wait(250)
  }
  return null
}
const THEMES = [
  { id: 'mirage', skin: 'mirage' },
  { id: 'light', skin: 'light' },
  { id: 'hc', skin: 'mirage', contrast: true }
]
const look = (t) => `const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.skin === 'light' ? 'light' : 'dark')}; ${t.contrast ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 500)); return true`
const click = (sel, ms = 700) => app.ev(`
  const deadline = Date.now() + 8000
  while (!document.querySelector(${JSON.stringify(sel)}) && Date.now() < deadline) await new Promise((r) => setTimeout(r, 200))
  const el = document.querySelector(${JSON.stringify(sel)}); if (!el) throw new Error('missing ' + ${JSON.stringify(sel)})
  el.click(); await new Promise((r) => setTimeout(r, ${ms})); return true`)
const openStripMenu = `const strip = document.querySelector('[data-testid="mixer-strip"]');
  const m = strip?.querySelector('[data-testid="mixer-menu"]');
  if (!m) return false;
  if (!m.open) m.querySelector('summary')?.click();
  for (let i = 0; i < 30 && !document.querySelector('[data-testid="mixer-menu-panel"]'); i++) await new Promise((r) => setTimeout(r, 50));
  const p = document.querySelector('[data-testid="mixer-menu-panel"]');
  return !!(p && getComputedStyle(p).visibility === 'visible')`
const closeStripMenu = `const m = document.querySelector('[data-testid="mixer-menu"]'); if (m?.open) m.querySelector('summary')?.click(); await new Promise((r) => setTimeout(r, 300)); return true`
const setField = (sel, value) => app.ev(`
  const i = document.querySelector(${JSON.stringify(sel)});
  if (!i) return false;
  const proto = i.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value').set.call(i, ${JSON.stringify(value)});
  i.dispatchEvent(new Event('input', { bubbles: true }));
  await new Promise((r) => setTimeout(r, 300));
  return true`)

try {
  await wait(1500)
  await click('[data-hub="new-music"]', 800)
  await click('[data-testid="nm-create"]', 2500)
  await wait(1200)
  // Ensure at least one audio track (new music may start empty depending on template).
  const strips = await app.ev(`return document.querySelectorAll('[data-testid="mixer-strip"]').length`)
  if (!strips) {
    await click('[data-testid="arr-add-track"]', 500)
    await app.ev(`const b = [...document.querySelectorAll('[role="menuitem"]')].find((x) => /^Audio/.test((x.textContent || '').trim())); if (!b) return false; b.click(); await new Promise((r) => setTimeout(r, 900)); return true`)
  }
  await app.ev(`const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Mix'); b?.click(); await new Promise((r) => setTimeout(r, 1000)); return !!b`)
  check('mixer strip present', await poll(`return !!document.querySelector('[data-testid="mixer-strip"]')`))

  // 1) Strip ⋯ menu entries
  check('strip ⋯ menu opens', await app.ev(openStripMenu))
  const stripEntries = await app.ev(`
    const p = document.querySelector('[data-testid="mixer-menu-panel"]');
    if (!p) return null;
    return {
      save: !!p.querySelector('[data-testid="mixer-preset-save"]'),
      apply: !!p.querySelector('[data-testid="mixer-preset-apply"]'),
      saveText: p.querySelector('[data-testid="mixer-preset-save"]')?.textContent?.trim() ?? null,
      applyText: p.querySelector('[data-testid="mixer-preset-apply"]')?.textContent?.trim() ?? null
    }`)
  check('strip menu has Save as preset… and Apply preset…', stripEntries?.save && stripEntries?.apply, stripEntries)
  await app.shot(path.join(shotsDir, `r12b-track-presets-strip-menu-mirage-${SIZE}.png`))
  shots.push(`r12b-track-presets-strip-menu-mirage-${SIZE}.png`)

  // 2) Save dialog
  await app.ev(`document.querySelector('[data-testid="mixer-menu-panel"] [data-testid="mixer-preset-save"]')?.click(); await new Promise((r) => setTimeout(r, 800)); return true`)
  check('save dialog open', await poll(`return !!document.querySelector('[role="dialog"] [data-testid="track-preset-name"]')`))
  check('save name field filled from track', await setField('[data-testid="track-preset-name"] input, [data-testid="track-preset-name"]', 'Lead strip'))
  // RadioGroup: pick Strip only (default) — leave as-is; confirm Save is enabled.
  check('Save preset enabled', await poll(`const b = document.querySelector('[data-testid="track-preset-save"]'); return b && !b.disabled`))
  for (const t of THEMES) {
    await app.ev(look(t))
    const f = path.join(shotsDir, `r12b-track-presets-save-${t.id}-${SIZE}.png`)
    await app.shot(f)
    shots.push(path.basename(f))
  }
  await app.ev(look(THEMES[0]))
  await click('[data-testid="track-preset-save"]', 1000)
  check('save dialog closed after Save', await poll(`return !document.querySelector('[role="dialog"] [data-testid="track-preset-name"]')`))
  await app.ev(closeStripMenu)

  // 3) Add track › From preset… (Add track lives on Arrange, not Mix)
  await app.ev(`document.querySelector('[data-testid="music-view-arrange"]')?.click(); await new Promise((r) => setTimeout(r, 1200)); return true`)
  const addBtn = await poll(`return !!document.querySelector('[data-testid="arr-add-track"]')`)
  check('Add track button present', !!addBtn)
  await click('[data-testid="arr-add-track"]', 500)
  const addMenu = await poll(`
    const items = [...document.querySelectorAll('[role="menuitem"]')].map((x) => (x.textContent || '').trim());
    return items.includes('From preset…') ? items : null`)
  check('Add track menu has From preset…', Array.isArray(addMenu), addMenu)
  await app.shot(path.join(shotsDir, `r12b-track-presets-add-menu-mirage-${SIZE}.png`))
  shots.push(`r12b-track-presets-add-menu-mirage-${SIZE}.png`)

  await app.ev(`const b = [...document.querySelectorAll('[role="menuitem"]')].find((x) => (x.textContent || '').trim() === 'From preset…'); if (!b) return false; b.click(); await new Promise((r) => setTimeout(r, 900)); return true`)
  check('apply dialog open', await poll(`return !!document.querySelector('[data-testid="track-preset-list"]')`))
  const list = await app.ev(`return [...document.querySelectorAll('[data-testid="track-preset-list"] [role="button"], [data-testid="track-preset-list"] > *')].map((e) => e.textContent?.trim())`)
  // ListRow may not use role=button — fall back to any child text.
  const rows = await app.ev(`return [...document.querySelectorAll('[data-testid="track-preset-list"] *')].map((e) => e.textContent?.trim()).filter(Boolean)`)
  const hasLead = (list || []).some((t) => /Lead strip/.test(t || '')) || (rows || []).some((t) => /Lead strip/.test(t || ''))
  check('saved preset listed in apply dialog', hasLead, { list, rows })
  await app.ev(`
    const row = [...document.querySelectorAll('[data-testid="track-preset-list"] *')].find((e) => /Lead strip/.test(e.textContent || ''));
    row?.click(); await new Promise((r) => setTimeout(r, 400)); return !!row`)
  check('New track from preset enabled', await poll(`const b = document.querySelector('[data-testid="track-preset-new"]'); return b && !b.disabled`))
  for (const t of THEMES) {
    await app.ev(look(t))
    const f = path.join(shotsDir, `r12b-track-presets-apply-${t.id}-${SIZE}.png`)
    await app.shot(f)
    shots.push(path.basename(f))
  }
  await app.ev(look(THEMES[0]))
  const before = await app.ev(`return document.querySelectorAll('[data-testid="mixer-strip"], [data-testid="arr-track"]').length`)
  await click('[data-testid="track-preset-new"]', 1200)
  check('apply dialog closed after New track', await poll(`return !document.querySelector('[data-testid="track-preset-list"]')`))
  const after = await app.ev(`return document.querySelectorAll('[data-testid="mixer-strip"], [data-testid="arr-track"]').length`)
  check('new track created from preset', typeof after === 'number' && typeof before === 'number' && after > before, { before, after })

  // Help image from the apply dialog (re-open with the saved preset selected).
  await click('[data-testid="arr-add-track"]', 500)
  await app.ev(`const b = [...document.querySelectorAll('[role="menuitem"]')].find((x) => (x.textContent || '').trim() === 'From preset…'); b?.click(); await new Promise((r) => setTimeout(r, 900)); return true`)
  await app.ev(`
    const row = [...document.querySelectorAll('[data-testid="track-preset-list"] *')].find((e) => /Lead strip/.test(e.textContent || ''));
    row?.click(); await new Promise((r) => setTimeout(r, 400)); return true`)
  const helpSrc = path.join(shotsDir, `r12b-track-presets-apply-mirage-${SIZE}.png`)
  await app.shot(helpSrc)
  const helpDst = path.join(process.cwd(), 'docs', 'help', 'music', 'images', 'track-presets.png')
  const copy = spawnSync('npm', ['run', 'help:shot', '--', helpSrc, helpDst], { encoding: 'utf8', shell: true })
  check('help:shot copied track-presets.png', copy.status === 0, { status: copy.status, err: (copy.stderr || copy.stdout || '').slice(0, 300) })
  shots.push('docs/help/music/images/track-presets.png')
} catch (error) {
  check('check completed', false, String(error))
  await app.shot(path.join(shotsDir, 'r12b-track-presets-failure.png')).catch(() => {})
} finally {
  await app.stop()
}
console.log(`shots: ${shots.join(', ')}`)
console.log(`${results.filter((r) => r.pass).length}/${results.length} passed`)
process.exit(results.every((r) => r.pass) ? 0 : 1)
