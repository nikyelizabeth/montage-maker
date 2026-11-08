const wait = (ms) => new Promise((r) => setTimeout(r, ms))
;[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Browser')?.click()
await wait(2500)
return { body: document.body.innerText.replace(/\s+/g, ' ').slice(0, 400), bar: !!document.querySelector('.bookmarks-bar, [class*="bookmarks"]') }
