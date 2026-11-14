// check: oneoff owner=ux-in-app-help-fix retire-after=never
// FIX-UX-in-app-help-review: search under the tabs on every Help tab, compact Show-me callout,
// offline footer, boxed keycaps; Home and Music Arrange at 1366x768.
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-in-app-help-fix.mjs
// Requires a current `npm run build`.
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import path from 'node:path'

const app = await startFresh({ port: 9393, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1366x768' } })
const results = []
const check = (name, pass, detail) => {
  results.push({ name, pass: !!pass, detail })
  console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? ''))
}
const shot = (n) => app.shot(path.join(shotsDir, `ux-in-app-help-fix-${n}-mirage-1366x768.png`))

const setReactInput = (selector, value) => `
const inp = document.querySelector(${JSON.stringify(selector)});
if (!inp) return null;
const proto = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value');
proto.set.call(inp, ${JSON.stringify(value)});
inp.dispatchEvent(new Event('input', { bubbles: true }));
await new Promise((r) => setTimeout(r, 400));
return inp.value;
`
const openHelp = `
  const w = (ms) => new Promise((r) => setTimeout(r, ms));
  if (!document.querySelector('[data-testid="help-panel"]')) {
    const b = document.querySelector('[data-testid="topbar-help"]');
    if (b && b.getBoundingClientRect().width > 0) b.click();
    else window.dispatchEvent(new KeyboardEvent('keydown', { key: 'F1', bubbles: true, cancelable: true }));
    await w(700);
  }
  return !!document.querySelector('[data-testid="help-panel"]');
`
const tabState = `
  const p = document.querySelector('[data-testid="help-panel"]');
  const s = p?.querySelector('[data-testid="help-search"]');
  const r = s?.getBoundingClientRect();
  const tabs = p?.querySelector('.help-tabs')?.getBoundingClientRect();
  return { search: !!s && r.width > 0, underTabs: !!(r && tabs && r.top >= tabs.bottom - 1), footer: p?.querySelector('[data-testid="help-footer"]')?.textContent.trim() ?? null };
`

try {
  await app.ev(`document.documentElement.dataset.skin = 'mirage'; document.documentElement.dataset.theme = 'dark'; window.dispatchEvent(new Event('mm-appearance')); return true`)
  await wait(400)
  check('Help opens on Home', (await app.ev(openHelp)) === true)

  for (const tab of ['screen', 'guides', 'shortcuts']) {
    await app.ev(`document.querySelector('[data-testid="help-tab-${tab}"]')?.click(); await new Promise((r) => setTimeout(r, 300)); return true`)
    const st = await app.ev(tabState)
    check(`search field under the tabs on ${tab}`, st.search && st.underTabs, st)
    if (tab === 'screen') {
      check('footer says works offline', /Works offline/.test(st.footer ?? ''), st)
      const kbd = await app.ev(`const k = document.querySelector('.help-shortcut-row kbd'); if (!k) return null; const c = getComputedStyle(k); return { border: c.borderTopWidth, style: c.borderTopStyle }`)
      check('SHORTCUTS HERE keys are boxed keycaps', kbd && kbd.style === 'solid' && kbd.border !== '0px', kbd)
      await shot('screen')
    }
  }

  await app.ev(`document.querySelector('[data-testid="help-tab-screen"]')?.click(); await new Promise((r) => setTimeout(r, 300)); return true`)
  await app.ev(setReactInput('[data-testid="help-search"]', 'export'))
  const res = await app.ev(`const l = document.querySelector('[data-testid="help-search-results"]'); return { shown: !!l, n: l ? l.querySelectorAll('li button').length : 0, first: l?.querySelector('strong')?.textContent ?? null }`)
  check('typing on For this screen shows matching guides', res.shown && res.n > 0, res)
  await shot('search')
  const opened = await app.ev(`
    const s = document.querySelector('[data-testid="help-search"]');
    s.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    await new Promise((r) => setTimeout(r, 400));
    return document.querySelector('.tutorial-topic h3')?.textContent ?? null`)
  check('Enter jumps to the first result', opened && opened === res.first, { opened, first: res.first })
  await app.ev(setReactInput('[data-testid="help-search"]', ''))

  await app.ev(`document.querySelector('[data-testid="help-tab-screen"]')?.click(); await new Promise((r) => setTimeout(r, 300));
    const show = [...document.querySelectorAll('.help-panel button')].find((b) => /^Show me$/i.test(b.textContent.trim()));
    show?.click(); await new Promise((r) => setTimeout(r, 1400)); return !!show`)
  const card = await app.ev(`
    const c = document.querySelector('.tour-card'); if (!c) return null;
    const buttons = [...c.querySelectorAll('button')].map((b) => ({ t: b.textContent.trim(), title: b.getAttribute('title') }));
    const body = c.querySelector('p')?.textContent.trim() ?? '';
    const r = c.getBoundingClientRect();
    return { buttons, body, w: Math.round(r.width), h: Math.round(r.height), inside: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight };
  `)
  const labels = (card?.buttons ?? []).map((b) => b.t)
  check('Show-me callout: X, Back, Next only', card && labels.length === 3 && labels.includes('Back') && /^(Next|Finish)$/.test(labels[2]), card)
  check('Show-me Back/Next carry no duplicate tooltip', card && card.buttons.filter((b) => b.t === 'Back' || b.t === 'Next').every((b) => !b.title), card?.buttons)
  check('Show-me body is one short sentence', card && card.body.length <= 80 && /^[^.!?]+[.!?]$/.test(card.body), card?.body)
  check('Show-me callout compact and inside the window', card && card.inside && card.h <= 180, card && { w: card.w, h: card.h })
  await shot('show-me')
  const esc = await app.ev(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); await new Promise((r) => setTimeout(r, 400)); return !document.querySelector('.tour-card')`)
  check('Esc closes the tour', esc === true)

  // Music Arrange (a studio screen).
  await app.ev(`document.querySelector('[data-testid="help-panel"] [aria-label="Close Help"]')?.click(); await new Promise((r) => setTimeout(r, 300)); return true`)
  const music = await app.ev(`
    const w = (ms) => new Promise((r) => setTimeout(r, ms));
    const hub = document.querySelector('[data-hub="new-music"]');
    if (hub) hub.click();
    else [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Music' && b.getBoundingClientRect().top < 70)?.click();
    await w(800);
    document.querySelector('[data-testid="nm-create"]')?.click(); await w(2500);
    return { transport: !!document.querySelector('[data-testid="music-transport"]'), text: document.body.innerText.slice(0, 200) };
  `)
  check('Music Arrange opened', /Music studio/.test(music?.text ?? '') && /Arrange/.test(music?.text ?? ''), music)
  check('Help opens in Music', (await app.ev(openHelp)) === true)
  const mst = await app.ev(tabState)
  const heading = await app.ev(`return document.querySelector('[data-testid="help-for-screen"] h3')?.textContent ?? null`)
  check('Music: For this screen is Arrange, search under tabs and footer', /Arrange/.test(heading ?? '') && mst.search && mst.underTabs && /Works offline/.test(mst.footer ?? ''), { ...mst, heading })
  await shot('music-arrange')
} catch (e) {
  check('script error', false, String(e?.stack ?? e))
} finally {
  await app.stop()
  console.log(JSON.stringify({ pass: results.every((r) => r.pass), n: results.length, failed: results.filter((r) => !r.pass).length }))
  process.exit(results.every((r) => r.pass) ? 0 : 1)
}
