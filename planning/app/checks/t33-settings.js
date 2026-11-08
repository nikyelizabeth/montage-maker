const t = window.__t33
const out = {}
const openMenu = async () => {
  if (!(await t.clickText('Settings ▾'))) { await t.clickText('⋯'); const s = [...document.querySelectorAll('[role=menuitem],button')].find((x) => x.textContent.trim().startsWith('Settings')); s?.click(); await t.sleep(400) }
}
await openMenu()
const items = [...document.querySelectorAll('[role=menuitem]')].map((x) => x.textContent.trim().replace(/\s+/g, ' '))
out.items = items
for (const name of items.filter((i) => /…$|About|Updates/.test(i)).slice(0, 8)) {
  await openMenu()
  const it = [...document.querySelectorAll('[role=menuitem]')].find((x) => x.textContent.trim().replace(/\s+/g, ' ') === name)
  if (!it) continue
  it.click()
  await t.sleep(1000)
  const m = document.querySelector('.modal, [role=dialog]')
  const a = t.audit(m || document)
  out[name] = m ? (a.doc || a.scrollers.length || a.clipped.length ? a : 'clean') : 'no dialog'
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
  await t.sleep(500)
  const close = [...document.querySelectorAll('.modal button')].find((b) => /^(Close|Cancel|Done)/.test(b.textContent.trim()))
  close?.click()
  await t.sleep(400)
}
return out
