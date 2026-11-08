// F4b: dismiss first-run setup (Finish later), no project loaded.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
const later = [...document.querySelectorAll('button, a')].find((b) => b.textContent.trim() === 'Finish later')
later?.click()
await wait(600)
return { finishedLater: !!later, body: document.body.innerText.replace(/\s+/g, ' ').slice(0, 300) }
