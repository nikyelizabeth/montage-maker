const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const it = [...document.querySelectorAll('[role="menuitem"], .menu-item, .dropdown button, li, button')].find((e) => e.title && e.title.endsWith('t32.montage.json'))
if (!it) return { clicked: false }
it.click()
await wait(3000)
const discard = [...document.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith('Discard and open'))
discard?.click()
if (discard) await wait(3000)
const p = window.__mmPreview?.project
return {
  clicked: true, discard: !!discard, title: document.title, media: p?.media?.length, res: p?.render?.resolution, bg: p?.render?.background,
  scenes: p?.arrangement?.scenes?.map((s) => ({ id: s.id, layout: JSON.stringify(s.layout).slice(0, 80), panels: s.panels.map((x) => x.index) })) ?? null
}
