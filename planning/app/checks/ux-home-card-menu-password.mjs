// check: oneoff owner=ux-home-card-menu-password retire-after=never
// UX-home-card-menu-password: ⋯ menu on Home cards (unprotected + protected) and the Add password dialog.
// FIX-UX-home-card-menu-password-final: real pointer/keyboard input (CDP Input.*), the recovery-key dialog is dismissed by its
// own "I've saved it" button and must be gone before the protected menu opens, a stacking probe (⋯ click / Tab while the
// modal is open), the password hint must not cover the confirm field, shots in Mirage/Light/High contrast 1440x900 + Mirage 1366x768.
// Run (after npm run build):
//   powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-home-card-menu-password.mjs
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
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

const THEMES = {
  mirage: `const r = document.documentElement; r.dataset.theme = 'dark'; r.dataset.skin = 'mirage'; delete r.dataset.contrast; return true`,
  light: `const r = document.documentElement; r.dataset.theme = 'light'; r.dataset.skin = 'light'; delete r.dataset.contrast; return true`,
  hc: `const r = document.documentElement; r.dataset.theme = 'dark'; r.dataset.skin = 'mirage'; r.dataset.contrast = 'high'; return true`
}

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

/** Open card-menu rows (menu-bar buttons excluded). */
const MENU_LABELS = `[...document.querySelectorAll('[role="menuitem"]')].filter((e) => !e.closest('.menubar') && !e.classList.contains('menubar-btn')).map((e) => (e.textContent || '').trim()).filter(Boolean)`
const MODALS = `document.querySelectorAll('.ui-scrim, [role="dialog"], [role="alertdialog"], .modal').length`

