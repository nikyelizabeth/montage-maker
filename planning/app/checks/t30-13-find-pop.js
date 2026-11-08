const wait = (ms) => new Promise((r) => setTimeout(r, ms))
;[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Advanced')?.click()
await wait(1500)
return [...document.querySelectorAll('button[aria-label], button[title]')].filter((b) => /window|pop|detach/i.test((b.getAttribute('aria-label') || '') + (b.title || ''))).map((b) => ({ l: b.getAttribute('aria-label'), t: b.title, vis: b.offsetParent !== null }))
