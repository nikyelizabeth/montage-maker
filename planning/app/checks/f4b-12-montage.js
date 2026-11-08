const wait = (ms) => new Promise((r) => setTimeout(r, ms))
;[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Montage')?.click()
await wait(1200)
const r = document.querySelector('.media-panel, [class*="media"]')?.getBoundingClientRect()
return { w: innerWidth, h: innerHeight, rect: r && { x: r.x, y: r.y, w: r.width, h: r.height }, body: document.body.innerText.replace(/\s+/g, ' ').slice(0, 300) }
