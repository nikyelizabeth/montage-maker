const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const tile = [...document.querySelectorAll('button, [role="button"]')].find((b) => /Tester/.test(b.textContent) && /Open/.test(b.textContent))
tile?.click()
await wait(2000)
const keep = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Discard and open saved file')
return { clicked: !!tile, title: document.title, head: document.body.innerText.slice(0, 200), recoveryBanner: !!keep, buttons: [...document.querySelectorAll('button')].slice(0, 30).map((b) => b.textContent.trim()) }
