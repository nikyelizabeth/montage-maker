const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const btn = [...document.querySelectorAll('[aria-labelledby="addacc-title"] button')].find((b) => b.innerText.includes('Set up profiles'))
btn.click()
await sleep(6000)
return document.querySelector('[aria-labelledby="addacc-title"]')?.innerText ?? null
