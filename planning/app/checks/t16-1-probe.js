// What the test instance has open: scenes, cards, resolved background items, base colour.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const discard = [...document.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith('Discard and open'))
discard?.click()
if (discard) await wait(2500)
const e = window.__mmPreview
if (!e || !e.project) return { engine: !!e, project: false, title: document.title }
const p = e.project
return {
  title: document.title,
  base: p.render.background ?? null,
  scenes: p.arrangement.scenes.map((s) => ({ id: s.id, start: s.start, dur: s.duration, card: s.card ?? null, panels: s.panels.length, bg: s.bg ? s.bg.map((i) => i.source) : null }))
}
