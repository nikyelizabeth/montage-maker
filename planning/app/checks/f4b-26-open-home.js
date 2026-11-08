const wait = (ms) => new Promise((r) => setTimeout(r, ms))
;[...document.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith('Project'))?.click()
await wait(600)
const items = [...document.querySelectorAll('[role=menuitem], .menu button, .menu-item')].map((b) => b.textContent.trim())
const rec = [...document.querySelectorAll('[role=menuitem], .menu button, .menu-item, button')].find((b) => /f4b-protected-bg/.test(b.textContent + (b.title ?? '')))
rec?.click()
await wait(3500)
const p = window.__mmPreview?.project
return { items, clicked: !!rec, hasBg: !!p?.render?.effects?.background, media: p?.media?.length, scenes: p?.arrangement?.scenes?.length, body: document.body.innerText.replace(/\s+/g, ' ').slice(0, 200) }
