// check: oneoff owner=QA-1.6.18d retire-after=never
// QA-1.6.18d cp2: AI settings (Settings > Advanced > Online AI) and Search everything (Ctrl K) at 100/125/150/200% x themes.
// Per combination: shot, tabbable controls clipped outside the viewport, focus-ring visibility (programmatic focus, not real Tab).
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/qa-1618d-ai-search-walk.mjs
import path from 'node:path'
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'

const SCALES = [1, 1.25, 1.5, 2]
const SKINS = ['mirage', 'light', 'hc']
const results = []
const rec = (name, pass, detail) => {
  results.push({ name, pass: !!pass, detail })
  console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? ''))
}
const H = `
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const press = (el) => { if (!el) return; el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); el.dispatchEvent(new MouseEvent('click', { bubbles: true })); };
`
const setSkin = (skin) =>
  `const r = document.documentElement; if (${JSON.stringify(skin)} === 'hc') { r.dataset.skin = 'mirage'; r.dataset.theme = 'dark'; r.dataset.contrast = 'high'; } else { r.dataset.skin = ${JSON.stringify(skin)}; r.dataset.theme = ${JSON.stringify(skin === 'light' ? 'light' : 'dark')}; delete r.dataset.contrast; } window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 400)); return true`

// Walks every tabbable control inside `rootSel`: focus it, record whether it is inside the viewport and has a visible focus indicator.
const walk = (rootSel) =>
  H + `
  const root = document.querySelector(${JSON.stringify(rootSel)});
  if (!root) return { ok: false, why: 'no-root' };
  const sel = 'a[href],button,input,select,textarea,[tabindex]:not([tabindex="-1"])';
  const els = [...root.querySelectorAll(sel)].filter((e) => !e.disabled && e.offsetParent !== null);
  const bad = [];
  for (const e of els) {
    e.focus({ preventScroll: false }); await wait(30);
    const r = e.getBoundingClientRect();
    const cs = getComputedStyle(e);
    const ring = (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) || (cs.boxShadow && cs.boxShadow !== 'none');
    const inView = r.right > 0 && r.bottom > 0 && r.left < innerWidth && r.top < innerHeight;
    const label = (e.getAttribute('aria-label') || e.getAttribute('data-testid') || e.textContent || e.tagName).trim().slice(0, 40);
    if (!ring || !inView || document.activeElement !== e) bad.push({ label, ring: !!ring, inView, focused: document.activeElement === e });
  }
  return { ok: true, tabbable: els.length, bad: bad.slice(0, 8), badCount: bad.length, overflowX: document.documentElement.scrollWidth > innerWidth + 1 };
`

for (const dpr of SCALES) {
  const tag = `${Math.round(dpr * 100)}`
  const app = await startFresh({
    port: 9490 + Math.round(dpr * 4),
    env: { MM_TEST_WINDOW_SIZE: '1366x768', MM_TEST_WINDOW_MODE: 'desktop', MM_TEST_DPR: String(dpr) }
  })
  try {
    await wait(2000)
    await app.ev(H + `const me = document.querySelector('[data-tile="me"], .login-profile'); if (me) { press(me); me.click(); await wait(900); } return true;`, 30000)
    await wait(800)
    for (const skin of SKINS) {
      await app.ev(setSkin(skin))
      // AI settings
      const opened = await app.ev(
        H + `
        const edit = [...document.querySelectorAll('.menubar-btn, button')].find((x) => (x.textContent || '').trim() === 'Edit');
        if (edit) { press(edit); edit.click(); await wait(300); }
        const item = [...document.querySelectorAll('[role="menuitem"]')].find((e) => /^(Preferences|Settings)/.test((e.textContent || '').trim()));
        if (!item) return { ok: false, why: 'no-Preferences' };
        press(item); item.click(); await wait(800);
        const b = document.querySelector('.settings-nav [data-settings-section="advanced"]');
        if (!b) return { ok: false, why: 'no-advanced' };
        press(b); b.click(); await wait(600);
        const root = document.querySelector('[data-testid="online-assistant-settings"]');
        if (root) root.scrollIntoView({ block: 'start', behavior: 'instant' });
        await wait(300);
        return { ok: !!root };
      `,
        30000
      )
      rec(`AI settings opens @${tag}% ${skin}`, opened?.ok === true, opened)
      if (opened?.ok) {
        const w = await app.ev(walk('[data-testid="online-assistant-settings"]'), 60000)
        rec(`AI settings keyboard/focus @${tag}% ${skin}`, w?.ok && w.badCount === 0 && !w.overflowX, w)
        await app.shot(path.join(shotsDir, `qa1618d-ai-settings-${skin}-${tag}.png`))
      }
      await app.ev(H + `const c = [...document.querySelectorAll('.settings-dialog button, [role="dialog"] button')].find((b) => /^Close$/i.test((b.textContent || '').trim())); if (c) { press(c); c.click(); await wait(400); } return true`, 15000)
      // Search everything
      const s = await app.ev(
        H + `
        document.body.focus();
        document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', code: 'KeyK', ctrlKey: true, bubbles: true }));
        await wait(700);
        const dlg = document.querySelector('[role="dialog"][aria-label="Command Search"]');
        const inp = dlg?.querySelector('input');
        if (!inp) return { ok: false, why: 'no-search' };
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(inp, 'export');
        inp.dispatchEvent(new Event('input', { bubbles: true }));
        await wait(600);
        const r = dlg.getBoundingClientRect();
        return { ok: true, options: dlg.querySelectorAll('[role="option"]').length, inView: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, activeIsInput: document.activeElement === inp };
      `,
        20000
      )
      rec(`Search everything @${tag}% ${skin}`, s?.ok && s.options > 0 && s.inView && s.activeIsInput, s)
      await app.shot(path.join(shotsDir, `qa1618d-search-${skin}-${tag}.png`))
      await app.ev(H + `document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true })); await wait(400); return !document.querySelector('[role="dialog"][aria-label="Command Search"]')`, 10000)
    }
  } catch (e) {
    rec(`harness threw @${tag}%`, false, String(e?.stack || e))
  } finally {
    await app.stop?.().catch?.(() => {})
  }
}
const failed = results.filter((r) => !r.pass)
console.log(JSON.stringify({ pass: failed.length === 0, total: results.length, failed: failed.length }))
process.exit(failed.length ? 1 : 0)
