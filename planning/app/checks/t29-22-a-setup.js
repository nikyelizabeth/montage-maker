// D5: finish first-run setup, switch to Advanced, add intro/outro/break cards so the project has scenes.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const find = (label) => [...document.querySelectorAll('button,[role=tab]')].find((x) => x.textContent.trim().replace(/\s+/g, ' ').startsWith(label))
const click = async (label, ms = 500) => { const b = find(label); if (b) b.click(); await sleep(ms); return !!b }
const out = {}
out.defaults = await click('Use the defaults', 1500)
out.apply = await click('Apply', 1500)
out.advanced = await click('Advanced', 1000)
out.intro = await click('Add intro', 700)
out.outro = await click('Add outro', 700)
out.scenes = window.__mmPreview.project.arrangement.scenes.map((s) => ({ id: s.id, card: !!s.card, name: s.name ?? null, dur: s.dur ?? null }))
out.buttons = [...document.querySelectorAll('button')].map((b) => b.textContent.trim()).filter(Boolean).slice(0, 60)
return out
