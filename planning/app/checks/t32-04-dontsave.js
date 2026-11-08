const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === "Don't save")
b?.click()
await wait(3500)
const p = window.__mmPreview?.project
return {
  clicked: !!b, media: p?.media?.length, res: p?.render?.resolution, bg: p?.render?.background,
  scenes: p?.arrangement?.scenes?.map((s) => ({ id: s.id, layout: JSON.stringify(s.layout).slice(0, 80), panels: s.panels.map((x) => x.index) })) ?? null
}
