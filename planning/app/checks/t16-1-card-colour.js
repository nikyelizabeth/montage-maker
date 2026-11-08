// B1 regression: a title card still paints its own colour in the preview (now through sceneBaseColor and
// the resolved background items), the montage scene after it keeps the base colour; Undo removes the card.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const e = window.__mmPreview
const btn = (t) => [...document.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith(t))
let open = btn('Insert title card')
if (!open) {
  // The Text section may be collapsed: open it.
  const head = [...document.querySelectorAll('button, summary, h2, h3')].find((b) => /^Text/.test(b.textContent.trim()))
  head?.click()
  await wait(400)
  open = btn('Insert title card')
}
if (!open) return { pass: false, why: 'no Insert title card button' }
open.click()
await wait(300)
const color = document.querySelector('.text-card-form input[type="color"]')
const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
set.call(color, '#3366cc')
color.dispatchEvent(new Event('input', { bubbles: true }))
color.dispatchEvent(new Event('change', { bubbles: true }))
await wait(200)
document.querySelector('.text-card-form button.primary').click()
await wait(1200)
const p = e.project
const card = p.arrangement.scenes[0]
const pixel = async (t) => {
  e.pause()
  e.seek(t)
  await wait(700)
  const c = document.querySelector('canvas.preview-canvas') ?? [...document.querySelectorAll('canvas')].sort((a, b) => b.width * b.height - a.width * a.height)[0]
  const g = c.getContext('2d')
  const d = g.getImageData(2, 2, 1, 1).data
  return '#' + [d[0], d[1], d[2]].map((v) => v.toString(16).padStart(2, '0')).join('')
}
const cardPx = await pixel(1)
const result = {
  card: card.card ?? null,
  resolvedBg: card.bg ? card.bg.map((i) => i.source) : null,
  cardPixel: cardPx,
  scenes: p.arrangement.scenes.length
}
// Leave it on the card for the screenshot; undo afterwards in a second step.
result.pass = !!card.card && card.card.color === '#3366cc' && JSON.stringify(result.resolvedBg) === JSON.stringify([{ kind: 'color', color: '#3366cc' }]) && cardPx === '#3366cc'
return result
