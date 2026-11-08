// D5: open Titles & text, add intro, outro and a few extra scenes.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const find = (label, root = document) => [...root.querySelectorAll('button,[role=tab]')].find((x) => x.textContent.trim().replace(/\s+/g, ' ').startsWith(label))
const click = async (label, root = document, ms = 600) => { const b = find(label, root); if (b) b.click(); await sleep(ms); return !!b }
const out = {}
out.open = await click('▸Titles & text')
out.intro = await click('Add intro')
out.outro = await click('Add outro')
out.addScene = await click('Add scene')
const form = document.querySelector('.text-card-form')
out.form = !!form
if (form) {
  const add = find('Add', form)
  out.formAdd = !!add
  add?.click()
  await sleep(600)
}
out.scenes = window.__mmPreview.project.arrangement.scenes.map((s) => ({ id: s.id, card: !!s.card, name: s.name ?? null, start: s.start, dur: s.dur }))
return out
