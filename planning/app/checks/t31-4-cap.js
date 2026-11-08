const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const out = {}
const count = () => window.__mmPreview.project.arrangement.scenes[0].panels.length
const add = () => [...document.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith('+ Add panel'))
let guard = 0
while (count() < 64 && guard++ < 70) { add()?.click(); await wait(120) }
out.n = count()
const b = add()
out.addDisabled = b?.disabled ?? null
out.addTitle = b?.title ?? null
b?.click(); await wait(400)
out.afterExtraClick = count()
out.notes = [...document.querySelectorAll('[role=status], .note, .tl-note, .panel-note')].map((e) => e.textContent.trim().slice(0, 140)).filter(Boolean)
out.bodyCap = (document.body.innerText.match(/[^.\n]*64[^.\n]*\./g) ?? []).slice(0, 4)
return out
