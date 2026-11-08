const wait = (ms) => new Promise((r) => setTimeout(r, ms))
await wait(2500)
const p = window.__mmPreview?.project
const tl = document.querySelector('canvas.tl-canvas, .timeline canvas, canvas')
return {
  media: p?.media?.length, scenes: p?.arrangement?.scenes?.length, panelCfg: p?.render?.panels?.length ?? null, layout: p?.render?.layout,
  titles: [...document.querySelectorAll('button[title]')].map((b) => b.title).filter((t) => /play|pause|stop|frame|slow|fast|speed|panel|rate/i.test(t)).slice(0, 30),
  canvases: [...document.querySelectorAll('canvas')].map((c) => c.className + ' ' + c.width + 'x' + c.height),
  btns: [...document.querySelectorAll('button')].map((b) => b.textContent.trim().slice(0, 20)).filter(Boolean).slice(0, 60)
}
