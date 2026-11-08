const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const discard = [...document.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith('Discard and open'))
discard?.click()
if (discard) await wait(2500)
const p = window.__mmPreview?.project
return {
  title: document.title, media: p?.media?.length, res: p?.render?.resolution,
  scenes: p?.arrangement?.scenes?.map((s) => ({ id: s.id, layout: s.layout.kind === 'custom' ? 'custom' : JSON.stringify(s.layout), panels: s.panels.map((x) => x.index) })) ?? null,
  buttons: [...document.querySelectorAll('button')].map((b) => b.textContent.trim() || b.getAttribute('aria-label') || b.title).filter(Boolean).slice(0, 80)
}
