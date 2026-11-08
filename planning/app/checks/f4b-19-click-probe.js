const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const e = window.__mmPreview
e.pause()
e.seek?.(3.0)
await wait(1200)
const nav = document.querySelector('.sb-nav')
const r = nav.getBoundingClientRect()
const fire = (el, x, y) => {
  for (const type of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) {
    const C = type.startsWith('pointer') ? PointerEvent : MouseEvent
    el.dispatchEvent(new C(type, { bubbles: true, clientX: x, clientY: y, button: 0, pointerId: 1, isPrimary: true }))
  }
}
// Trigger captures: change media #4's filter.
const cards = [...document.querySelectorAll('select')].filter((s) => /Filter/.test(s.options[0]?.text ?? ''))
const sel = cards[3]
const opt = [...sel.options].find((o) => /Color boost/.test(o.text))
Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(sel, opt.value)
sel.dispatchEvent(new Event('change', { bubbles: true }))
const log = []
const t0 = performance.now()
let clicked = false
while (performance.now() - t0 < 6000) {
  const n = Math.round(e.now() * 100) / 100
  if (!log.length || log[log.length - 1].now !== n) log.push({ ms: Math.round(performance.now() - t0), now: n })
  if (!clicked && performance.now() - t0 > 60) {
    clicked = true
    ;[...document.querySelectorAll('.sb-tile')][7].click()
    log.push({ ms: Math.round(performance.now() - t0), click: 'tile 8', nowAfterClick: Math.round(e.now() * 100) / 100 })
  }
  await wait(10)
}
return { log, finalNow: e.now(), total: e.project.arrangement.duration }
