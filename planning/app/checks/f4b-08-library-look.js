const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const find = (t) => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === t)
find('Cancel')?.click()
await wait(500)
find('Library')?.click()
await wait(1200)
return { btns: [...document.querySelectorAll('button')].map((b) => (b.textContent || b.title || '').trim()).filter(Boolean).slice(0, 60), body: document.body.innerText.replace(/\s+/g, ' ').slice(0, 700) }