async function run({ size, themes, port, probe }) {
  const w = size.split('x')[0]
  const name = (kind, theme) => (size === '1440x900' && theme === 'mirage' ? `home-card-menu-${kind}.png` : `home-card-menu-${kind}-${theme}-${w}.png`)
  const app = await startFresh({ port, data: path.join(tmpdir(), `mm-home-card-menu-${w}-${Date.now()}`), env: { MM_TEST_WINDOW_SIZE: size, MM_FLAG_MUSIC_STUDIO: '1' } })

  // Real input through the DevTools protocol (not element.click()).
  const editor = async () => (await app.targets()).find((t) => !/picker|#view|#popout|[?&]view=/i.test(t.url) && !/picker/i.test(t.title)) ?? (await app.targets())[0]
  async function cdp(fn) {
    const t = await editor()
    const ws = new WebSocket(t.webSocketDebuggerUrl)
    let id = 0
    const pending = new Map()
    ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) pending.get(m.id)(m) }
    await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error('DevTools connection failed')) })
    const send = (method, params = {}) => new Promise((resolve) => { const i = ++id; pending.set(i, resolve); ws.send(JSON.stringify({ id: i, method, params })) })
    try { return await fn(send) } finally { ws.close() }
  }
  const move = (x, y) => cdp((send) => send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none', buttons: 0 }))
  const click = (x, y) => cdp(async (send) => {
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none', buttons: 0 })
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount: 1 })
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount: 1 })
  })
  const key = (k, code, vk) => cdp(async (send) => {
    await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: k, code, windowsVirtualKeyCode: vk })
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: vk })
  })
  /** Screenshot without parking the pointer (keeps hover/focus state). */
  const shotKeep = (file) => cdp(async (send) => {
    await send('Emulation.setFocusEmulationEnabled', { enabled: true })
    const s = await send('Page.captureScreenshot', { format: 'png', fromSurface: true })
    writeFileSync(file, Buffer.from(s.result.data, 'base64'))
    return file
  })
  const centre = (sel, textRe) => app.ev(`
    const els = [...document.querySelectorAll(${JSON.stringify(sel)})].filter((e) => ${textRe ? `new RegExp(${JSON.stringify(textRe)}).test((e.textContent || '').trim())` : 'true'});
    const e = els.find((x) => { const r = x.getBoundingClientRect(); return r.width > 0 && r.height > 0 });
    if (!e) return null; const r = e.getBoundingClientRect(); return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }`)
  const clickSel = async (sel, textRe) => { const c = await centre(sel, textRe); if (!c) return false; await click(c.x, c.y); await wait(450); return true }

  /** Hover the first card (shows its actions), then a real pointer click on ⋯. Returns the ⋯ centre and the menu rows. */
  async function openMore() {
    const card = await centre('.hub-recent-item')
    if (!card) return { ok: false, reason: 'no-card' }
    await move(card.x, card.y)
    await wait(300)
    const more = await centre('.hub-recent-item .hub-recent-more, .hub-recent-item [aria-label^="More actions"]')
    if (!more) return { ok: false, reason: 'no-more' }
    await click(more.x, more.y)
    await wait(450)
    const labels = await app.ev(`return ${MENU_LABELS}`)
    return { ok: labels.length > 0, labels, more }
  }

  try {
    await wait(1500)
    const file = await app.makeProject({ name: 'home-card-menu', panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
    check(`${size} seeded project (temp copy)`, !!file && existsSync(file), file)
    const home1 = await app.ev(goHome)
    check(`${size} on Home`, home1?.ok === true, home1)
    await wait(800)

    // 1. Unprotected menu + Add password dialog, per theme.
    let morePos = null
    for (const theme of themes) {
      await app.ev(THEMES[theme])
      await wait(400)
      const menu = await openMore()
      morePos = menu.more ?? morePos
      check(`${size} ${theme} unprotected menu: Add password…, Rename…, no Lock now`, menu.ok && menu.labels.includes('Add password…') && menu.labels.includes('Rename…') && !menu.labels.includes('Lock now'), menu)
      check(`${size} ${theme} no menu row carries a tooltip`, await app.ev(`return [...document.querySelectorAll('[role="menuitem"]')].every((e) => !e.getAttribute('title'))`))
      const f1 = path.join(outDir, name('unprotected', theme))
      await app.shot(f1)
      check(`${size} ${theme} shot unprotected menu`, existsSync(f1), f1)

      check(`${size} ${theme} Add password… (pointer)`, await clickSel('[role="menuitem"]', '^Add password'))
      await wait(400)
      check(`${size} ${theme} menu closed once the password dialog is open`, (await app.ev(`return ${MENU_LABELS}.length`)) === 0)
      // Focus + hover the Password field: the hint must sit under it and leave the confirm field fully visible.
      const pw = await centre('[role="dialog"] input[type="password"]')
      if (pw) { await click(pw.x, pw.y); await move(pw.x, pw.y) }
      await wait(900)
      const lay = await app.ev(`
        const d = document.querySelector('[role="dialog"]'); const ins = [...d.querySelectorAll('input[type="password"]')];
        const hint = d.querySelector('[data-testid="protect-password-hint"]');
        const r = (e) => e?.getBoundingClientRect(); const a = r(ins[0]), b = r(ins[1]), h = r(hint);
        const inView = (x) => x && x.top >= 0 && x.bottom <= innerHeight && x.width > 0 && x.height > 0;
        const top = (x) => document.elementFromPoint(x.left + x.width / 2, x.top + x.height / 2);
        return { inputs: ins.length, titles: ins.map((e) => e.getAttribute('title')), describedBy: ins[0]?.getAttribute('aria-describedby') === hint?.id,
          hintText: hint?.textContent?.trim(), hintAboveConfirm: !!(h && b && h.bottom <= b.top), bothVisible: inView(a) && inView(b),
          confirmOnTop: !!b && top(b) === ins[1], focused: document.activeElement === ins[0] }`)
      check(`${size} ${theme} password hint under the field, confirm field fully visible`, lay.inputs === 2 && lay.titles.every((t) => !t) && lay.describedBy && lay.hintAboveConfirm && lay.bothVisible && lay.confirmOnTop && lay.focused, lay)
      const f2 = path.join(outDir, name('add-password-dialog', theme))
      await shotKeep(f2)
      check(`${size} ${theme} shot Add password dialog (field focused + hovered)`, existsSync(f2), f2)
      await clickSel('[role="dialog"] button', '^Cancel$')
      await wait(400)
      check(`${size} ${theme} dialog closed by Cancel`, (await app.ev(`return ${MODALS}`)) === 0)
    }

    // 2. Protect (Mirage), then the recovery-key dialog.
    await app.ev(THEMES.mirage)
    await openMore()
    await clickSel('[role="menuitem"]', '^Add password')
    await app.ev(`
      const inputs = [...document.querySelectorAll('[role="dialog"] input[type="password"]')];
      if (inputs.length < 2) throw new Error('password fields missing: ' + inputs.length);
      for (const input of inputs.slice(0, 2)) {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, 'Home-card-test-password-1!');
        input.dispatchEvent(new Event('input', { bubbles: true }));
      }
      return inputs.length`)
    await wait(200)
    check(`${size} Protect project (pointer)`, await clickSel('[role="dialog"] button', '^Protect project$'))
    let keyShown = false
    for (let i = 0; i < 50 && !keyShown; i++) {
      keyShown = await app.ev(`return [...document.querySelectorAll('[role="dialog"] button')].some((b) => b.textContent.trim() === "I've saved it")`)
      if (!keyShown) await wait(200)
    }
    check(`${size} recovery-key dialog shown`, keyShown)

    // 3. Stacking probe: with the modal open, a real click on the card ⋯ and Tab must not open the menu.
    if (probe && morePos) {
      await click(morePos.x, morePos.y)
      await wait(500)
      const afterClick = await app.ev(`return { menu: ${MENU_LABELS}, dialog: ${MODALS} }`)
      check(`${size} probe: pointer click on ⋯ under the modal opens no menu`, afterClick.menu.length === 0 && afterClick.dialog > 0, afterClick)
      const focusTrail = []
      for (let i = 0; i < 8; i++) {
        await key('Tab', 'Tab', 9)
        await wait(120)
        focusTrail.push(await app.ev(`const a = document.activeElement; return { inDialog: !!a?.closest('[role="dialog"]'), text: (a?.getAttribute('aria-label') || a?.textContent || a?.tagName || '').trim().slice(0, 30) }`))
      }
      // No Enter here: it could press "Save to file…" (native dialog). Focus never leaving the dialog is the proof.
      const afterTab = await app.ev(`return { menu: ${MENU_LABELS} }`)
      check(`${size} probe: Tab focus stays inside the modal`, focusTrail.every((f) => f.inDialog), focusTrail)
      check(`${size} probe: keyboard opens no card menu under the modal`, afterTab.menu.length === 0, afterTab)
    }

    // Dismiss by the dialog's own "I've saved it" button.
    check(`${size} I've saved it (pointer)`, await clickSel('[role="dialog"] button', "^I've saved it$"))
    await wait(600)
    const left = await app.ev(`return ${MODALS}`)
    check(`${size} no dialog or backdrop left after the recovery key`, left === 0, left)

    const home2 = await app.ev(goHome)
    check(`${size} still/back on Home after protect`, home2?.ok === true, home2)
    await wait(600)

    // 4. Protected menu, per theme.
    for (const theme of themes) {
      await app.ev(THEMES[theme])
      await wait(400)
      const menu = await openMore()
      check(`${size} ${theme} protected menu: Change/Remove password…, Lock now, no Add password…`, menu.ok && menu.labels.includes('Change password…') && menu.labels.includes('Remove password…') && menu.labels.includes('Lock now') && !menu.labels.includes('Add password…'), menu)
      check(`${size} ${theme} no dialog under the protected menu`, (await app.ev(`return ${MODALS}`)) === 0)
      const f3 = path.join(outDir, name('protected', theme))
      await app.shot(f3)
      check(`${size} ${theme} shot protected menu`, existsSync(f3), f3)
      await key('Escape', 'Escape', 27)
      await wait(400)
      check(`${size} ${theme} Escape closes the menu`, (await app.ev(`return ${MENU_LABELS}.length`)) === 0)
    }
  } catch (e) {
    check(`${size} check ran to completion`, false, String(e?.stack ?? e))
    await app.shot(path.join(outDir, `home-card-menu-failure-${w}.png`)).catch(() => {})
  } finally {
    await app.stop()
  }
}

await run({ size: '1440x900', themes: ['mirage', 'light', 'hc'], port: 9417, probe: true })
await run({ size: '1366x768', themes: ['mirage'], port: 9418, probe: false })

const failed = results.some((c) => !c.pass)
console.log(`${results.filter((r) => r.pass).length}/${results.length} passed`)
process.exit(failed ? 1 : 0)
