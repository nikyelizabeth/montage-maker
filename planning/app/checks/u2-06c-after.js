const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const tile = [...document.querySelectorAll('button, [role="button"]')].find((b) => /Tester/.test(b.textContent) && /Open/.test(b.textContent))
tile?.click()
await wait(2500)
const discard = [...document.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith('Discard and open'))
discard?.click()
await wait(2500)
return { tile: !!tile, discard: !!discard, head: document.body.innerText.slice(0, 200), media: window.__mmPreview?.project?.media?.length }
