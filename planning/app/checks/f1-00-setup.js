// F1: dismiss first-run setup, then report the project state (scenes, layouts, preview handle).
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const later = [...document.querySelectorAll('button, a')].find((b) => /^Finish later$/.test(b.textContent.trim()))
later?.click()
await wait(800)
const eng = window.__mmPreview
const p = eng?.project
return {
  title: document.title,
  body: document.body.innerText.slice(0, 200),
  hasPreview: !!eng,
  resolution: p?.render?.resolution,
  layout: p?.render?.layout,
  scenes: p?.arrangement?.scenes?.map((s) => ({ id: s.id, start: s.start, dur: s.duration, panels: s.panels.length, layout: JSON.stringify(s.layout).slice(0, 60) })),
  buttons: [...document.querySelectorAll('button')].map((b) => b.textContent.trim()).filter(Boolean).slice(0, 40)
}
