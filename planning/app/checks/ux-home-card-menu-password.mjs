// UX-home-card-menu-password-and-rename: ⋯ menu on Home cards (unprotected + protected).
// Run (after npm run build):
//   powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-home-card-menu-password.mjs
import { existsSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'

const results = []
const check = (name, pass, detail) => {
  results.push({ name, pass: !!pass, detail })
  console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail))
}

const outDir = path.join(shotsDir, 'home-card-menu')
mkdirSync(outDir, { recursive: true })

const goHome = `const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const hub = () => !!document.querySelector('.hub-recent, .hub-view');
if (hub()) return { ok: true, via: 'already' };
const p = document.querySelector('.studio-bar .studio-pill');
if (p) {
  p.click(); await sleep(400);
  const it = [...document.querySelectorAll('[role="menuitemradio"], [role="menuitem"]')].find((e) => /^Home$/i.test((e.textContent || '').trim()));
  if (it) { it.click(); await sleep(1200); if (hub()) return { ok: true, via: 'pill' }; }
}
const f = [...document.querySelectorAll('.menubar-btn')].find((x) => x.textContent.trim() === 'File');
if (f) {
  f.click(); await sleep(400);
  const it = [...document.querySelectorAll('[role="menuitem"]')].find((x) => /^Home\\b/.test(x.textContent.trim()));
  if (it) { it.click(); await sleep(1200); if (hub()) return { ok: true, via: 'file' }; }
}
return { ok: hub(), via: 'none' }`

const openMore = `const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const item = document.querySelector('.hub-recent-item');
if (!item) return { ok: false, reason: 'no-card' };
item.querySelector('.hub-recent-actions')?.style && (item.querySelector('.hub-recent-actions').style.display = 'flex');
const btn = item.querySelector('.hub-recent-more, [aria-label^="More actions"]');
if (!btn) return { ok: false, reason: 'no-more' };
btn.click();
await sleep(400);
const labels = [...document.querySelectorAll('[role="menuitem"]')].map((e) => (e.textContent || '').trim()).filter(Boolean);
return { ok: labels.length > 0, labels, protect: item.getAttribute('data-hub-protect') }`

const app = await startFresh({
  port: 9417,
  data: path.join(tmpdir(), `mm-home-card-menu-${Date.now()}`),
  env: { MM_TEST_WINDOW_SIZE: '1440x900', MM_FLAG_MUSIC_STUDIO: '1' }
})
try {
  await wait(1500)
  const file = await app.makeProject({ name: 'home-card-menu', panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  check('seeded project', !!file && existsSync(file), file)

  const home1 = await app.ev(goHome)
  check('on Home', home1?.ok === true, home1)
  await wait(800)

  const menu1 = await app.ev(openMore)
  check('unprotected menu has Add password…', Array.isArray(menu1?.labels) && menu1.labels.includes('Add password…'), menu1)
  check('unprotected menu has Rename…', Array.isArray(menu1?.labels) && menu1.labels.includes('Rename…'), menu1)
  check('unprotected menu has no Lock now', Array.isArray(menu1?.labels) && !menu1.labels.includes('Lock now'), menu1)

  // Hover Rename… (first row): no tooltip may cover the rows below it.
  await app.ev(`const it = [...document.querySelectorAll('[role="menuitem"]')].find((e) => /^Rename/.test((e.textContent || '').trim())); it?.focus(); it?.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })); return !!it`)
  await wait(900)
  const shot1 = path.join(outDir, 'home-card-menu-unprotected.png')
  await app.shot(shot1)
  check('shot unprotected menu', existsSync(shot1), shot1)
  check('no menu row carries a tooltip', await app.ev(`return [...document.querySelectorAll('[role="menuitem"]')].every((e) => !e.getAttribute('title'))`), 'title attrs')

  // Add password via the card menu → existing ProtectProjectDialog
  await app.ev(`const it = [...document.querySelectorAll('[role="menuitem"]')].find((e) => /^Add password/.test((e.textContent || '').trim())); if (!it) throw new Error('Add password missing'); it.click(); return true`)
  await wait(500)
  const menusAfter = await app.ev(`return [...document.querySelectorAll('[role="menuitem"]')].filter((e) => !e.closest('.menubar') && !e.classList.contains('menubar-btn') && !['File','Edit','View','Media','AI','Tools','Window','Help'].includes((e.textContent || '').trim())).length + document.querySelectorAll('.popup-root, .context-menu').length`)
  check('menu closed once the password dialog is open', menusAfter === 0, menusAfter)
  await app.shot(path.join(outDir, 'home-card-menu-add-password-dialog.png'))
  await app.ev(`
    const inputs = [...document.querySelectorAll('input[type="password"]')];
    if (inputs.length < 2) throw new Error('password fields missing: ' + inputs.length);
    for (const input of inputs.slice(0, 2)) {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, 'Home-card-test-password-1!');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
    return inputs.length
  `)
  await wait(200)
  await app.ev(`const b = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Protect project'); if (!b || b.disabled) throw new Error('Protect unavailable'); b.click(); return true`)
  for (let i = 0; i < 40; i++) {
    if (await app.ev(`return document.body.textContent.includes('Save the recovery key') || document.body.textContent.includes('recovery key')`)) break
    await wait(200)
  }
  await app.ev(`
    const b = [...document.querySelectorAll('button')].find((b) => /I've saved it|Done|Close/i.test(b.textContent.trim()));
    if (b) b.click();
    return !!b
  `)
  await wait(600)

  const home2 = await app.ev(goHome)
  check('still/back on Home after protect', home2?.ok === true, home2)
  await wait(800)

  const menu2 = await app.ev(openMore)
  check('protected menu has Change password…', Array.isArray(menu2?.labels) && menu2.labels.includes('Change password…'), menu2)
  check('protected menu has Remove password…', Array.isArray(menu2?.labels) && menu2.labels.includes('Remove password…'), menu2)
  check('protected menu has Lock now', Array.isArray(menu2?.labels) && menu2.labels.includes('Lock now'), menu2)
  check('protected menu has no Add password…', Array.isArray(menu2?.labels) && !menu2.labels.includes('Add password…'), menu2)

  const shot2 = path.join(outDir, 'home-card-menu-protected.png')
  await app.shot(shot2)
  check('shot protected menu', existsSync(shot2), shot2)

  // Esc closes menu so Lock now can be clicked cleanly next session if needed
  await app.ev(`document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return true`)
} catch (e) {
  check('check ran to completion', false, String(e?.stack ?? e))
  await app.shot(path.join(outDir, 'home-card-menu-failure.png')).catch(() => {})
} finally {
  await app.stop()
}
const failed = results.some((c) => !c.pass)
console.log(`${results.filter((r) => r.pass).length}/${results.length} passed`)
process.exit(failed ? 1 : 0)
