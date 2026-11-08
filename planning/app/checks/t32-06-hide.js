const H = window.__t32
const wait = H.wait
const pixel = (fx, fy) => {
  const c = document.querySelector('.preview-canvas')
  const s = document.createElement('canvas'); s.width = c.width; s.height = c.height
  const g = s.getContext('2d', { willReadFrequently: true }); g.drawImage(c, 0, 0)
  const x = Math.round(fx * c.width), y = Math.round(fy * c.height)
  return [...g.getImageData(x, y, 1, 1).data].slice(0, 3)
}
const ops = () => H.eng().project.arrangement.scenes[0].panels.map((p) => ({ i: p.index, o: p.opacity ?? null }))
const before = { p1: pixel(0.25, 0.25), p2: pixel(0.75, 0.25), p3: pixel(0.25, 0.75) }
H.cardBtn('Hide panel')?.click()
await wait(800)
const after = { p1: pixel(0.25, 0.25), p2: pixel(0.75, 0.25), p3: pixel(0.25, 0.75) }
return { before, after, ops: ops(), cardButtons: [...document.querySelectorAll('.panel-card button')].map((b) => b.textContent.trim()).slice(-6) }
