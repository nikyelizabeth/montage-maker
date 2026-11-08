const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const b = [...document.querySelectorAll('button')].find((x) => /Tester/.test(x.textContent) || /Open Montage Maker as/.test(x.title))
b?.click()
await wait(3000)
return { clicked: !!b, title: document.title, buttons: [...document.querySelectorAll('button')].map((x) => x.textContent.trim()).filter(Boolean).slice(0, 25) }
