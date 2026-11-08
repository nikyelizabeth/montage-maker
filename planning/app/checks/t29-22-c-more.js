// D5: add two more inserted scenes, then open the Storyboard.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const find = (label, root = document) => [...root.querySelectorAll('button,[role=tab]')].find((x) => x.textContent.trim().replace(/\s+/g, ' ').startsWith(label))
const out = {}
for (let i = 0; i < 2; i++) {
  find('Add scene')?.click()
  await sleep(500)
  const form = document.querySelector('.text-card-form')
  if (form) find('Add', form)?.click()
  await sleep(600)
}
find('Storyboard')?.click()
await sleep(800)
out.scenes = window.__mmPreview.project.arrangement.scenes.map((s) => ({ id: s.id, card: !!s.card, start: s.start, dur: s.dur }))
out.sb = [...document.querySelectorAll('button')].map((b) => b.textContent.trim()).filter((t) => /Tiles|Outline|Panel|Timeline|Duplicate/.test(t))
return out
