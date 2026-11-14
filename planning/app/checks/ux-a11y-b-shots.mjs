// check: oneoff owner=ux-a11y-b-shots retire-after=never
// UX-accessibility-errors-empty-states-b cp3: Preferences > Accessibility at UI scale 80/150/200% and the empty states (Home Recent, Library, Jobs).
// Run after `npm run build`:  powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-a11y-b-shots.mjs
import path from 'node:path'
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'

const out = { shots: [], notes: [] }
const note = (m) => { out.notes.push(m); console.log('NOTE', m) }
const app = await startFresh({ port: 9396, env: { MM_TEST_WINDOW_SIZE: '1280x800' } })
const shot = async (name) => {
  const f = path.join(shotsDir, `a11y-b-${name}.png`)
  await app.shot(f)
  out.shots.push(f)
}
const click = (sel, text) => app.ev(`
const els = [...document.querySelectorAll(${JSON.stringify(sel)})];
const el = ${text ? `els.find((b) => b.textContent.trim().startsWith(${JSON.stringify(text)}))` : 'els[0]'};
if (!el) return false; el.click(); await new Promise((r) => setTimeout(r, 600)); return true`)
const esc = () => app.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await new Promise((r) => setTimeout(r, 400)); return true`)
try {
  await wait(2000)
  // Empty states first (fresh data = nothing recent, no library items, no jobs).
  await click('.view-tabs button', 'Home') || note('no Home tab')
  await wait(500)
  await shot('empty-home-recent')
  for (const v of ['Library', 'Jobs']) {
    if (await click('.view-tabs button, [role="menuitemradio"]', v)) {
      await wait(700)
      await shot(`empty-${v.toLowerCase()}`)
    } else note(`no ${v} tab`)
  }
  // Preferences > Accessibility at three scales (the Accessibility section is scrolled into view).
  if (await click('.menubar-btn', 'Edit') && (await click('[role="menuitem"]', 'Preferences'))) {
    for (const pct of [80, 150, 200]) {
      const ok = await app.ev(`
const sel = document.querySelector('[data-testid="ui-scale-pref"]'); if (!sel) return false;
Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(sel, '${pct}');
sel.dispatchEvent(new Event('change', { bubbles: true }));
await new Promise((r) => setTimeout(r, 900));
document.querySelector('[data-testid="accessibility-settings"]')?.scrollIntoView({ block: 'center' });
await new Promise((r) => setTimeout(r, 300)); return true`)
      if (!ok) { note(`no UI scale select at ${pct}%`); break }
      await shot(`accessibility-${pct}`)
    }
    // Restore 100% so nothing is left behind in the isolated data.
    await app.ev(`const sel = document.querySelector('[data-testid="ui-scale-pref"]'); if (sel) { Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(sel, '100'); sel.dispatchEvent(new Event('change', { bubbles: true })) } return true`)
    await esc()
  } else note('no Preferences dialog')
} catch (e) {
  out.error = String(e)
}
await app.stop()
console.log(JSON.stringify(out, null, 1))
