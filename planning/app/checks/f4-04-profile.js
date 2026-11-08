const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const home = [...document.querySelectorAll('button, div')].find((b) => /^T\s*Tester\s*Open$/.test(b.textContent.replace(/\s+/g, ' ').trim()) && b.tagName === 'BUTTON') ?? [...document.querySelectorAll('button')].find((b) => /Tester/.test(b.textContent))
home?.click()
await wait(3000)
return { clicked: !!home, hasPreview: !!window.__mmPreview, body: document.body.innerText.slice(0, 120) }
