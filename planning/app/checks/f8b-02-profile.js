// F8b: choose the "Test" profile on the profile picker.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const tile = [...document.querySelectorAll('button')].find((b) => b.textContent.includes('Test'))
tile?.click()
await wait(3000)
return { clicked: !!tile, title: document.title, hasPreview: !!document.querySelector('.layer-handles') }
