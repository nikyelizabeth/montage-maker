// BX2: leave the format sheet open for the screenshot.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const find = (t) => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === t)
find('Browser')?.click(); await wait(800)
const s0 = await window.api.browser.get()
await window.api.browser.do('go', { id: s0.state.active, text: 'http://127.0.0.1:9355/' }); await wait(2000)
await window.api.browser.do('testMenu', { id: 'media:convert', srcUrl: 'http://127.0.0.1:9355/clip.mp4', mediaType: 'video' })
await wait(1000)
const sh = document.querySelector('.browser-sheet')?.getBoundingClientRect()
const tabs = find('Library')?.getBoundingClientRect()
return { sheet: sh && [sh.x, sh.y, sh.width, sh.height].map(Math.round), libraryButtonTop: tabs && Math.round(tabs.y), appTabsCovered: !!(tabs && sh && tabs.y >= sh.y && tabs.y < sh.y + sh.height) }
