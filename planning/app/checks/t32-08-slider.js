const H = window.__t32
const wait = H.wait
const c = () => document.querySelector('.preview-canvas')
const read = (fx, fy) => {
  const s = document.createElement('canvas'); s.width = c().width; s.height = c().height
  const g = s.getContext('2d', { willReadFrequently: true }); g.drawImage(c(), 0, 0)
  const pts = []
  for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [-1, 0], [0, -1]]) pts.push([...g.getImageData(Math.round(fx * c().width) + dx * 8, Math.round(fy * c().height) + dy * 8, 1, 1).data].slice(0, 3))
  return pts
}
const op = () => H.eng().project.arrangement.scenes[0].panels[0].opacity ?? null
const setNum = async (v) => {
  const inputs = [...document.querySelectorAll('.panel-card input')]
  const num = inputs.find((i) => i.type === 'number') ?? null
  if (!num) return false
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
  setter.call(num, String(v))
  num.dispatchEvent(new Event('input', { bubbles: true }))
  num.dispatchEvent(new Event('change', { bubbles: true }))
  num.blur()
  await wait(1500)
  return true
}
const inputs = [...document.querySelectorAll('.panel-card input')].map((i) => [i.type, i.value, i.min, i.max])
if (!document.querySelector('.panel-card')) await H.clickPic(0.25, 0.25)
const out = { inputs }
out.hidden = { op: op(), px: read(0.25, 0.25) }
await setNum(100); out.full = { op: op(), px: read(0.25, 0.25) }
await setNum(50); out.half = { op: op(), px: read(0.25, 0.25) }
const bg = [32, 64, 192]
out.expectHalf = out.full.px.map((p) => p.map((v, i) => Math.round((v + bg[i]) / 2)))
out.maxDiff = Math.max(...out.half.px.flatMap((p, k) => p.map((v, i) => Math.abs(v - out.expectHalf[k][i]))))
return out
