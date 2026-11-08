// F8: from the Preview right-click menu on panel 2: add a text, an overlay, change opacity, rename; read the project after each.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const eng = window.__mmPreview
const proj = () => eng.project
eng.pause(); eng.seek(1); await wait(500)
const openMenu = async (fx = 0.75, fy = 0.25) => {
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
  await wait(200)
  const lh = document.querySelector('.layer-handles')
  const r = lh.getBoundingClientRect()
  lh.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, clientX: r.left + r.width * fx, clientY: r.top + r.height * fy }))
  await wait(400)
}
const click = async (label) => {
  const b = [...document.querySelectorAll('.context-menu [role="menuitem"]')].find((e) => e.textContent.trim().replace(/[▸▾]$/, '').trim().startsWith(label))
  if (!b) return false
  b.click()
  await wait(400)
  return true
}
const out = {}
await openMenu(); out.addExpand = await click('Add'); out.text = await click('Text'); await wait(500)
out.texts = (proj().arrangement.texts ?? []).map((t) => ({ target: t.target, scene: t.scene, panel: t.panel }))
// leave any text editor
document.activeElement?.blur?.()
document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
await wait(300)
await openMenu(); await click('Add'); await click('Overlay'); out.hearts = await click('Hearts')
out.layers = (proj().arrangement.layers ?? []).map((l) => ({ name: l.name, target: l.target, scene: l.scene, panel: l.panel }))
await openMenu(); await click('Look'); out.half = await click('   50%'.trim())
out.opacity = proj().arrangement.scenes[0].panels[1].opacity
await openMenu(); out.rename = await click('Rename')
const input = document.querySelector('.title-prompt input')
if (input) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, 'Interviews')
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await wait(150)
  input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
  await wait(400)
}
out.name = proj().panels[1].name
await openMenu()
out.header = document.querySelector('.context-menu [role="menuitem"]')?.textContent
await click('Look')
out.lookItems = [...document.querySelectorAll('.context-menu [role="menuitem"]')].map((e) => e.textContent.trim())
return out
