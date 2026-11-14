// check: oneoff owner=ux-notification-centre retire-after=never
// UX-notification-centre (UQ-8): bell, panel filters, demo cards, DND, toast→centre; panel below the
// top bar (bell + Help stay clickable), bell toggles, Mark all read independent of DND, Help + Notifications
// together. Runs at 1440x900 and 1366x768.
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-notification-centre.mjs
// Requires a current `npm run build` so Electron loads the new renderer.
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import path from 'node:path'

const results = []
const check = (name, pass, detail) => {
  results.push({ name, pass: !!pass, detail })
  console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? ''))
}

async function run(size) {
  const tag = size.split('x')[0]
  const app = await startFresh({ port: 9394, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size } })
  try {
    await app.ev(`document.documentElement.dataset.skin = 'mirage'; document.documentElement.dataset.theme = 'dark'; window.dispatchEvent(new Event('mm-appearance')); return true`)
    await wait(400)

    const top = await app.ev(`return {
      bell: !!document.querySelector('[data-testid="topbar-notifications"]'),
      help: !!document.querySelector('[data-testid="topbar-help"]')
    }`)
    check(`${tag}: top bar has Notifications bell`, top.bell === true, top)

    await app.ev(`window.dispatchEvent(new Event('mm-seed-notifications')); return true`)
    await wait(200)

    const opened = await app.ev(`document.querySelector('[data-testid="topbar-notifications"]')?.click(); await new Promise((r) => setTimeout(r, 700)); return !!document.querySelector('[data-testid="notification-centre"]')`)
    check(`${tag}: bell opens the centre`, opened === true, { opened })

    const place = await app.ev(`
      const p = document.querySelector('[data-testid="notification-centre"]').getBoundingClientRect();
      const bar = document.querySelector('.header').getBoundingClientRect();
      const hit = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect();
        const at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!at && (at === el || el.contains(at)); };
      return { panelTop: Math.round(p.top), barBottom: Math.round(bar.bottom), bellClickable: hit('[data-testid="topbar-notifications"]'), helpClickable: hit('[data-testid="topbar-help"]') };
    `)
    check(`${tag}: panel starts below the top bar`, place.panelTop >= place.barBottom, place)
    check(`${tag}: bell and Help stay clickable with the panel open`, place.bellClickable === true && place.helpClickable !== false, place)

    const panel = await app.ev(`
      const tabs = [...document.querySelectorAll('.notification-filters button')].map((b) => b.textContent.trim());
      const cards = document.querySelectorAll('[data-testid="notification-card"]').length;
      const labels = [...document.querySelectorAll('.notification-card-actions button')].map((b) => b.textContent.trim());
      return { tabs, cards, labels };
    `)
    check(`${tag}: panel has All / Exports / Agents / Updates`, ['All', 'Exports', 'Agents', 'Updates'].every((t) => panel.tabs.includes(t)), panel)
    check(`${tag}: demo cards visible after seed`, panel.cards >= 4, panel)
    check(`${tag}: no "Change folder" / "Details" labels`, !panel.labels.includes('Change folder') && !panel.labels.includes('Details') && panel.labels.includes('Open Jobs'), panel)
    await app.shot(path.join(shotsDir, `ux-notification-centre-all-mirage-${tag}.png`))

    await app.ev(`document.querySelector('[data-testid="notification-filter-exports"]')?.click(); await new Promise((r) => setTimeout(r, 300)); return true`)
    const exports = await app.ev(`return { kinds: [...document.querySelectorAll('[data-testid="notification-card"]')].map((c) => c.getAttribute('data-kind')) }`)
    check(`${tag}: Exports filter shows only export cards`, exports.kinds.length >= 1 && exports.kinds.every((k) => k === 'export'), exports)
    await app.ev(`document.querySelector('[data-testid="notification-filter-all"]')?.click(); await new Promise((r) => setTimeout(r, 200)); return true`)

    await app.ev(`document.querySelector('[data-testid="notification-dnd"]')?.click(); await new Promise((r) => setTimeout(r, 300)); return true`)
    const dnd = await app.ev(`const b = document.querySelector('[data-testid="notification-dnd"]'); const m = document.querySelector('[data-testid="notification-mark-all"]');
      return { text: b?.textContent.trim() ?? null, markAllDisabled: m?.disabled ?? null }`)
    check(`${tag}: Do not disturb toggles on`, /on/i.test(dnd.text ?? ''), dnd)
    check(`${tag}: Mark all read stays enabled with DND on (unread items)`, dnd.markAllDisabled === false, dnd)
    await app.shot(path.join(shotsDir, `ux-notification-centre-dnd-mirage-${tag}.png`))
    await app.ev(`document.querySelector('[data-testid="notification-mark-all"]')?.click(); await new Promise((r) => setTimeout(r, 300)); return true`)
    const afterRead = await app.ev(`return { badge: !!document.querySelector('[data-testid="notification-badge"]') }`)
    check(`${tag}: Mark all read clears unread badge`, afterRead.badge === false, afterRead)
    await app.ev(`document.querySelector('[data-testid="notification-dnd"]')?.click(); await new Promise((r) => setTimeout(r, 200)); return true`)

    const both = await app.ev(`
      document.querySelector('[data-testid="topbar-help"]')?.click(); await new Promise((r) => setTimeout(r, 700));
      const h = document.querySelector('.help-panel, .tutorial-panel')?.getBoundingClientRect();
      const n = document.querySelector('[data-testid="notification-centre"]')?.getBoundingClientRect();
      const bar = document.querySelector('.header').getBoundingClientRect();
      return { help: h ? { left: Math.round(h.left), right: Math.round(h.right), top: Math.round(h.top) } : null,
        notif: n ? { left: Math.round(n.left), top: Math.round(n.top) } : null, barBottom: Math.round(bar.bottom) };
    `)
    check(`${tag}: Help sits left of Notifications, both below the bar`,
      !!both.help && !!both.notif && both.help.right <= both.notif.left + 1 && both.help.top >= both.barBottom && both.notif.top >= both.barBottom, both)
    await app.shot(path.join(shotsDir, `ux-notification-centre-help-mirage-${tag}.png`))
    await app.ev(`document.querySelector('[data-testid="topbar-help"]')?.click(); await new Promise((r) => setTimeout(r, 400)); return true`)

    const closed = await app.ev(`document.querySelector('[data-testid="topbar-notifications"]')?.click(); await new Promise((r) => setTimeout(r, 500)); return !document.querySelector('[data-testid="notification-centre"]')`)
    check(`${tag}: bell click closes the centre again`, closed === true, { closed })

    const hint = await app.ev(`return !!document.querySelector('[data-testid="notification-strip-hint"]')`)
    check(`${tag}: status strip mentions notification centre`, hint === true, { hint })
  } catch (e) {
    check(`${tag}: script error`, false, String(e?.stack ?? e))
  } finally {
    await app.stop()
  }
}

await run('1440x900')
await run('1366x768')
console.log(JSON.stringify({ pass: results.every((r) => r.pass) }))
process.exit(results.every((r) => r.pass) ? 0 : 1)
