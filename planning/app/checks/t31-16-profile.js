const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const card = [...document.querySelectorAll('button, [role=button]')].find((b) => b.textContent.includes('Tester'))
card?.click()
await wait(2500)
return { clicked: !!card, text: document.body.innerText.slice(0, 120), dialogs: [...document.querySelectorAll('[role=dialog]')].map((d) => d.innerText.slice(0, 100)) }
