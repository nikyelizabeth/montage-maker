const wait = (ms) => new Promise((r) => setTimeout(r, ms));
[...document.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith('Project'))?.click()
await wait(400)
return [...document.querySelectorAll('[role="menuitem"], .menu button')].map((e) => e.textContent.trim())
