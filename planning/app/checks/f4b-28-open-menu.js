const wait = (ms) => new Promise((r) => setTimeout(r, ms))
;[...document.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith('Project'))?.click()
await wait(500)
const rec = [...document.querySelectorAll('[role=menuitem], .menu button, button')].find((b) => /f4b-protected-bg/.test(b.textContent))
rec?.click()
await wait(1200)
const dlg = document.querySelector('[role=dialog], .modal, .dialog')
return { clicked: !!rec, dlg: dlg?.innerText.replace(/\s+/g, ' ').slice(0, 400), btns: [...document.querySelectorAll('button')].map((b) => b.textContent.trim()).filter(Boolean).slice(-8) }
