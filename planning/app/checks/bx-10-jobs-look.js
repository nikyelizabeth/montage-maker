const wait = (ms) => new Promise((r) => setTimeout(r, ms))
;[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Jobs')?.click()
await wait(1200)
const det = [...document.querySelectorAll('details summary, button')].filter((b) => /Details|Show|log/i.test(b.textContent)).map((b) => b.textContent.trim()).slice(0, 10)
return det
