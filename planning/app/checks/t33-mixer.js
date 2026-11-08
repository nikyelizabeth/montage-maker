const t = window.__t33
document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
await t.sleep(300)
let ok = await t.clickText('Mixer')
if (!ok) {
  // collapsed into the More menu at narrow widths
  await t.clickText('⋯')
  const it = [...document.querySelectorAll('[role=menuitem],button')].find((x) => x.textContent.trim().startsWith('Mixer'))
  it?.click()
  await t.sleep(600)
}
const d = document.querySelector('.mixer, [aria-label=Mixer], .mixer-panel')
return { found: d ? t.desc(d) : null, ...t.audit() }
