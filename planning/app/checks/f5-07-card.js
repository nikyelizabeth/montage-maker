// F5b: undo the hide, click the red layer's block: Properties opens its background card with the layer list; set opacity there (one coalesced undo step).
const H = window.__f5
await H.undo()
const R = document.querySelector('.tl-scroll').getBoundingClientRect()
H.react('PointerDown', R.left + 400, R.top + 52 + 9)
await H.wait(300)
document.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }))
await H.wait(900)
const card = document.querySelector('.bg-card')
card?.scrollIntoView({ block: 'start' })
await H.wait(300)
const list = [...document.querySelectorAll('.bg-layer-list li')].map((li) => li.textContent.trim().slice(0, 60))
const slider = document.querySelector('.bg-layer-list li input[type="range"]')
const before = JSON.stringify(H.stack().v.layers?.[0]?.opacity)
if (slider) {
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
  for (const v of [30, 35, 45]) {
    set.call(slider, String(v))
    slider.dispatchEvent(new Event('input', { bubbles: true }))
    await H.wait(60)
  }
}
await H.wait(500)
return { hasCard: !!card, list, before, after: H.stack().v.layers?.[0]?.opacity, undo: H.undoLabel() }
