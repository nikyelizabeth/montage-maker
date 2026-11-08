// F8b: (1) choose another item in the open Change media list: panel 2's clip now plays it; (2) right-click panel 2 > Media > Assign from Library / files…
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const eng = window.__mmPreview
const srcs = () => eng.project.arrangement.scenes[0].panels[1].clips.slice(0, 3).map((c) => c.sourceId ?? c.source ?? null)
const out = { before: srcs() }
const pick = [...document.querySelectorAll('.panel-card-list li button')].find((b) => !b.disabled && /photo06/.test(b.textContent))
pick?.click(); await wait(600)
out.picked = !!pick; out.after = srcs()
out.assign = await window.__bmenu(['Media', 'Assign from'])
await wait(800)
out.dialog = [...document.querySelectorAll('[role="dialog"], .modal, .panel-add-files, .dialog')].map((e) => e.textContent.trim().slice(0, 140))
out.cardOrAdd = document.querySelector('.panel-card-head strong')?.textContent ?? null
return out
