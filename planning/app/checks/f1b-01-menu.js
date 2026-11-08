// F1b: open the Project menu and list its entries.
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
[...document.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith('Project'))?.click()
await wait(400)
return { items: [...document.querySelectorAll('[role="menu"] *, .menu *')].filter((e) => e.children.length === 0).map((e) => e.textContent.trim()).filter(Boolean).slice(0, 40) }
