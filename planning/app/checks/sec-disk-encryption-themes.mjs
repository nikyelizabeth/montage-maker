// check: oneoff owner=SEC-suspend-wipe-harness-and-theme-check retire-after=never
// Settings > Privacy & security > Overview: "Windows drive encryption" row in every theme, 1366x768.
// Asserts: row present and visible inside the dialog, state text readable (contrast >= 4.5 vs row background chain),
// "Open Windows setting" button shows a visible focus ring when focused. Shots: planning/app/shots/disk-encryption-<theme>.png
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/sec-disk-encryption-themes.mjs
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import path from 'node:path'
import { existsSync } from 'node:fs'

const app = await startFresh({
  port: 9412,
  env: { MM_FLAG_MUSIC_STUDIO: '1', MM_ENABLE_LOCK: '1', MM_TEST_WINDOW_SIZE: '1366x768' }
})
const results = []
const check = (name, pass, detail) => {
  results.push({ name, pass: !!pass, detail })
  console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? ''))
}
const H = `
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const press = (el) => { if (!el) return; el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); el.dispatchEvent(new MouseEvent('click', { bubbles: true })); };
`
const THEMES = [
  { id: 'mirage', skin: 'mirage' }, { id: 'studio', skin: 'studio' }, { id: 'hardware', skin: 'hardware' }, { id: 'light', skin: 'light' },
  { id: 'gray', skin: 'gray' }, { id: 'pink', skin: 'pink' }, { id: 'high-contrast', skin: 'mirage', contrast: true }
]
const look = (t) =>
  `const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.skin === 'light' ? 'light' : 'dark')}; ${t.contrast ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 500)); return true`

// WCAG contrast of the state text against the first opaque background up the tree.
const measure = `
  const row = document.querySelector('[data-testid="disk-encryption-row"]');
  if (!row) return { ok: false, why: 'no-row' };
  row.scrollIntoView({ block: 'center' });
  const parse = (c) => { const m = /rgba?\\(([^)]+)\\)/.exec(c); if (!m) return null; const p = m[1].split(',').map((x) => parseFloat(x)); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
  const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const bgOf = (el) => { for (let e = el; e; e = e.parentElement) { const c = parse(getComputedStyle(e).backgroundColor); if (c && c.a > 0.95) return c; } return { r: 255, g: 255, b: 255, a: 1 }; };
  const span = row.querySelector('[data-testid="disk-encryption-state"]');
  const fg = parse(getComputedStyle(span).color); const bg = bgOf(span);
  const l1 = lum(fg), l2 = lum(bg);
  const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  const btn = row.querySelector('button');
  for (let i = 0; i < 20 && /checking/.test(span.textContent || ''); i++) await new Promise((x) => setTimeout(x, 150));
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', code: 'Tab', bubbles: true }));
  btn.blur();
  btn.focus({ focusVisible: true });
  await new Promise((x) => setTimeout(x, 150));
  const cs = getComputedStyle(btn);
  const ring = (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) || (cs.boxShadow && cs.boxShadow !== 'none');
  const rb = row.getBoundingClientRect(); const dlg = (row.closest('.settings-dialog, [role="dialog"]') || document.body).getBoundingClientRect();
  return { ok: true, active: document.activeElement === btn, fv: btn.matches(':focus-visible'), hasFocus: document.hasFocus(), text: span.textContent, ratio: Math.round(ratio * 100) / 100, ring: !!ring, outline: cs.outline, boxShadow: cs.boxShadow, inside: rb.left >= dlg.left - 1 && rb.right <= dlg.right + 1 && rb.width > 0 && rb.height > 0, btnLabel: btn.textContent.trim() };
`

try {
  await wait(2000)
  await app.ev(H + `const me = document.querySelector('[data-tile="me"], .login-profile'); if (me) { press(me); me.click(); await wait(900); } return true;`, 30000)
  await wait(800)
  const pinSet = await app.ev(`
    const s = await window.api.security.get();
    if (s.mode !== 'off') return { ok: true, already: true };
    const r = await window.api.security.setPrimary('', 'pin', '582947');
    return { ok: !!r?.ok };`, 30000)
  check('PIN available for Security re-auth', pinSet?.ok === true, pinSet)

  const opened = await app.ev(H + `
    const edit = [...document.querySelectorAll('.menubar-btn, button')].find((x) => (x.textContent || '').trim() === 'Edit');
    if (edit) { press(edit); edit.click(); await wait(300); }
    const item = [...document.querySelectorAll('[role="menuitem"]')].find((e) => /^(Preferences|Settings)/.test((e.textContent || '').trim()));
    if (!item) return { ok: false, why: 'no-Preferences' };
    press(item); item.click(); await wait(800);
    const b = document.querySelector('.settings-nav [data-settings-section="privacy-security"]');
    if (!b) return { ok: false, why: 'no-nav' };
    press(b); b.click(); await wait(500);
    return { ok: true };`, 30000)
  check('Settings > Privacy & security opens', opened?.ok === true, opened)

  const unlocked = await app.ev(H + `
    const root = document.querySelector('[data-testid="security-reauth"]');
    if (root) {
      const input = root.querySelector('input[aria-label="PIN"], input[type="password"]');
      if (!input) return { ok: false, why: 'no-input' };
      input.focus();
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, '582947');
      input.dispatchEvent(new Event('input', { bubbles: true })); input.dispatchEvent(new Event('change', { bubbles: true }));
      await wait(400);
      const enter = root.querySelector('button[data-key="enter"]'); if (enter) { press(enter); enter.click(); }
      const form = root.querySelector('form'); if (form && document.querySelector('[data-testid="security-reauth"]')) form.requestSubmit();
      await wait(900);
    }
    return { ok: !!document.querySelector('[data-testid="security-tabs"]') };`, 30000)
  check('Security unlocked', unlocked?.ok === true, unlocked)

  await app.shot(path.join(shotsDir, 'disk-encryption-warmup.png')) // capturing brings the window to the foreground
  await app.ev(measure, 15000) // warm-up: first disk-status probe spawns PowerShell and the dialog settles focus
  await wait(1500)
  for (const t of THEMES) {
    await app.ev(look(t))
    let m = await app.ev(measure, 15000)
    // focus-visible only matches while the OS window is focused; right after launch it may not be yet.
    for (let i = 0; i < 4 && m?.hasFocus === false; i++) {
      await wait(1000)
      m = await app.ev(measure, 15000)
    }
    check(`${t.id}: row visible inside dialog`, m?.ok && m.inside && /Open Windows setting/.test(m.btnLabel), m)
    check(`${t.id}: state text contrast >= 4.5`, m?.ratio >= 4.5, { ratio: m?.ratio, text: m?.text })
    check(`${t.id}: button focus ring visible`, m?.ring === true, { outline: m?.outline, boxShadow: m?.boxShadow })
    const shot = path.join(shotsDir, `disk-encryption-${t.id}.png`)
    await app.shot(shot)
    check(`${t.id}: shot written`, existsSync(shot), shot)
  }
} catch (e) {
  check('script error', false, String(e?.stack ?? e))
} finally {
  await app.stop()
  console.log(JSON.stringify({ pass: results.every((r) => r.pass) }))
  process.exit(results.every((r) => r.pass) ? 0 : 1)
}
