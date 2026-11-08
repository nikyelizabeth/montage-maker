const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const home = [...document.querySelectorAll('.home-box button, button')].find((b) => /Tester/.test(b.textContent))
home?.click()
await wait(3500)
const p = window.__mmPreview?.project
return { clicked: !!home, hasBg: !!p?.render?.effects?.background, media: p?.media?.length, scenes: p?.arrangement?.scenes?.length, body: document.body.innerText.replace(/\s+/g, ' ').slice(0, 250) }
