// check: oneoff owner=b10b-menu retire-after=never
// Debug helper for b10b-run: lists the File menu entries with the flag on in a music project.
import { startFresh, wait } from './lib/fresh.mjs'
const app = await startFresh({ port: 9380, env: { MM_FLAG_MUSIC_STUDIO: '1' } })
try {
  await wait(1500)
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); await new Promise((r) => setTimeout(r, 800)); document.querySelector('[data-testid="nm-create"]').click(); await new Promise((r) => setTimeout(r, 2500)); return true`)
  console.log(JSON.stringify(await app.ev(`
    const w = (ms) => new Promise((r) => setTimeout(r, ms))
    const el = [...document.querySelectorAll('button, [role="menuitem"]')].find((x) => x.textContent.trim() === 'File')
    const desc = (x) => ({ t: x.textContent.trim().slice(0, 40), role: x.getAttribute('role'), tag: x.tagName })
    for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) el.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 }))
    await w(600)
    const ex = [...document.querySelectorAll('[role="menu"] *, .menu *')].filter((x) => /^Export/.test(x.textContent.trim())).slice(0, 2).map(desc)
    return { menus: [...document.querySelectorAll('[role="menu"]')].map((m) => [...m.children].map((c) => c.textContent.trim().slice(0, 30))), ex }`)))
} finally { await app.stop() }
