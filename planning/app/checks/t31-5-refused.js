const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const out = {}
const menu = async (y) => {
  const el = document.elementFromPoint(20, y)
  el.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 20, clientY: y, button: 2 }))
  await wait(250)
  const r = [...document.querySelectorAll('[role=menuitem]')].map((e) => ({ t: e.textContent.trim(), disabled: e.disabled, title: e.title }))
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await wait(100)
  return r
}
const btn = (s) => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === s)
out.fixed = (await menu(597)).filter((i) => /Remove|Move|Add/.test(i.t))
btn('Automatic')?.click(); await wait(900)
out.layout = window.__mmPreview.project.render.layout
out.auto = (await menu(597)).filter((i) => /Remove|Move|Add/.test(i.t))
return out
