const c = document.querySelector('.preview-canvas')
const read = (fx, fy) => {
  const s = document.createElement('canvas'); s.width = c.width; s.height = c.height
  const g = s.getContext('2d', { willReadFrequently: true }); g.drawImage(c, 0, 0)
  return [...g.getImageData(Math.round(fx * c.width), Math.round(fy * c.height), 1, 1).data]
}
const direct = (() => { try { const g = c.getContext('2d'); return g ? [...g.getImageData(Math.round(0.25 * c.width), Math.round(0.25 * c.height), 1, 1).data] : 'no2d' } catch (e) { return String(e) } })()
return { size: [c.width, c.height], p1: read(0.25, 0.25), p2: read(0.75, 0.25), direct, rect: c.getBoundingClientRect().toJSON() }
