const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const b = [...document.querySelectorAll('button')].find((x) => x.innerText.trim() === "Don't save")
b?.click()
await sleep(1200)
const d = document.querySelector('[aria-labelledby="signout-title"]')
return { clicked: !!b, text: d?.innerText ?? null, buttons: [...(d?.querySelectorAll('button') ?? [])].map((x) => x.innerText.trim()) }
