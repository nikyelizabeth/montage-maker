const wait = (ms) => new Promise((r) => setTimeout(r, ms))
;[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Jobs')?.click()
await wait(1500)
return { body: document.body.innerText.replace(/\s+/g, ' ').slice(0, 1200) }
