// check: oneoff owner=ui1-themes retire-after=never
// UI-1 in-app checks: theme (system/light/dark) x accent, persistence, detached window, screenshots. Run after `npm run build`:
//   node planning/app/checks/ui1-themes.mjs
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const out = []
const log = (name, pass, detail) => {
  out.push({ name, pass, detail })
  console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail))
}
let app
try {
  app = await startFresh({ port: 9381 })
  const file = await app.makeProject({
    name: 'ui1',
    resolution: '1280x720',
    fps: 30,
    sceneLength: 3,
    panels: [
      { rect: { x: 0, y: 0, w: 0.5, h: 1 }, media: 'images/photo01.png' },
      { rect: { x: 0.5, y: 0, w: 0.5, h: 1 }, media: 'images/photo02.png' }
    ]
  })
  await app.open(file)
  await wait(2500)

  const state = () =>
    app.ev(`
const r = document.documentElement; const cs = getComputedStyle(r);
const s = await window.api.getSettings();
return { theme: r.dataset.theme, accent: r.dataset.accent, cssAccent: cs.getPropertyValue('--accent').trim(), bg: cs.getPropertyValue('--bg').trim(), scheme: cs.colorScheme, stored: s?.ui?.appearance ?? null, systemDark: matchMedia('(prefers-color-scheme: dark)').matches, bodyBg: getComputedStyle(document.body).backgroundColor }`)

  const first = await state()
  log('default is Follow system + purple', first.accent === 'purple' && first.theme === (first.systemDark ? 'dark' : 'light'), first)

  // Open Preferences through the Edit menu.
  const openPrefs = () =>
    app.ev(`
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
if (document.querySelector('[data-testid="appearance-settings"]')) return true;
const bar = [...document.querySelectorAll('.menubar-btn')].find((b) => b.textContent.trim().startsWith('Edit'));
if (!bar) return 'no Edit menu';
bar.click(); await wait(300);
const item = [...document.querySelectorAll('[role="menuitem"]')].find((b) => b.textContent.trim().startsWith('Preferences'));
if (!item) return 'no Preferences item';
item.click(); await wait(500);
return !!document.querySelector('[data-testid="appearance-settings"]')`)
  const opened = await openPrefs()
  log('Preferences shows Appearance', opened === true, opened)
  await app.shot(path.join(shotsDir, '162-UI1-prefs-1280.png'))

  const setTheme = (v) =>
    app.ev(`
const s = document.querySelector('[data-testid="theme-pref"]');
const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set;
set.call(s, ${JSON.stringify(v)}); s.dispatchEvent(new Event('change', { bubbles: true }));
await new Promise((r) => setTimeout(r, 700)); return true`)
  const setAccent = (v) =>
    app.ev(`
const b = document.querySelector('[data-testid="accent-swatches"] [data-accent="${v}"]'); if (!b) return false; b.click();
await new Promise((r) => setTimeout(r, 700)); return true`)
  const closePrefs = () =>
    app.ev(`
const b = [...document.querySelectorAll('.modal-actions button')].find((x) => x.textContent.trim() === 'Close'); if (b) b.click();
await new Promise((r) => setTimeout(r, 500)); return !!b`)
  const sizeTo = async (w, h) => {
    await app.ev(`window.resizeTo(${w}, ${h}); return 1`)
    await wait(900)
  }

  for (const theme of ['dark', 'light', 'system']) {
    for (const accent of ['purple', 'orange']) {
      await openPrefs()
      await setTheme(theme)
      await setAccent(accent)
      const st = await state()
      const wantTheme = theme === 'system' ? (st.systemDark ? 'dark' : 'light') : theme
      log(`live switch ${theme}/${accent}`, st.theme === wantTheme && st.accent === accent && st.stored?.theme === theme && st.stored?.accent === accent, st)
      await app.shot(path.join(shotsDir, `162-UI1-prefs-${theme}-${accent}.png`))
      await closePrefs()
      for (const [w, h] of [[1280, 720], [1920, 1080]]) {
        await sizeTo(w, h)
        await app.shot(path.join(shotsDir, `162-UI1-${theme}-${accent}-${w}.png`))
      }
    }
  }

  // Custom accent: a too-dark colour is refused, a visible one is used.
  await sizeTo(1280, 720)
  await openPrefs()
  await setTheme('light')
  const custom = (hex) =>
    app.ev(`
const i = document.querySelector('[data-testid="accent-custom"]');
const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
set.call(i, ${JSON.stringify(hex)}); i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true }));
await new Promise((r) => setTimeout(r, 700));
return { problem: document.querySelector('[data-testid="accent-problem"]')?.textContent ?? null, css: getComputedStyle(document.documentElement).getPropertyValue('--accent').trim(), accent: document.documentElement.dataset.accent }`)
  const bad = await custom('#101010')
  log('too-dark custom colour refused', !!bad.problem && bad.accent !== 'custom', bad)
  const good = await custom('#3b6fd8')
  log('visible custom colour used', !good.problem && good.accent === 'custom' && good.css === '#3b6fd8', good)
  await app.shot(path.join(shotsDir, '162-UI1-prefs-custom.png'))
  await closePrefs()

  // Detached window follows (light theme is set).
  await app.ev(`await window.api.workspace.popOut('library'); return 1`)
  await wait(2500)
  const t = (await app.targets()).find((x) => x.url.includes('view='))
  if (!t) log('detached window opens', false)
  else {
    const d = await app.evOn((x) => x.url.includes('view='), `const r = document.documentElement; return { theme: r.dataset.theme, accent: r.dataset.accent, bg: getComputedStyle(r).getPropertyValue('--bg').trim() }`)
    log('detached window follows the light theme', d.theme === 'light', d)
    await app.shotOf((x) => x.url.includes('view='), path.join(shotsDir, '162-UI1-detached-light.png'))
    await app.ev(`await window.api.workspace.dockAll(); return 1`)
  }
} catch (e) {
  log('script', false, String(e))
} finally {
  if (app) await app.stop()
}
console.log(JSON.stringify({ failed: out.filter((o) => !o.pass).map((o) => o.name) }))
