const wait = (ms) => new Promise((r) => setTimeout(r, ms))
;[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === "Don't save")?.click()
await wait(4000)
const p = window.__mmPreview?.project
return { hasBg: !!p?.render?.effects?.background, media: p?.media?.length, scenes: p?.arrangement?.scenes?.length, name: document.querySelector('.project-name, header')?.textContent?.slice(0, 80) }
