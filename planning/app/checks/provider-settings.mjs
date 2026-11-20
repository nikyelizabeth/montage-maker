// check: oneoff owner=AI-provider-ui retire-after=never
// AI-provider-ui: open Settings → Advanced → Online AI; assert multi-provider UI; shot provider-settings-*.
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/provider-settings.mjs
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import path from 'node:path'
import { existsSync } from 'node:fs'

const app = await startFresh({
  port: 9481,
  env: { MM_TEST_WINDOW_SIZE: '1366x768', MM_TEST_WINDOW_MODE: 'desktop', MM_TEST_DPR: '1' }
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

const setTheme = (skin) =>
  `const r = document.documentElement; r.dataset.skin = ${JSON.stringify(skin)}; r.dataset.theme = ${JSON.stringify(skin === 'light' ? 'light' : 'dark')}; delete r.dataset.contrast; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 400)); return true`

const openPrefs = H + `
  const edit = [...document.querySelectorAll('.menubar-btn, button')].find((x) => (x.textContent || '').trim() === 'Edit');
  if (edit) { press(edit); edit.click(); await wait(300); }
  const item = [...document.querySelectorAll('[role="menuitem"]')].find((e) => /^(Preferences|Settings)/.test((e.textContent || '').trim()));
  if (!item) return { ok: false, why: 'no-Preferences' };
  press(item); item.click(); await wait(800);
  return { ok: !!document.querySelector('.settings-dialog, [data-settings-active]') };
`

const selectSection = (id) =>
  H + `
  const b = document.querySelector('.settings-nav [data-settings-section="${id}"]');
  if (!b) return { ok: false, why: 'no-nav', nav: [...document.querySelectorAll('.settings-nav [data-settings-section]')].map((x) => x.getAttribute('data-settings-section')) };
  press(b); b.click(); await wait(600);
  return { ok: document.querySelector('[data-settings-active]')?.getAttribute('data-settings-active') === '${id}', active: document.querySelector('[data-settings-active]')?.getAttribute('data-settings-active') };
`

try {
  await wait(2000)
  await app.ev(
    H + `
    const me = document.querySelector('[data-tile="me"], .login-profile');
    if (me) { press(me); me.click(); await wait(900); }
    return true;
  `,
    30000
  )
  await wait(800)

  await app.ev(setTheme('mirage'))
  const opened = await app.ev(openPrefs, 30000)
  check('Settings opens', opened?.ok === true, opened)

  const nav = await app.ev(selectSection('advanced'), 15000)
  check('Advanced section selected', nav?.ok === true, nav)

  const panel = await app.ev(
    H + `
    const root = document.querySelector('[data-testid="online-assistant-settings"]');
    if (root) root.scrollIntoView({ block: 'start', behavior: 'instant' });
    await wait(400);
    return {
      panel: !!root,
      useOnline: !!document.querySelector('[data-testid="online-assistant-use-online"]'),
      privacy: !!document.querySelector('[data-testid="online-assistant-privacy"]'),
      usage: !!document.querySelector('[data-testid="online-assistant-usage-estimate"]'),
      provider: !!document.querySelector('[data-testid="online-assistant-provider"]'),
      saved: !!document.querySelector('[data-testid="online-assistant-saved-providers"]'),
      savedEmpty: !!document.querySelector('[data-testid="online-assistant-saved-empty"]'),
      toolsHidden: !document.querySelector('[data-testid="online-assistant-openai-tools"]'),
      removeProvider: !!document.querySelector('[data-testid="online-assistant-remove-provider"]'),
      localHint: /Local AI only/i.test(root?.innerText || ''),
      text: (root?.innerText || '').slice(0, 400)
    }
  `,
    15000
  )
  check('Online AI panel', panel?.panel === true, panel)
  check('Use online AI row', panel?.useOnline === true, panel)
  check('Local-only hint when online off', panel?.localHint === true, panel)
  // Local-only mode (default): provider controls are intentionally hidden.
  check('Provider controls hidden in local-only mode', panel?.provider === false && panel?.privacy === false && panel?.removeProvider === false, panel)
  check('Usage estimate', panel?.usage === true, panel)
  check('Saved providers row', panel?.saved === true, panel)
  check('Saved providers empty on fresh profile', panel?.savedEmpty === true, panel)
  check('OpenAI tools hidden without key', panel?.toolsHidden === true, panel)

  // Enable online AI through the billing confirm.
  const enabled = await app.ev(
    H + `
    const row = document.querySelector('[data-testid="online-assistant-use-online"]');
    const sw = row?.querySelector('input[type="checkbox"], [role="switch"], button');
    if (!sw) return { ok: false, why: 'no-switch' };
    press(sw); sw.click(); await wait(500);
    const confirm = document.querySelector('[data-testid="online-assistant-spend-confirm"]');
    if (!confirm) return { ok: false, why: 'no-spend-confirm' };
    press(confirm); confirm.click(); await wait(1200);
    return { ok: !!document.querySelector('[data-testid="online-assistant-provider"]') };
  `,
    20000
  )
  check('Use online AI enabled via billing confirm', enabled?.ok === true, enabled)

  const shown = await app.ev(
    H + `
    return {
      provider: !!document.querySelector('[data-testid="online-assistant-provider"]'),
      privacy: !!document.querySelector('[data-testid="online-assistant-privacy"]'),
      key: !!document.querySelector('[data-testid="online-assistant-key"]'),
      removeProvider: !!document.querySelector('[data-testid="online-assistant-remove-provider"]')
    };
  `,
    10000
  )
  check('Privacy notice', shown?.privacy === true, shown)
  check('Provider select', shown?.provider === true, shown)
  check('Key field', shown?.key === true, shown)
  check('Remove this provider control', shown?.removeProvider === true, shown)

  const pasteShowsTools = await app.ev(
    H + `
    const root = document.querySelector('[data-testid="online-assistant-settings"]');
    const provider = document.querySelector('[data-testid="online-assistant-provider"] select, [data-testid="online-assistant-provider"]');
    // Prefer openai-compatible if a select is present
    const sel = root?.querySelector('select');
    if (sel) {
      const opt = [...sel.options].find((o) => /openai/i.test(o.value) || /openai/i.test(o.textContent || ''));
      if (opt) {
        sel.value = opt.value;
        sel.dispatchEvent(new Event('change', { bubbles: true }));
        await wait(300);
      }
    }
    const key = document.querySelector('[data-testid="online-assistant-key"] input, input[aria-label="Provider key"]');
    if (!key) return { ok: false, why: 'no-key-field' };
    const proto = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
    proto.set.call(key, 'sk-harness-test-key');
    key.dispatchEvent(new Event('input', { bubbles: true }));
    key.dispatchEvent(new Event('change', { bubbles: true }));
    await wait(400);
    return {
      ok: !!document.querySelector('[data-testid="online-assistant-openai-tools"]'),
      test: !!document.querySelector('[data-testid="online-assistant-test"]'),
      refresh: !!document.querySelector('[data-testid="online-assistant-refresh-models"]')
    };
  `,
    15000
  )
  check('Paste key reveals Test connection / Refresh models', pasteShowsTools?.ok === true, pasteShowsTools)
  check('Test connection button', pasteShowsTools?.test === true, pasteShowsTools)
  check('Refresh models button', pasteShowsTools?.refresh === true, pasteShowsTools)

  await app.ev(
    H + `
    const tools = document.querySelector('[data-testid="online-assistant-openai-tools"]');
    if (tools) tools.scrollIntoView({ block: 'center', behavior: 'instant' });
    await wait(300);
    return !!tools;
  `,
    10000
  )

  const shot = path.join(shotsDir, 'provider-settings-mirage-1366x768.png')
  await app.shot(shot)
  check('provider-settings shot', existsSync(shot), shot)

  await app.ev(
    H + `
    const close = [...document.querySelectorAll('.settings-dialog button, [role="dialog"] button')].find((b) => /^Close$/i.test((b.textContent || '').trim()));
    if (close) { press(close); close.click(); await wait(400); }
    return !document.querySelector('.settings-dialog');
  `,
    15000
  )

  const ctrlK = await app.ev(
    H + `
    document.body.focus();
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', code: 'KeyK', ctrlKey: true, bubbles: true }));
    await wait(700);
    const dlg = document.querySelector('[role="dialog"][aria-label="Command Search"]');
    const inp = dlg?.querySelector('input');
    if (!inp) return { ok: false, why: 'no-search', dialogs: [...document.querySelectorAll('[role="dialog"]')].map((d) => d.getAttribute('aria-label')) };
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(inp, 'AI provider');
    inp.dispatchEvent(new Event('input', { bubbles: true }));
    await wait(600);
    const labels = [...dlg.querySelectorAll('[role="option"]')].map((o) => (o.textContent || '').trim()).slice(0, 20);
    return { ok: labels.some((t) => /AI provider settings/i.test(t)), labels };
  `,
    20000
  )
  check('Ctrl K lists AI provider settings', ctrlK?.ok === true, ctrlK)
} catch (e) {
  check('harness threw', false, String(e?.stack || e))
} finally {
  await app.close?.().catch?.(() => {})
  await app.stop?.().catch?.(() => {})
  const failed = results.filter((r) => !r.pass)
  console.log(JSON.stringify({ pass: failed.length === 0, results }, null, 2))
  process.exit(failed.length ? 1 : 0)
}
